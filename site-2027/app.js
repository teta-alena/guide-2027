const CONFIG = window.GUIDE_CONFIG || {};

const wishes = [
  { id: "home", label: "Дом, квартира или переезд", src: "assets/wishes/home.png" },
  { id: "travel", label: "Путешествия и новые места", src: "assets/wishes/travel.png" },
  { id: "money", label: "Деньги и финансовая свобода", src: "assets/wishes/money.png" },
  { id: "car", label: "Новая комфортная машина", src: "assets/wishes/car.png" },
  { id: "business", label: "Свой проект или рост бизнеса", src: "assets/wishes/business.png" },
  { id: "love", label: "Любовь и близкие отношения", src: "assets/wishes/love.png" },
  { id: "family", label: "Семья и дети", src: "assets/wishes/family.png" },
  { id: "vitality", label: "Здоровье и энергия", src: "assets/wishes/vitality.png" },
  { id: "visibility", label: "Любимое дело и признание", src: "assets/wishes/visibility.png" }
];

const moods = [
  {
    id: "calm",
    title: "Спокойным и устойчивым",
    text: "Когда есть опора и не нужно постоянно куда-то бежать.",
    bg: "#dfe5d6",
    accent: "#8d9d7f"
  },
  {
    id: "free",
    title: "Свободным и лёгким",
    text: "Больше воздуха, возможностей, поездок и новых решений.",
    bg: "#dcecef",
    accent: "#76aeb8"
  },
  {
    id: "bold",
    title: "Ярким и смелым",
    text: "Разрешить себе хотеть большего и начать действовать.",
    bg: "#ead1d4",
    accent: "#852a42"
  },
  {
    id: "warm",
    title: "Тёплым и наполненным любовью",
    text: "Больше близости, радости и моментов, которые хочется запомнить.",
    bg: "#f0dfc8",
    accent: "#c98e74"
  }
];

const state = {
  selected: new Set(),
  highlight: null,
  mood: null,
  name: ""
};

const imageCache = new Map();
let toastTimer;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function renderWishOptions(container, items, mode = "select") {
  container.innerHTML = "";
  items.forEach((wish) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wish-option";
    button.dataset.id = wish.id;
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = `<img src="${wish.src}" alt=""><span>${wish.label}</span><i>✓</i>`;

    if (mode === "select" && state.selected.has(wish.id)) setOptionState(button, true);
    if (mode === "highlight" && state.highlight === wish.id) {
      setOptionState(button, true);
      button.classList.add("is-highlighted");
    }

    button.addEventListener("click", () => {
      if (mode === "select") {
        state.selected.has(wish.id) ? state.selected.delete(wish.id) : state.selected.add(wish.id);
        if (!state.selected.has(state.highlight)) state.highlight = null;
        setOptionState(button, state.selected.has(wish.id));
        updateWishFooter();
      } else {
        state.highlight = wish.id;
        $$(".wish-option", container).forEach((item) => {
          const active = item.dataset.id === wish.id;
          setOptionState(item, active);
          item.classList.toggle("is-highlighted", active);
        });
        $("#toMood").disabled = false;
      }
      saveDraft();
    });
    container.append(button);
  });
}

function setOptionState(button, selected) {
  button.classList.toggle("is-selected", selected);
  button.setAttribute("aria-pressed", String(selected));
}

function updateWishFooter() {
  const count = state.selected.size;
  const counter = $("#wishCounter");
  counter.textContent = count === 0
    ? "Пока ничего не выбрано"
    : `Выбрано желаний: ${count}`;
  $("#toHighlight").disabled = count === 0;
}

function renderMoodOptions() {
  const container = $("#moodGrid");
  container.innerHTML = "";
  moods.forEach((mood) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mood-option";
    button.style.setProperty("--mood-bg", mood.bg);
    button.style.setProperty("--mood-accent", mood.accent);
    button.innerHTML = `<strong>${mood.title}</strong><span>${mood.text}</span>`;
    if (state.mood === mood.id) button.classList.add("is-selected");
    button.addEventListener("click", () => {
      state.mood = mood.id;
      $$(".mood-option", container).forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      $("#toName").disabled = false;
      saveDraft();
    });
    container.append(button);
  });
}

