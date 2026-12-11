import base64
import csv
import hmac
import io
import json
import os
import sqlite3
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "1" / "survey_responses.sqlite3"
ADMIN_PASSWORD = os.environ.get("SURVEY_ADMIN_PASSWORD", "")
ACTIVE_ADMIN_SESSIONS = set()


def init_database():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS responses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                survey_type TEXT NOT NULL,
                respondent_name TEXT NOT NULL,
                respondent_group TEXT NOT NULL,
                submitted_at TEXT NOT NULL,
                answers_json TEXT NOT NULL
            )
            """
        )


def get_responses():
    with sqlite3.connect(DB_PATH) as connection:
        rows = connection.execute(
            """
            SELECT id, survey_type, respondent_name, respondent_group,
                   submitted_at, answers_json
            FROM responses
            ORDER BY id DESC
            """
        ).fetchall()

    return [
        {
            "id": row[0],
            "type": row[1],
            "name": row[2],
            "group": row[3],
            "time": row[4],
            "answers": json.loads(row[5]),
        }
        for row in rows
    ]


class SurveyHandler(BaseHTTPRequestHandler):
    server_version = "MenopauseSurveyServer/1.0"

    def require_admin_silent(self):
        cookie_header = self.headers.get("Cookie", "")
        session_tokens = [
            part.strip().split("=", 1)[1]
            for part in cookie_header.split(";")
            if part.strip().startswith("survey_admin=")
        ]
        return bool(session_tokens and session_tokens[0] in ACTIVE_ADMIN_SESSIONS)

    def do_HEAD(self):
        path = unquote(urlparse(self.path).path)
        if path == "/":
            path = "/1/menopause_pretest.html"
        elif path == "/admin" or path == "/admin.html":
            path = "/1/admin.html"

        relative_path = path.lstrip("/")
        file_path = (ROOT / relative_path).resolve()
        if ROOT not in file_path.parents and file_path != ROOT:
            self.send_error(403)
            return
        if not file_path.is_file():
            self.send_error(404)
            return

        content_types = {
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
        }
        content = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_types.get(file_path.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def require_admin(self):
        authorization = self.headers.get("Authorization", "")
        cookie_header = self.headers.get("Cookie", "")
        session_tokens = [
            part.strip().split("=", 1)[1]
            for part in cookie_header.split(";")
            if part.strip().startswith("survey_admin=")
        ]
        if session_tokens and session_tokens[0] in ACTIVE_ADMIN_SESSIONS:
            return True

        if not authorization.startswith("Basic "):
            self.send_json(401, {"error": "Unauthorized"})
            return False

        try:
            decoded = base64.b64decode(authorization.split(" ", 1)[1]).decode("utf-8")
            _, password = decoded.split(":", 1)
        except (ValueError, UnicodeDecodeError):
            password = ""

        if not hmac.compare_digest(password, ADMIN_PASSWORD):
            self.send_response(401)
            self.send_header("WWW-Authenticate", 'Basic realm="Survey Admin"')
            self.end_headers()
            return False
        return True

    def do_POST(self):
        if urlparse(self.path).path == "/api/admin/login":
            try:
                content_length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
                password = str(payload.get("password", ""))
                if not hmac.compare_digest(password, ADMIN_PASSWORD):
                    self.send_json(401, {"error": "Invalid password"})
                    return
                token = secrets.token_urlsafe(32)
                ACTIVE_ADMIN_SESSIONS.add(token)
                body = json.dumps({"ok": True}, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Set-Cookie", f"survey_admin={token}; Path=/; HttpOnly; Secure; SameSite=Lax")
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            except (json.JSONDecodeError, UnicodeDecodeError):
                self.send_json(400, {"error": "Invalid JSON"})
                return

        if urlparse(self.path).path != "/api/responses":
            self.send_json(404, {"error": "Not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            if content_length > 1_000_000:
                self.send_json(413, {"error": "Payload too large"})
                return
            payload = json.loads(self.rfile.read(content_length).decode("utf-8"))

            survey_type = payload.get("type")
            name = str(payload.get("name", "未填寫"))[:100]
            group = str(payload.get("group", "未填寫"))[:100]
            submitted_at = str(payload.get("time", ""))[:100]
            answers = payload.get("answers")

            if survey_type not in ("前測", "後測"):
                self.send_json(400, {"error": "Invalid survey type"})
                return
            if not isinstance(answers, list) or len(answers) != 6:
                self.send_json(400, {"error": "Invalid answers"})
                return

            with sqlite3.connect(DB_PATH) as connection:
                cursor = connection.execute(
                    """
                    INSERT INTO responses
                    (survey_type, respondent_name, respondent_group, submitted_at, answers_json)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        survey_type,
                        name,
                        group,
                        submitted_at,
                        json.dumps(answers, ensure_ascii=False),
                    ),
                )

            self.send_json(201, {"id": cursor.lastrowid})
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.send_json(400, {"error": "Invalid JSON"})
        except sqlite3.Error:
            self.send_json(500, {"error": "Database unavailable"})

    def do_GET(self):
        path = unquote(urlparse(self.path).path)

        if path == "/admin" or path == "/admin.html":
            if not self.require_admin_silent():
                path = "/1/admin-login.html"
            else:
                path = "/1/admin.html"

        if path == "/api/admin/responses":
            if not self.require_admin():
                return
            self.send_json(200, get_responses())
            return

        if path == "/api/admin/responses.csv":
            if not self.require_admin():
                return
            rows = get_responses()
            output = io.StringIO(newline="")
            writer = csv.writer(output)
            writer.writerow(["編號", "問卷類型", "填答者", "場次", "完成時間", "題1", "題2", "題3", "題4", "題5", "題6"])
            for row in rows:
                answers = {answer["num"]: f"({answer['choiceIndex']}) {answer['choiceText']}" for answer in row["answers"]}
                writer.writerow([
                    row["id"], row["type"], row["name"], row["group"], row["time"],
                    *(answers.get(index, "") for index in range(1, 7)),
                ])
            body = ("\ufeff" + output.getvalue()).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="survey_responses.csv"')
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if path == "/":
            path = "/1/menopause_pretest.html"
        elif path == "/admin" or path == "/admin.html":
            path = "/1/admin.html"

        relative_path = path.lstrip("/")
        file_path = (ROOT / relative_path).resolve()
        if ROOT not in file_path.parents and file_path != ROOT:
            self.send_error(403)
            return

        if not file_path.is_file():
            self.send_error(404)
            return

        content_types = {
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
        }
        content = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_types.get(file_path.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(content)


if __name__ == "__main__":
    if not ADMIN_PASSWORD:
        raise SystemExit("請設定 SURVEY_ADMIN_PASSWORD 環境變數")
    init_database()
    port = int(os.environ.get("PORT", "4175"))
    server = ThreadingHTTPServer(("0.0.0.0", port), SurveyHandler)
    print(f"Survey server listening on port {port}", flush=True)
    server.serve_forever()
