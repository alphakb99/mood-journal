const STORAGE_KEY = "bei-mir-journal-entries-v1";
const THEME_KEY = "bei-mir-theme";

const state = {
  mood: "ausgeglichen",
  moodScore: 50,
  emoji: "🙂",
  tag: null,
  entries: readEntries(),
};

const form = document.querySelector("#entryForm");
const textInput = document.querySelector("#entryText");
const characterCount = document.querySelector("#characterCount");
const formMessage = document.querySelector("#formMessage");
const timeline = document.querySelector("#timeline");
const emptyState = document.querySelector("#emptyState");
const entryCount = document.querySelector("#entryCount");
const entryTemplate = document.querySelector("#entryTemplate");
const themeButton = document.querySelector("#themeButton");
const moodSlider = document.querySelector("#moodSlider");
const moodValue = document.querySelector("#moodValue");
const moodEmoji = document.querySelector("#moodEmoji");
const moodLabel = document.querySelector("#moodLabel");

function readEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function formatToday() {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

function formatEntryDate(value) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function navigate(viewName) {
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.toggle("active", view.dataset.view === viewName);
  });
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.navigate === viewName);
  });
  if (viewName === "entries") renderEntries();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderEntries() {
  timeline.replaceChildren();
  const entries = [...state.entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  emptyState.hidden = entries.length > 0;
  timeline.hidden = entries.length === 0;
  entryCount.textContent = `${entries.length} ${entries.length === 1 ? "Eintrag" : "Einträge"}`;

  entries.forEach((entry) => {
    const fragment = entryTemplate.content.cloneNode(true);
    fragment.querySelector(".entry-emoji").textContent = entry.emoji;
    fragment.querySelector(".entry-date").textContent = formatEntryDate(entry.createdAt);
    fragment.querySelector(".entry-text").textContent = entry.text;
    const score = fragment.querySelector(".entry-score");
    score.textContent = entry.moodScore ? `${entry.moodScore}/100` : "";
    score.hidden = !entry.moodScore;
    const tag = fragment.querySelector(".entry-tag");
    tag.textContent = entry.tag ? `# ${entry.tag}` : entry.mood ?? "";
    fragment.querySelector(".delete-button").addEventListener("click", () => deleteEntry(entry.id));
    timeline.append(fragment);
  });
}

function deleteEntry(id) {
  if (!window.confirm("Möchtest du diesen Eintrag wirklich löschen?")) return;
  state.entries = state.entries.filter((entry) => entry.id !== id);
  saveEntries();
  renderEntries();
}

function resetForm() {
  form.reset();
  updateMood(50);
  state.tag = null;
  document.querySelectorAll(".tag").forEach((button) => button.classList.remove("selected"));
  characterCount.textContent = "0 / 3000";
}

document.querySelector("#todayDate").textContent = formatToday();

document.querySelectorAll("[data-navigate]").forEach((button) => {
  button.addEventListener("click", () => navigate(button.dataset.navigate));
});

function getMoodDetails(score) {
  if (score <= 20) return { label: "Sehr schwer", mood: "sehr schwer", emoji: "😔" };
  if (score <= 40) return { label: "Eher schwer", mood: "eher schwer", emoji: "😕" };
  if (score <= 60) return { label: "Ausgeglichen", mood: "ausgeglichen", emoji: "🙂" };
  if (score <= 80) return { label: "Gut", mood: "gut", emoji: "😊" };
  return { label: "Großartig", mood: "großartig", emoji: "🥰" };
}

function updateMood(value) {
  const score = Number(value);
  const details = getMoodDetails(score);
  state.moodScore = score;
  state.mood = details.mood;
  state.emoji = details.emoji;
  moodSlider.value = score;
  moodSlider.style.setProperty("--mood-progress", `${((score - 1) / 99) * 100}%`);
  moodValue.textContent = score;
  moodEmoji.textContent = details.emoji;
  moodLabel.textContent = details.label;
}

moodSlider.addEventListener("input", () => updateMood(moodSlider.value));

document.querySelectorAll(".tag").forEach((button) => {
  button.addEventListener("click", () => {
    const isSelected = button.classList.contains("selected");
    document.querySelectorAll(".tag").forEach((item) => item.classList.remove("selected"));
    button.classList.toggle("selected", !isSelected);
    state.tag = isSelected ? null : button.dataset.tag;
  });
});

textInput.addEventListener("input", () => {
  characterCount.textContent = `${textInput.value.length} / 3000`;
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = textInput.value.trim();

  if (!text) {
    formMessage.textContent = "Schreib noch ein paar Worte zu deinem Tag.";
    textInput.focus();
    return;
  }

  state.entries.push({
    id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    mood: state.mood,
    moodScore: state.moodScore,
    emoji: state.emoji,
    tag: state.tag,
    text,
    createdAt: new Date().toISOString(),
  });
  saveEntries();
  resetForm();
  formMessage.textContent = "Dein Eintrag wurde gespeichert. ✦";
  window.setTimeout(() => navigate("entries"), 650);
});

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  themeButton.textContent = isDark ? "☀" : "☾";
  themeButton.setAttribute("aria-label", isDark ? "Helle Darstellung" : "Dunkle Darstellung");
}

themeButton.addEventListener("click", () => {
  const theme = document.body.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
});

applyTheme(localStorage.getItem(THEME_KEY) ?? "light");
updateMood(50);
renderEntries();
