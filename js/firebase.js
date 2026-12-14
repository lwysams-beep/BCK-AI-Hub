import { firebaseConfig } from './config.js';

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

export const db = firebase.firestore();
export const auth = firebase.auth();
export const storage = typeof firebase.storage === 'function' ? firebase.storage() : null;
export const FieldValue = firebase.firestore.FieldValue;

/**
 * 上傳壓縮後的圖片至 Firebase Storage。
 * 若 Storage 尚未啟用或規則阻擋，會自動降級回傳壓縮後的 Base64（需小於 950KB），確保不影響老師使用。
 */
export async function uploadResourceImage(blob, fallbackDataUrl, uid) {
    if (storage && blob) {
        try {
            const safeUid = uid || 'anonymous';
            const path = `resources/${safeUid}/${Date.now()}.jpg`;
            const ref = storage.ref().child(path);
            const snapshot = await ref.put(blob, {
                contentType: 'image/jpeg',
                cacheControl: 'public,max-age=31536000'
            });
            const downloadUrl = await snapshot.ref.getDownloadURL();
            return { url: downloadUrl, storagePath: path, usedFallback: false };
        } catch (err) {
            console.warn('Firebase Storage 上傳失敗，將嘗試降級使用 Base64 備援:', err);
        }
    }

    if (fallbackDataUrl && fallbackDataUrl.length <= 950000) {
        return { url: fallbackDataUrl, storagePath: '', usedFallback: true };
    }

    throw new Error('圖片上傳至 Firebase Storage 失敗，且 Base64 備援超過 1MB 上限。請檢查 Storage 權限規則或選用較小圖片。');
}

/**
 * 嘗試從 Firestore `users` collection 讀取教師名單（若尚未建立則靜默回傳空物件）
 */
export async function fetchRemoteTeacherDirectory() {
    try {
        const snap = await db.collection('users').get();
        const remoteMap = {};
        const remoteAdmins = new Set();
        snap.forEach((doc) => {
            const data = doc.data();
            const email = (data.email || doc.id || '').toLowerCase();
            if (email && data.name) {
                remoteMap[email] = data.name;
            }
            if (email && data.role === 'admin') {
                remoteAdmins.add(email);
            }
        });
        return { remoteMap, remoteAdmins };
    } catch (_) {
        // 若尚未建立 users collection 或規則未開放，靜默沿用預設名單
        return { remoteMap: {}, remoteAdmins: new Set() };
    }
}