function showStep(name) {
  $$(".builder-step").forEach((step) => step.classList.toggle("is-active", step.dataset.step === name));
  const labels = { wishes: "Шаг 1 из 4", highlight: "Шаг 2 из 4", mood: "Шаг 3 из 4", name: "Шаг 4 из 4", result: "Готово" };
  $("#stepLabel").textContent = labels[name];
  if (name === "highlight") {
    const selected = wishes.filter((wish) => state.selected.has(wish.id));
    renderWishOptions($("#highlightGrid"), selected, "highlight");
    $("#toMood").disabled = !state.highlight;
  }
  if (name === "name") $("#nameInput").focus({ preventScroll: true });
  $("#builder").scrollIntoView({ behavior: "smooth", block: "start" });
}

function saveDraft() {
  const draft = { ...state, selected: [...state.selected] };
  localStorage.setItem("guide2027Draft", JSON.stringify(draft));
}

function restoreDraft() {
  try {
    const raw = localStorage.getItem("guide2027Draft");
    if (!raw) return;
    const draft = JSON.parse(raw);
    state.selected = new Set((draft.selected || []).filter((id) => wishes.some((wish) => wish.id === id)));
    state.highlight = state.selected.has(draft.highlight) ? draft.highlight : null;
    state.mood = moods.some((mood) => mood.id === draft.mood) ? draft.mood : null;
    state.name = typeof draft.name === "string" ? draft.name.slice(0, 24) : "";
  } catch {
    localStorage.removeItem("guide2027Draft");
  }
}

function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

