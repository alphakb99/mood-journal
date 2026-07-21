const JournalDB = (() => {
  const DB_NAME = "bei-mir-journal";
  const DB_VERSION = 2;
  const MIGRATION_KEY = "bei-mir-indexeddb-migration-v1";
  let database;

  function requestAsPromise(request) {
    return new Promise((resolve, reject) => {
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
    });
  }

  function transactionAsPromise(transaction) {
    return new Promise((resolve, reject) => {
      transaction.addEventListener("complete", resolve);
      transaction.addEventListener("abort", () => reject(transaction.error));
      transaction.addEventListener("error", () => reject(transaction.error));
    });
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.addEventListener("upgradeneeded", () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("entries")) {
          const entries = db.createObjectStore("entries", { keyPath: "id" });
          entries.createIndex("createdAt", "createdAt");
        }
        if (!db.objectStoreNames.contains("media")) {
          const media = db.createObjectStore("media", { keyPath: "id" });
          media.createIndex("entryId", "entryId");
        }
        if (!db.objectStoreNames.contains("todos")) {
          const todos = db.createObjectStore("todos", { keyPath: "id" });
          todos.createIndex("date", "date");
          todos.createIndex("completedAt", "completedAt");
        }
      });

      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
      request.addEventListener("blocked", () => reject(new Error("Die Datenbank wird noch in einem anderen Tab verwendet.")));
    });
  }

  async function migrateLegacyEntries(storageKey) {
    if (localStorage.getItem(MIGRATION_KEY)) return 0;

    let legacyEntries = [];
    try {
      legacyEntries = JSON.parse(localStorage.getItem(storageKey)) ?? [];
    } catch {
      legacyEntries = [];
    }

    if (!Array.isArray(legacyEntries) || legacyEntries.length === 0) {
      localStorage.setItem(MIGRATION_KEY, "empty");
      return 0;
    }

    const transaction = database.transaction("entries", "readwrite");
    const store = transaction.objectStore("entries");
    legacyEntries.forEach((entry) => store.put(entry));
    await transactionAsPromise(transaction);
    localStorage.setItem(MIGRATION_KEY, new Date().toISOString());
    return legacyEntries.length;
  }

  async function init(legacyStorageKey) {
    if (!("indexedDB" in window)) throw new Error("IndexedDB wird von diesem Browser nicht unterstützt.");
    database = await openDatabase();
    return migrateLegacyEntries(legacyStorageKey);
  }

  function getAll(storeName) {
    const transaction = database.transaction(storeName, "readonly");
    return requestAsPromise(transaction.objectStore(storeName).getAll());
  }

  async function put(storeName, value) {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(value);
    await transactionAsPromise(transaction);
  }

  async function putEntryWithMedia(entry, media) {
    const transaction = database.transaction(["entries", "media"], "readwrite");
    transaction.objectStore("entries").put(entry);
    const mediaStore = transaction.objectStore("media");
    media.forEach((item) => mediaStore.put(item));
    await transactionAsPromise(transaction);
  }

  async function deleteEntry(id) {
    const transaction = database.transaction(["entries", "media"], "readwrite");
    transaction.objectStore("entries").delete(id);

    const mediaIndex = transaction.objectStore("media").index("entryId");
    const cursorRequest = mediaIndex.openKeyCursor(IDBKeyRange.only(id));
    cursorRequest.addEventListener("success", () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      transaction.objectStore("media").delete(cursor.primaryKey);
      cursor.continue();
    });

    await transactionAsPromise(transaction);
  }

  async function replaceAll(entries, media, todos = []) {
    const transaction = database.transaction(["entries", "media", "todos"], "readwrite");
    const entryStore = transaction.objectStore("entries");
    const mediaStore = transaction.objectStore("media");
    const todoStore = transaction.objectStore("todos");
    entryStore.clear();
    mediaStore.clear();
    todoStore.clear();
    entries.forEach((entry) => entryStore.put(entry));
    media.forEach((item) => mediaStore.put(item));
    todos.forEach((todo) => todoStore.put(todo));
    await transactionAsPromise(transaction);
  }

  return {
    init,
    getAllEntries: () => getAll("entries"),
    getAllMedia: () => getAll("media"),
    getAllTodos: () => getAll("todos"),
    putEntry: (entry) => put("entries", entry),
    putMedia: (media) => put("media", media),
    putTodo: (todo) => put("todos", todo),
    deleteTodo: (id) => {
      const transaction = database.transaction("todos", "readwrite");
      transaction.objectStore("todos").delete(id);
      return transactionAsPromise(transaction);
    },
    putEntryWithMedia,
    deleteEntry,
    replaceAll,
  };
})();
