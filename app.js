const STORAGE_KEY = "bei-mir-journal-entries-v1";
const THEME_KEY = "bei-mir-theme";

const state = {
  mood: "ausgeglichen",
  moodScore: 50,
  emoji: "🙂",
  tag: null,
  entries: [],
  todos: [],
  pendingMedia: [],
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
const imageButton = document.querySelector("#imageButton");
const imageInput = document.querySelector("#imageInput");
const imagePreviews = document.querySelector("#imagePreviews");
const audioPreviews = document.querySelector("#audioPreviews");
const recordButton = document.querySelector("#recordButton");
const recordingStatus = document.querySelector("#recordingStatus");
const recordingTime = document.querySelector("#recordingTime");
const mediaCount = document.querySelector("#mediaCount");
const mediaMessage = document.querySelector("#mediaMessage");
const todoForm = document.querySelector("#todoForm");
const todoInput = document.querySelector("#todoInput");
const todoList = document.querySelector("#todoList");
const todoEmpty = document.querySelector("#todoEmpty");
const todoProgress = document.querySelector("#todoProgress");
const todoMessage = document.querySelector("#todoMessage");
const todoTimelineTemplate = document.querySelector("#todoTimelineTemplate");

let mediaRecorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingStartedAt = 0;
let recordingTimer = null;
let timelineObjectUrls = [];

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

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

async function renderEntries() {
  timelineObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  timelineObjectUrls = [];
  timeline.replaceChildren();
  const entries = [...state.entries];
  const completedTodos = state.todos.filter((todo) => todo.completed && todo.completedAt);
  let mediaItems = [];
  try {
    mediaItems = await JournalDB.getAllMedia();
  } catch {
    mediaItems = [];
  }
  const mediaByEntry = new Map();
  mediaItems.forEach((item) => {
    if (!mediaByEntry.has(item.entryId)) mediaByEntry.set(item.entryId, []);
    mediaByEntry.get(item.entryId).push(item);
  });
  const timelineItems = [
    ...entries.map((entry) => ({ type: "entry", date: entry.createdAt, value: entry })),
    ...completedTodos.map((todo) => ({ type: "todo", date: todo.completedAt, value: todo })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  emptyState.hidden = timelineItems.length > 0;
  timeline.hidden = timelineItems.length === 0;
  const entryLabel = `${entries.length} ${entries.length === 1 ? "Eintrag" : "Einträge"}`;
  const todoLabel = `${completedTodos.length} erledigt`;
  entryCount.textContent = `${entryLabel} · ${todoLabel}`;

  timelineItems.forEach((timelineItem) => {
    if (timelineItem.type === "todo") {
      const todo = timelineItem.value;
      const fragment = todoTimelineTemplate.content.cloneNode(true);
      fragment.querySelector(".entry-date").textContent = formatEntryDate(todo.completedAt);
      fragment.querySelector(".todo-text").textContent = todo.text;
      timeline.append(fragment);
      return;
    }

    const entry = timelineItem.value;
    const fragment = entryTemplate.content.cloneNode(true);
    fragment.querySelector(".entry-emoji").textContent = entry.emoji;
    fragment.querySelector(".entry-date").textContent = formatEntryDate(entry.createdAt);
    fragment.querySelector(".entry-text").textContent = entry.text;
    const gallery = fragment.querySelector(".entry-gallery");
    const audioList = fragment.querySelector(".entry-audio");
    (mediaByEntry.get(entry.id) ?? []).forEach((item) => {
      const url = URL.createObjectURL(item.blob);
      timelineObjectUrls.push(url);
      if (item.type === "image") {
        const image = document.createElement("img");
        image.src = url;
        image.alt = item.name ? `Journalfoto ${item.name}` : "Journalfoto";
        image.loading = "lazy";
        image.addEventListener("click", () => window.open(url, "_blank", "noopener"));
        gallery.append(image);
      }
      if (item.type === "audio") {
        const audio = document.createElement("audio");
        audio.src = url;
        audio.controls = true;
        audio.preload = "metadata";
        audioList.append(audio);
      }
    });
    const score = fragment.querySelector(".entry-score");
    score.textContent = entry.moodScore ? `${entry.moodScore}/100` : "";
    score.hidden = !entry.moodScore;
    const tag = fragment.querySelector(".entry-tag");
    tag.textContent = entry.tag ? `# ${entry.tag}` : entry.mood ?? "";
    fragment.querySelector(".delete-button").addEventListener("click", () => deleteEntry(entry.id));
    timeline.append(fragment);
  });
}

function renderTodos() {
  const todayTodos = state.todos
    .filter((todo) => todo.date === localDateKey())
    .sort((a, b) => Number(a.completed) - Number(b.completed) || new Date(a.createdAt) - new Date(b.createdAt));
  const completedCount = todayTodos.filter((todo) => todo.completed).length;
  todoList.replaceChildren();
  todoEmpty.hidden = todayTodos.length > 0;
  todoProgress.textContent = `${completedCount} von ${todayTodos.length}`;

  todayTodos.forEach((todo) => {
    const item = document.createElement("div");
    item.className = `todo-item${todo.completed ? " completed" : ""}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.setAttribute("aria-label", `${todo.text} als ${todo.completed ? "offen" : "erledigt"} markieren`);
    checkbox.addEventListener("change", () => toggleTodo(todo.id, checkbox.checked));
    const text = document.createElement("span");
    text.textContent = todo.text;
    const deleteButton = document.createElement("button");
    deleteButton.className = "todo-delete";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", "Aufgabe löschen");
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => deleteTodo(todo.id));
    item.append(checkbox, text, deleteButton);
    todoList.append(item);
  });
}

async function toggleTodo(id, completed) {
  const current = state.todos.find((todo) => todo.id === id);
  if (!current) return;
  const updated = {
    ...current,
    completed,
    completedAt: completed ? new Date().toISOString() : null,
  };
  try {
    await JournalDB.putTodo(updated);
    state.todos = state.todos.map((todo) => todo.id === id ? updated : todo);
    renderTodos();
    renderEntries();
    todoMessage.textContent = completed ? "Aufgabe erledigt und zur Timeline hinzugefügt. ✦" : "Aufgabe wieder geöffnet.";
  } catch {
    todoMessage.textContent = "Die Aufgabe konnte nicht aktualisiert werden.";
    renderTodos();
  }
}

async function deleteTodo(id) {
  try {
    await JournalDB.deleteTodo(id);
    state.todos = state.todos.filter((todo) => todo.id !== id);
    renderTodos();
    renderEntries();
  } catch {
    todoMessage.textContent = "Die Aufgabe konnte nicht gelöscht werden.";
  }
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
  clearPendingMedia();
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

function createId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) return;

  const todo = {
    id: createId(),
    text,
    date: localDateKey(),
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  };

  try {
    await JournalDB.putTodo(todo);
    state.todos.push(todo);
    todoForm.reset();
    todoMessage.textContent = "";
    renderTodos();
  } catch {
    todoMessage.textContent = "Die Aufgabe konnte nicht gespeichert werden.";
  }
});

function updateMediaCount() {
  const count = state.pendingMedia.length;
  mediaCount.textContent = `${count} ${count === 1 ? "Anhang" : "Anhänge"}`;
}

function removePendingMedia(id) {
  const item = state.pendingMedia.find((media) => media.id === id);
  if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
  state.pendingMedia = state.pendingMedia.filter((media) => media.id !== id);
  renderPendingMedia();
}

function renderPendingMedia() {
  imagePreviews.replaceChildren();
  audioPreviews.replaceChildren();

  state.pendingMedia.forEach((item) => {
    if (item.type === "image") {
      const preview = document.createElement("div");
      preview.className = "image-preview";
      const image = document.createElement("img");
      image.src = item.previewUrl;
      image.alt = "Ausgewähltes Journalfoto";
      const removeButton = document.createElement("button");
      removeButton.className = "remove-media";
      removeButton.type = "button";
      removeButton.setAttribute("aria-label", "Bild entfernen");
      removeButton.textContent = "×";
      removeButton.addEventListener("click", () => removePendingMedia(item.id));
      preview.append(image, removeButton);
      imagePreviews.append(preview);
    }

    if (item.type === "audio") {
      const preview = document.createElement("div");
      preview.className = "audio-preview";
      const audio = document.createElement("audio");
      audio.src = item.previewUrl;
      audio.controls = true;
      audio.preload = "metadata";
      const removeButton = document.createElement("button");
      removeButton.className = "remove-media";
      removeButton.type = "button";
      removeButton.setAttribute("aria-label", "Sprachmemo entfernen");
      removeButton.textContent = "×";
      removeButton.addEventListener("click", () => removePendingMedia(item.id));
      preview.append(audio, removeButton);
      audioPreviews.append(preview);
    }
  });

  updateMediaCount();
}

function clearPendingMedia() {
  state.pendingMedia.forEach((item) => {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  });
  state.pendingMedia = [];
  imagePreviews.replaceChildren();
  audioPreviews.replaceChildren();
  mediaMessage.textContent = "";
  updateMediaCount();
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.addEventListener("load", () => {
      URL.revokeObjectURL(url);
      resolve(image);
    });
    image.addEventListener("error", () => {
      URL.revokeObjectURL(url);
      reject(new Error("Bild konnte nicht gelesen werden"));
    });
    image.src = url;
  });
}

async function compressImage(file) {
  const image = await loadImage(file);
  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Bildkomprimierung fehlgeschlagen")),
      "image/jpeg",
      0.82,
    );
  });
}

imageButton.addEventListener("click", () => imageInput.click());
imageInput.addEventListener("change", async () => {
  const existingImages = state.pendingMedia.filter((item) => item.type === "image").length;
  const availableSlots = Math.max(0, 6 - existingImages);
  const files = [...imageInput.files].slice(0, availableSlots);
  imageInput.value = "";

  if (availableSlots === 0) {
    mediaMessage.textContent = "Pro Eintrag sind maximal 6 Bilder möglich.";
    return;
  }

  imageButton.disabled = true;
  saveButton.disabled = true;
  mediaMessage.textContent = "Bilder werden vorbereitet …";
  let failures = 0;
  for (const file of files) {
    try {
      const blob = await compressImage(file);
      state.pendingMedia.push({
        id: createId(),
        type: "image",
        blob,
        name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
        previewUrl: URL.createObjectURL(blob),
        createdAt: new Date().toISOString(),
      });
    } catch {
      failures += 1;
    }
  }
  imageButton.disabled = false;
  saveButton.disabled = false;
  renderPendingMedia();
  mediaMessage.textContent = failures ? `${failures} Bild(er) konnten nicht verarbeitet werden.` : "";
});

function updateRecordingTime() {
  const seconds = Math.floor((Date.now() - recordingStartedAt) / 1000);
  const minutesPart = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secondsPart = String(seconds % 60).padStart(2, "0");
  recordingTime.textContent = `${minutesPart}:${secondsPart}`;
  if (seconds >= 600) stopRecording();
}

function finishRecordingUi() {
  window.clearInterval(recordingTimer);
  recordingTimer = null;
  recordingStatus.hidden = true;
  recordButton.classList.remove("recording");
  recordButton.innerHTML = "<span>●</span> Sprachmemo";
  recordingStream?.getTracks().forEach((track) => track.stop());
  recordingStream = null;
}

function stopRecording() {
  if (mediaRecorder?.state === "recording") mediaRecorder.stop();
}

async function startRecording() {
  const audioCount = state.pendingMedia.filter((item) => item.type === "audio").length;
  if (audioCount >= 3) {
    mediaMessage.textContent = "Pro Eintrag sind maximal 3 Sprachmemos möglich.";
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !("MediaRecorder" in window)) {
    mediaMessage.textContent = "Sprachaufnahmen werden in diesem Browser nicht unterstützt.";
    return;
  }

  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeTypes = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
    const mimeType = mimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
    mediaRecorder = new MediaRecorder(recordingStream, mimeType ? { mimeType } : undefined);
    recordingChunks = [];

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) recordingChunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      const blob = new Blob(recordingChunks, { type: mediaRecorder.mimeType || "audio/webm" });
      if (blob.size > 0) {
        state.pendingMedia.push({
          id: createId(),
          type: "audio",
          blob,
          name: `Sprachmemo-${new Date().toISOString().replace(/[:.]/g, "-")}`,
          previewUrl: URL.createObjectURL(blob),
          createdAt: new Date().toISOString(),
        });
        renderPendingMedia();
      }
      finishRecordingUi();
    });
    mediaRecorder.addEventListener("error", () => {
      mediaMessage.textContent = "Bei der Aufnahme ist ein Fehler aufgetreten.";
      finishRecordingUi();
    });

    mediaRecorder.start(1000);
    recordingStartedAt = Date.now();
    recordingTime.textContent = "00:00";
    recordingStatus.hidden = false;
    recordButton.classList.add("recording");
    recordButton.innerHTML = "<span>■</span> Aufnahme stoppen";
    recordingTimer = window.setInterval(updateRecordingTime, 1000);
    mediaMessage.textContent = "";
  } catch {
    mediaMessage.textContent = "Bitte erlaube den Mikrofonzugriff, um ein Sprachmemo aufzunehmen.";
    finishRecordingUi();
  }
}

recordButton.addEventListener("click", () => {
  if (mediaRecorder?.state === "recording") stopRecording();
  else startRecording();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = textInput.value.trim();

  if (!text && state.pendingMedia.length === 0) {
    formMessage.textContent = "Schreib ein paar Worte oder füge eine Erinnerung hinzu.";
    textInput.focus();
    return;
  }

  if (mediaRecorder?.state === "recording") {
    mediaMessage.textContent = "Bitte beende zuerst die laufende Sprachaufnahme.";
    return;
  }

  const entry = {
    id: createId(),
    mood: state.mood,
    moodScore: state.moodScore,
    emoji: state.emoji,
    tag: state.tag,
    text,
    mediaIds: state.pendingMedia.map((item) => item.id),
    createdAt: new Date().toISOString(),
  };

  try {
    const media = state.pendingMedia.map(({ previewUrl, ...item }) => ({ ...item, entryId: entry.id }));
    await JournalDB.putEntryWithMedia(entry, media);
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
      version: 2,
      exportedAt: new Date().toISOString(),
      entries: state.entries,
      media: portableMedia,
      todos: state.todos,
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
    dataMessage.textContent = `${state.entries.length} Einträge und ${state.todos.length} Aufgaben wurden exportiert.`;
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
    const currentTodos = await JournalDB.getAllTodos();
    const entriesById = new Map(state.entries.map((entry) => [entry.id, entry]));
    backup.entries.forEach((entry) => entriesById.set(entry.id, entry));
    const mediaById = new Map(currentMedia.map((item) => [item.id, item]));
    importedMedia.forEach((item) => mediaById.set(item.id, item));
    const todosById = new Map(currentTodos.map((todo) => [todo.id, todo]));
    (backup.todos ?? []).forEach((todo) => todosById.set(todo.id, todo));
    const restoredEntries = [...entriesById.values()];
    const restoredTodos = [...todosById.values()];

    await JournalDB.replaceAll(restoredEntries, [...mediaById.values()], restoredTodos);
    state.entries = restoredEntries;
    state.todos = restoredTodos;
    renderTodos();
    renderEntries();
    dataMessage.textContent = `${backup.entries.length} Einträge und ${(backup.todos ?? []).length} Aufgaben wurden übernommen.`;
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
    state.todos = await JournalDB.getAllTodos();
    renderTodos();
    renderEntries();
    todoInput.disabled = false;
    todoForm.querySelector("button").disabled = false;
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
