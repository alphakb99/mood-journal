const STORAGE_KEY = "bei-mir-journal-entries-v1";
const THEME_KEY = "bei-mir-theme";

const state = {
  mood: "ausgeglichen",
  moodScore: 50,
  emoji: "🙂",
  tag: null,
  entries: [],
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
const exportButton = document.querySelector("#exportButton");
const importButton = document.querySelector("#importButton");
const importFile = document.querySelector("#importFile");
const persistButton = document.querySelector("#persistButton");
const storageIndicator = document.querySelector("#storageIndicator");
const dataMessage = document.querySelector("#dataMessage");
const saveButton = document.querySelector("#saveButton");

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

async function deleteEntry(id) {
  if (!window.confirm("Möchtest du diesen Eintrag wirklich löschen?")) return;
  try {
    await JournalDB.deleteEntry(id);
    state.entries = state.entries.filter((entry) => entry.id !== id);
    renderEntries();
  } catch {
    dataMessage.textContent = "Der Eintrag konnte nicht gelöscht werden.";
  }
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = textInput.value.trim();

  if (!text) {
    formMessage.textContent = "Schreib noch ein paar Worte zu deinem Tag.";
    textInput.focus();
    return;
  }

  const entry = {
    id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    mood: state.mood,
    moodScore: state.moodScore,
    emoji: state.emoji,
    tag: state.tag,
    text,
    createdAt: new Date().toISOString(),
  };

  try {
    await JournalDB.putEntry(entry);
    state.entries.push(entry);
    resetForm();
    formMessage.textContent = "Dein Eintrag wurde gespeichert. ✦";
    window.setTimeout(() => navigate("entries"), 650);
  } catch {
    formMessage.textContent = "Speichern fehlgeschlagen. Bitte versuche es erneut.";
  }
});

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, content] = dataUrl.split(",");
  const mimeType = header.match(/data:(.*?);base64/)?.[1] ?? "application/octet-stream";
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mimeType });
}

async function createBackup() {
  dataMessage.textContent = "Backup wird erstellt …";
  try {
    const media = await JournalDB.getAllMedia();
    const portableMedia = await Promise.all(media.map(async (item) => ({
      ...item,
      blob: await blobToDataUrl(item.blob),
    })));
    const backup = {
      format: "bei-mir-journal-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: state.entries,
      media: portableMedia,
    };
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bei-mir-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    dataMessage.textContent = `${state.entries.length} Einträge wurden exportiert.`;
  } catch {
    dataMessage.textContent = "Das Backup konnte nicht erstellt werden.";
  }
}

function validateBackup(backup) {
  if (backup?.format !== "bei-mir-journal-backup" || !Array.isArray(backup.entries)) {
    throw new Error("Ungültiges Backup");
  }
  return backup;
}

async function restoreBackup(file) {
  dataMessage.textContent = "Backup wird geprüft …";
  try {
    const backup = validateBackup(JSON.parse(await file.text()));
    const importedMedia = (backup.media ?? []).map((item) => ({
      ...item,
      blob: typeof item.blob === "string" ? dataUrlToBlob(item.blob) : item.blob,
    }));
    const currentMedia = await JournalDB.getAllMedia();
    const entriesById = new Map(state.entries.map((entry) => [entry.id, entry]));
    backup.entries.forEach((entry) => entriesById.set(entry.id, entry));
    const mediaById = new Map(currentMedia.map((item) => [item.id, item]));
    importedMedia.forEach((item) => mediaById.set(item.id, item));
    const restoredEntries = [...entriesById.values()];

    await JournalDB.replaceAll(restoredEntries, [...mediaById.values()]);
    state.entries = restoredEntries;
    renderEntries();
    dataMessage.textContent = `${backup.entries.length} Einträge wurden aus dem Backup übernommen.`;
  } catch {
    dataMessage.textContent = "Diese Datei ist kein gültiges Journal-Backup.";
  } finally {
    importFile.value = "";
  }
}

async function updateStorageStatus() {
  if (!navigator.storage) {
    storageIndicator.textContent = "Lokal gespeichert";
    persistButton.hidden = true;
    return;
  }

  const [persistent, estimate] = await Promise.all([
    navigator.storage.persisted?.() ?? false,
    navigator.storage.estimate?.() ?? {},
  ]);
  const usedMb = estimate.usage ? Math.max(0.1, estimate.usage / 1024 / 1024).toFixed(1) : null;
  storageIndicator.textContent = persistent ? `Geschützt${usedMb ? ` · ${usedMb} MB` : ""}` : `Lokal${usedMb ? ` · ${usedMb} MB` : ""}`;
  persistButton.hidden = persistent || typeof navigator.storage.persist !== "function";
}

exportButton.addEventListener("click", createBackup);
importButton.addEventListener("click", () => importFile.click());
importFile.addEventListener("change", () => {
  if (importFile.files[0]) restoreBackup(importFile.files[0]);
});
persistButton.addEventListener("click", async () => {
  const persistent = await navigator.storage.persist();
  dataMessage.textContent = persistent
    ? "Der Browser schützt deine lokalen Journaldaten jetzt besser."
    : "Der Browser hat keinen dauerhaften Speicher zugesagt. Regelmäßige Backups bleiben wichtig.";
  await updateStorageStatus();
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

async function initializeApp() {
  applyTheme(localStorage.getItem(THEME_KEY) ?? "light");
  updateMood(50);

  try {
    const migratedEntries = await JournalDB.init(STORAGE_KEY);
    state.entries = await JournalDB.getAllEntries();
    renderEntries();
    saveButton.disabled = false;
    exportButton.disabled = false;
    importButton.disabled = false;
    persistButton.disabled = false;
    if (migratedEntries > 0) {
      dataMessage.textContent = `${migratedEntries} bisherige Einträge wurden sicher übernommen.`;
    }
    await updateStorageStatus();
  } catch {
    formMessage.textContent = "Der lokale Journalspeicher konnte nicht geöffnet werden.";
    storageIndicator.textContent = "Speicherfehler";
  }
}

initializeApp();
