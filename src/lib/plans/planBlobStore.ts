const DB_NAME = "kammut.plan.blobs";
const STORE = "files";

interface StoredBlob {
  bytes: Uint8Array;
  mime: string;
  filename: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable"));
  });
}

export async function savePlanBlob(fileId: string, blob: StoredBlob): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not save plan file"));
  });
  db.close();
}

export async function loadPlanBlob(fileId: string): Promise<StoredBlob | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openDb();
    const stored = await new Promise<StoredBlob | null>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(fileId);
      request.onsuccess = () => resolve((request.result as StoredBlob | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("Could not read plan file"));
    });
    db.close();
    return stored;
  } catch {
    return null;
  }
}