const paletteMap = {
  calm: { bg1: "#f3efe3", bg2: "#d4ddc9", dark: "#34483e", accent: "#899c78", wine: "#6e3443", gold: "#b7904b" },
  free: { bg1: "#f7f1e7", bg2: "#cde4e8", dark: "#174e57", accent: "#77aebb", wine: "#7b3047", gold: "#c09a53" },
  bold: { bg1: "#f5e9d8", bg2: "#d9b4b3", dark: "#123f48", accent: "#7d1f39", wine: "#741d37", gold: "#c39a4c" },
  warm: { bg1: "#f7eee1", bg2: "#e8cdb8", dark: "#563c35", accent: "#c78c75", wine: "#7d3044", gold: "#bc914a" }
};

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function coverImage(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

function getSlots(count) {
  const layouts = {
    1: [[165, 190, 750, 590, -0.02]],
    2: [[70, 145, 500, 430, -0.05], [510, 750, 500, 430, 0.045]],
    3: [[250, 70, 580, 390, -0.02], [50, 785, 470, 390, -0.05], [555, 790, 470, 390, 0.045]],
    4: [[55, 95, 475, 355, -0.04], [550, 80, 475, 355, 0.035], [45, 870, 475, 355, 0.035], [555, 875, 475, 355, -0.04]],
    5: [[250, 45, 580, 330, -0.02], [35, 285, 390, 320, -0.06], [655, 290, 390, 320, 0.055], [60, 890, 440, 340, 0.03], [575, 890, 440, 340, -0.035]],
    6: [[65, 55, 430, 330, -0.04], [585, 55, 430, 330, 0.04], [20, 415, 355, 300, -0.06], [705, 415, 355, 300, 0.055], [65, 930, 430, 330, 0.035], [585, 930, 430, 330, -0.035]],
    7: [[270, 35, 540, 310, -0.02], [25, 235, 350, 285, -0.06], [705, 235, 350, 285, 0.06], [5, 550, 335, 280, 0.04], [740, 550, 335, 280, -0.04], [70, 965, 420, 315, -0.03], [590, 965, 420, 315, 0.03]],
    8: [[55, 45, 430, 300, -0.04], [595, 45, 430, 300, 0.04], [15, 350, 340, 270, 0.05], [725, 350, 340, 270, -0.05], [15, 690, 340, 270, -0.04], [725, 690, 340, 270, 0.04], [80, 1010, 410, 285, 0.03], [590, 1010, 410, 285, -0.03]],
    9: [[305, 25, 470, 280, -0.015], [25, 180, 335, 270, -0.055], [720, 180, 335, 270, 0.055], [5, 470, 325, 260, 0.045], [750, 470, 325, 260, -0.045], [12, 755, 325, 260, -0.04], [743, 755, 325, 260, 0.04], [100, 1030, 390, 280, 0.025], [590, 1030, 390, 280, -0.025]]
  };
  return layouts[Math.min(Math.max(count, 1), 9)];
}

function drawPhoto(ctx, image, slot, highlighted, palette) {
  let [x, y, width, height, rotation] = slot;
  if (highlighted) {
    x -= 15; y -= 15; width += 30; height += 30;
  }
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(rotation);
  ctx.translate(-width / 2, -height / 2);
  ctx.shadowColor = "rgba(48, 30, 22, .25)";
  ctx.shadowBlur = highlighted ? 28 : 18;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#fffaf0";
  roundedRectPath(ctx, -8, -8, width + 16, height + 16, 34);
  ctx.fill();
  ctx.shadowColor = "transparent";
  roundedRectPath(ctx, 0, 0, width, height, 28);
  ctx.clip();
  coverImage(ctx, image, 0, 0, width, height);
  ctx.restore();

  if (highlighted) {
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.rotate(rotation);
    ctx.translate(-width / 2, -height / 2);
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 9;
    roundedRectPath(ctx, -7, -7, width + 14, height + 14, 34);
    ctx.stroke();
    ctx.restore();
  }
}

function fitText(ctx, text, maxWidth, startSize, minSize = 24) {
  let size = startSize;
  do {
    ctx.font = `500 ${size}px Georgia, serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  } while (size >= minSize);
  return minSize;
}

async function renderCard() {
  const canvas = $("#wishCanvas");
  const ctx = canvas.getContext("2d");
  const selectedWishes = wishes.filter((wish) => state.selected.has(wish.id));
  selectedWishes.sort((a, b) => Number(b.id === state.highlight) - Number(a.id === state.highlight));
  const images = await Promise.all(selectedWishes.map((wish) => loadImage(wish.src)));
  const palette = paletteMap[state.mood] || paletteMap.bold;
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, palette.bg1);
  gradient.addColorStop(.52, palette.bg2);
  gradient.addColorStop(1, palette.dark);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);

  // Бумажная фактура без внешних библиотек.
  ctx.save();
  ctx.globalAlpha = .075;
  for (let i = 0; i < 900; i += 1) {
    const x = (i * 73) % 1080;
    const y = (i * 127) % 1350;
    ctx.fillStyle = i % 3 ? "#ffffff" : "#4a2d22";
    ctx.fillRect(x, y, 1.2, 1.2);
  }
  ctx.restore();

  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = .8;
  ctx.beginPath(); ctx.arc(1000, 90, 150, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = palette.wine;
  ctx.beginPath(); ctx.arc(70, 1285, 210, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  const slots = getSlots(selectedWishes.length);
  images.forEach((image, index) => drawPhoto(ctx, image, slots[index], selectedWishes[index].id === state.highlight, palette));

  // Центральная «бумажная» плашка всегда удерживает даже очень насыщенную карту.
  ctx.save();
  ctx.shadowColor = "rgba(49, 29, 19, .28)";
  ctx.shadowBlur = 35;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#fbf2df";
  ctx.beginPath();
  ctx.ellipse(540, 665, 245, 190, -.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(540, 665, 228, 174, -.03, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const displayName = (state.name || "Моя").trim();
  ctx.textAlign = "center";
  ctx.fillStyle = palette.wine;
  ctx.font = "700 25px Inter, Arial, sans-serif";
  ctx.letterSpacing = "3px";
  ctx.fillText("КАРТА ЖЕЛАНИЙ", 540, 605);
  const nameText = displayName === "Моя" ? "МОЯ" : displayName.toLocaleUpperCase("ru-RU");
  const fontSize = fitText(ctx, nameText, 390, 68, 34);
  ctx.font = `500 ${fontSize}px Georgia, serif`;
  ctx.fillText(nameText, 540, 680);
  ctx.fillStyle = palette.dark;
  ctx.font = "500 60px Georgia, serif";
  ctx.fillText("2027", 540, 760);

  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(420, 720); ctx.lineTo(485, 720); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(595, 720); ctx.lineTo(660, 720); ctx.stroke();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4300);
}

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Не удалось создать PNG")), "image/png", .95);
  });
}

async function sendToMessenger(channel) {
  const botLink = channel === "telegram" ? CONFIG.telegramBotLink : CONFIG.maxBotLink;
  const apiBase = (CONFIG.cardApiBase || "").replace(/\/$/, "");
  if (!botLink || !apiBase) {
    showToast("Карта уже создаётся правильно. Для отправки нужно добавить ссылку BotHelp и адрес серверной функции в config.js.");
    return;
  }

  const button = $(`.messenger-button[data-channel="${channel}"]`);
  const previous = button.textContent;
  button.disabled = true;
  button.textContent = "Готовим отправку…";
  try {
    const blob = await canvasBlob($("#wishCanvas"));
    const form = new FormData();
    form.append("card", blob, "wish-card-2027.png");
    form.append("metadata", JSON.stringify({
      name: state.name,
      wishes: [...state.selected],
      highlight: state.highlight,
      mood: state.mood,
      channel
    }));
    const response = await fetch(`${apiBase}/cards`, { method: "POST", body: form });
    if (!response.ok) throw new Error("Сервер не сохранил карту");
    const { cardId } = await response.json();
    const target = new URL(botLink);
    target.searchParams.set("card_id", cardId);
    target.searchParams.set("utm_source", "guide_2027");
    target.searchParams.set("utm_medium", "wish_card");
    target.searchParams.set("utm_content", channel);
    if (state.name) target.searchParams.set("name", state.name);
    window.location.href = target.toString();
  } catch (error) {
    console.error(error);
    showToast("Не получилось подготовить отправку. Карта осталась на экране — попробуйте ещё раз через минуту.");
  } finally {
    button.disabled = false;
    button.textContent = previous;
  }
}

function bindEvents() {
  $("#toHighlight").addEventListener("click", () => showStep("highlight"));
  $("#toMood").addEventListener("click", () => showStep("mood"));
  $("#toName").addEventListener("click", () => showStep("name"));
  $$("[data-back]").forEach((button) => button.addEventListener("click", () => showStep(button.dataset.back)));
  $("#nameInput").addEventListener("input", (event) => {
    state.name = event.target.value.trimStart();
    saveDraft();
  });
  $("#createCard").addEventListener("click", async () => {
    state.name = $("#nameInput").value.trim();
    saveDraft();
    const button = $("#createCard");
    button.disabled = true;
    button.textContent = "Собираем вашу карту…";
    await renderCard();
    const displayName = state.name || "Ваша карта";
    const highlightedWish = wishes.find((wish) => wish.id === state.highlight);
    $("#resultTitle").textContent = state.name ? `Карта желаний 2027 · ${state.name}` : "Моя карта желаний 2027";
    $("#resultCopy").textContent = state.name
      ? `${displayName}, ваша карта готова. На ней собрано всё, что вы хотите пригласить в свой 2027 год. А желание «${highlightedWish?.label || "то, что сейчас особенно важно"}» стало её главным акцентом — именно его вы захотели сделать заметнее. Посмотрите на карту целиком: какое чувство появляется, когда ваши желания уже не просто мысли, а ваша собственная картина года?`
      : `Ваша карта готова. На ней собрано всё, что вы хотите пригласить в свой 2027 год. Желание «${highlightedWish?.label || "то, что сейчас особенно важно"}» стало её главным акцентом. Посмотрите на карту целиком: какое чувство появляется, когда ваши желания уже не просто мысли, а ваша собственная картина года?`;
    button.disabled = false;
    button.textContent = "Создать мою карту желаний";
    showStep("result");
  });
  $("#editChoices").addEventListener("click", () => showStep("wishes"));
  $$(".messenger-button").forEach((button) => button.addEventListener("click", () => sendToMessenger(button.dataset.channel)));

}

function initPageEffects() {
  const progress = $("#pageProgress");
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .12 });
  $$(".reveal").forEach((element) => observer.observe(element));
}

function init() {
  restoreDraft();
  renderWishOptions($("#wishGrid"), wishes);
  renderMoodOptions();
  updateWishFooter();
  $("#toMood").disabled = !state.highlight;
  $("#toName").disabled = !state.mood;
  $("#nameInput").value = state.name;
  bindEvents();
  initPageEffects();
  wishes.forEach((wish) => loadImage(wish.src).catch(() => {}));
}

init();
