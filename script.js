const questions = [
  {
    category: "健康認知",
    title: "面對更年期出現的熱潮紅、盜汗或睡眠困擾時，下列哪一種處理態度較符合您的想法？",
    options: [
      "只能忍耐，等更年期過去自然就會好",
      "可以透過調整作息、環境或尋求醫療諮詢來改善",
      "只要吃朋友推薦的保健食品就完全不用管其他方式",
      "不太確定該怎麼處理",
    ],
  },
  {
    category: "醫療與營養",
    title: "關於更年期荷爾蒙治療與保健食品，下列哪一項說法最接近您的看法？",
    options: [
      "吃荷爾蒙藥物一定會得癌症，絕對不能碰",
      "吃植物配方或保健食品就足以解決所有更年期問題，不需要就醫或運動",
      "荷爾蒙治療有其適應症與風險，需由醫師評估；保健食品僅為輔助，不能取代醫療與生活調整",
      "沒有特別想法或不清楚",
    ],
  },
  {
    category: "骨骼健康",
    title: "停經後若篩檢發現骨密度偏低，下列哪一種做法最合適？",
    options: [
      "沒有明顯疼痛就不用理會，也不要去醫院",
      "只要靠飲食或保健食品就好，不用運動也不用回診",
      "應儘速回診與醫師討論，並配合負重／肌力運動與均衡營養",
      "不清楚骨密度偏低需要做什麼",
    ],
  },
  {
    category: "情緒調適",
    title: "關於更年期情緒波動或容易生氣的狀況，下列哪一項看法較貼近您的想法？",
    options: [
      "只是單純「神經質」或脾氣不好，忍住就好",
      "與荷爾蒙變化及身心壓力有關，需要理解與適當調適",
      "只要家人不要惹我，就不會有情緒問題",
      "不太了解原因",
    ],
  },
  {
    category: "家庭支持",
    title: "在家庭中面對更年期帶來的身心變化時，下列哪一項作法較有助於彼此相處？",
    options: [
      "各自承受、少溝通，避免吵架",
      "只要伴侶不說話就代表不在乎",
      "彼此坦誠溝通困擾，伴侶透過傾聽、理解與共同參與健康生活來支持",
      "不確定伴侶可以怎麼幫忙",
    ],
  },
  {
    category: "團體學習",
    title: "對於在團體衛教中談論更年期身體變化，您目前的感受是？",
    options: [
      "覺得很不好意思，完全不想面對或討論",
      "有些害羞或顧慮，但願意在安全、尊重的環境中了解資訊",
      "很自在，樂於與他人交流學習",
      "沒有特別感受",
    ],
  },
];

const STORAGE_KEY = "menopause-pretest-answers";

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
    if (answers[currentIndex] === optionIndex) {
      label.classList.add("selected");
    }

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
