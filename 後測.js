const questions = [
  {
    category: "健康認知",
    title: "經過本次衛教後，您對於更年期熱潮紅、盜汗或睡眠困擾的因應方式，下列哪一項最正確？",
    options: [
      "只能硬撐忍耐，反正時間到了就會好",
      "可結合生活作息調整、必要時就醫評估，採取安全且合適的方式改善",
      "只依賴單一偏方或保健食品即可，不需其他調整",
      "仍然不清楚如何因應",
    ],
  },
  {
    category: "醫療與營養",
    title: "經過本次衛教後，關於更年期荷爾蒙治療與保健食品，您現在的看法是？",
    options: [
      "只要使用荷爾蒙治療就一定會致癌",
      "保健食品可以取代醫師診斷與健康生活型態",
      "荷爾蒙治療須經醫師專業評估利弊；保健食品僅屬輔助，應搭配均衡飲食與規律運動",
      "仍無法分辨兩者差異",
    ],
  },
  {
    category: "骨骼健康",
    title: "經過本次衛教後，若發現骨密度偏低，您認為應採取哪一項行動？",
    options: [
      "暫時不回診，等以後不舒服再說",
      "只靠單一營養品即可，不需要運動",
      "安排回診追蹤，並落實安全適度的運動與營養攝取以維護骨骼健康",
      "仍不清楚該如何處理",
    ],
  },
  {
    category: "情緒調適",
    title: "經過本次衛教後，您對更年期情緒變化的理解最接近下列哪一項？",
    options: [
      "單純是個性變差或神經質，無法改善",
      "身心與荷爾蒙變化皆可能影響情緒，透過正確認知與調適方法可逐步緩解",
      "情緒問題完全無法透過溝通或調整改善",
      "仍不了解更年期情緒變化的成因",
    ],
  },
  {
    category: "家庭支持",
    title: "經過本次衛教後，您認為伴侶或家人在更年期階段可以如何提供支持？",
    options: [
      "避免談論相關話題，各自處理就好",
      "單方面要求對方控制情緒，不需了解原因",
      "多傾聽與理解身心變化，適時給予情緒支持與共同建立健康習慣",
      "仍不確定伴侶能提供哪些支持",
    ],
  },
  {
    category: "團體學習",
    title: "經過本次衛教後，您對於在團體中認識與談論更年期健康議題的態度是？",
    options: [
      "仍感到抗拒與排斥",
      "雖仍有部分害羞，但較能正視這是正常的健康議題並願意學習",
      "能夠坦然面對，並願意將所學應用於生活中",
    ],
  },
];

const STORAGE_KEY = "menopause-posttest-answers";

const surveyView = document.querySelector("#surveyView");
const completeView = document.querySelector("#completeView");
const categoryLabel = document.querySelector("#categoryLabel");
const questionNumber = document.querySelector("#questionNumber");
const questionTitle = document.querySelector("#questionTitle");
const optionsContainer = document.querySelector("#options");
const progressText = document.querySelector("#progressText");
const progressBar = document.querySelector("#progressBar");
const prevButton = document.querySelector("#prevButton");
const nextButton = document.querySelector("#nextButton");
const nextButtonText = document.querySelector("#nextButtonText");
const clearButton = document.querySelector("#clearButton");

let currentIndex = 0;
let answers = loadAnswers();

function loadAnswers() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) && saved.length === questions.length
      ? saved
      : Array(questions.length).fill(null);
  } catch {
    return Array(questions.length).fill(null);
  }
}

function saveAnswers() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
}

function renderQuestion() {
  const question = questions[currentIndex];
  categoryLabel.textContent = question.category;
  questionNumber.textContent = String(currentIndex + 1).padStart(2, "0");
  questionTitle.textContent = question.title;
  progressText.textContent = `第 ${currentIndex + 1} 題，共 ${questions.length} 題`;
  progressBar.style.width = `${((currentIndex + 1) / questions.length) * 100}%`;
  prevButton.disabled = currentIndex === 0;
  nextButtonText.textContent =
    currentIndex === questions.length - 1 ? "送出問卷" : "下一題";

  optionsContainer.replaceChildren();
  question.options.forEach((text, optionIndex) => {
    const label = document.createElement("label");
    label.className = "option";
    if (answers[currentIndex] === optionIndex) label.classList.add("selected");

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${currentIndex}`;
    input.value = String(optionIndex);
    input.checked = answers[currentIndex] === optionIndex;

    const dot = document.createElement("span");
    dot.className = "radio-dot";
    dot.setAttribute("aria-hidden", "true");

    const optionText = document.createElement("span");
    optionText.className = "option-text";
    optionText.textContent = text;

    label.append(input, dot, optionText);
    label.addEventListener("click", () => {
      answers[currentIndex] = optionIndex;
      saveAnswers();
      optionsContainer.querySelectorAll(".option").forEach((option) => {
        option.classList.remove("selected");
      });
      label.classList.add("selected");
      input.checked = true;
      nextButton.disabled = false;
    });

    optionsContainer.append(label);
  });

  nextButton.disabled = answers[currentIndex] === null;
}

prevButton.addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex -= 1;
    renderQuestion();
  }
});

nextButton.addEventListener("click", () => {
  if (answers[currentIndex] === null) return;
  if (currentIndex < questions.length - 1) {
    currentIndex += 1;
    renderQuestion();
  } else {
    showComplete();
  }
});

clearButton.addEventListener("click", () => {
  answers[currentIndex] = null;
  saveAnswers();
  renderQuestion();
});

function showComplete() {
  surveyView.hidden = true;
  completeView.hidden = false;
  progressText.textContent = "已完成 6 題";
  progressBar.style.width = "100%";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelector("#reviewButton").addEventListener("click", () => {
  completeView.hidden = true;
  surveyView.hidden = false;
  currentIndex = 0;
  renderQuestion();
});

document.querySelector("#restartButton").addEventListener("click", () => {
  answers = Array(questions.length).fill(null);
  saveAnswers();
  currentIndex = 0;
  completeView.hidden = true;
  surveyView.hidden = false;
  renderQuestion();
});

document.addEventListener("keydown", (event) => {
  if (surveyView.hidden) return;
  if (event.key === "Enter" && answers[currentIndex] !== null) {
    nextButton.click();
  }
});

renderQuestion();
