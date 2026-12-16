import { openDB } from 'idb';

const DB_NAME = 'l_rekap_falatehan_db';
const STORE_NAME = 'acquisitions';

// 1. Inisialisasi IndexedDB
export async function initDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('status', 'status');
        store.createIndex('type', 'type');
        store.createIndex('createdAt', 'createdAt');
      }
    },
  });
}

// 2. Mengunci penyimpanan HP agar tidak dihapus otomatis oleh sistem/browser
export async function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    const isPersisted = await navigator.storage.persisted();
    if (!isPersisted) {
      const granted = await navigator.storage.persist();
      return granted;
    }
    return true;
  }
  return false;
}

export async function getStorageInfo() {
  if (navigator.storage && navigator.storage.estimate) {
    const { usage, quota } = await navigator.storage.estimate();
    const persisted = await navigator.storage.persisted();
    return {
      persisted,
      usageMB: (usage / (1024 * 1024)).toFixed(2),
      quotaMB: (quota / (1024 * 1024)).toFixed(0),
    };
  }
  return { persisted: false, usageMB: '0', quotaMB: '0' };
}

// 3. Kompresi gambar agar hemat memori HP tapi teks tetap tajam untuk OCR & laporan
export function compressImage(file, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

// 4. Operasi CRUD
export async function saveAcquisition(record) {
  const db = await initDB();
  await db.put(STORE_NAME, {
    ...record,
    updatedAt: new Date().toISOString(),
  });
}

export async function getAllAcquisitions() {
  const db = await initDB();
  const all = await db.getAll(STORE_NAME);
  return all.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function deleteAcquisition(id) {
  const db = await initDB();
  await db.delete(STORE_NAME, id);
}

export async function clearExportedRecords() {
  const db = await initDB();
  const all = await db.getAll(STORE_NAME);
  const tx = db.transaction(STORE_NAME, 'readwrite');
  for (const item of all) {
    if (item.status === 'ready') {
      await tx.store.delete(item.id);
    }
  }
  await tx.done;
}

// Delete only records from the explicitly confirmed export snapshot.
// A record edited after export, a draft, or a different acquisition type is retained.
export async function deleteExportedBatch(type, snapshot) {
  if(!['livin','merchant'].includes(type)||!Array.isArray(snapshot)||!snapshot.length)return 0;
  const db=await initDB();
  const tx=db.transaction(STORE_NAME,'readwrite');
  let deleted=0;
  for(const entry of snapshot){
    const current=await tx.store.get(entry.id);
    if(current&&current.type===type&&current.status==='ready'&&entry.updatedAt&&current.updatedAt===entry.updatedAt){
      await tx.store.delete(entry.id);
      deleted++;
    }
  }
  await tx.done;
  return deleted;
}
