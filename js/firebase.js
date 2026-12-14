import { cloudinaryConfig, firebaseConfig } from './config.js';

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

export const db = firebase.firestore();
export const auth = firebase.auth();
export const FieldValue = firebase.firestore.FieldValue;

/**
 * 上傳壓縮後的圖片至 Cloudinary（免綁卡免費圖床，Unsigned Upload）。
 * 若尚未在 config.js 填入 cloudName / uploadPreset，或網路上傳失敗，
 * 會自動降級使用壓縮後的 Base64（需小於 950KB），確保老師隨時能正常發布。
 */
export async function uploadResourceImage(blob, fallbackDataUrl, uid) {
    const cloudName = (cloudinaryConfig.cloudName || '').trim();
    const uploadPreset = (cloudinaryConfig.uploadPreset || '').trim();

    if (cloudName && uploadPreset && blob) {
        try {
            const formData = new FormData();
            formData.append('file', blob, `resource_${uid || 'teacher'}_${Date.now()}.jpg`);
            formData.append('upload_preset', uploadPreset);
            if (cloudinaryConfig.folder) {
                formData.append('folder', cloudinaryConfig.folder);
            }

            const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Cloudinary HTTP ${response.status}: ${errText}`);
            }

            const result = await response.json();
            if (!result.secure_url) {
                throw new Error('Cloudinary 未回傳圖片網址');
            }

            return {
                url: result.secure_url,
                publicId: result.public_id || '',
                usedFallback: false,
                fallbackReason: ''
            };
        } catch (err) {
            console.warn('Cloudinary 上傳失敗，將嘗試降級使用 Base64 備援:', err);
            if (fallbackDataUrl && fallbackDataUrl.length <= 950000) {
                return {
                    url: fallbackDataUrl,
                    publicId: '',
                    usedFallback: true,
                    fallbackReason: 'Cloudinary 上傳失敗，已改用相容模式儲存'
                };
            }
            throw new Error('圖片上傳至 Cloudinary 失敗，且備援檔案超過 1MB 上限。請檢查網路或 Cloudinary 設定。');
        }
    }

    if (fallbackDataUrl && fallbackDataUrl.length <= 950000) {
        return {
            url: fallbackDataUrl,
            publicId: '',
            usedFallback: true,
            fallbackReason: '尚未設定 Cloudinary，已暫以相容模式儲存'
        };
    }

    throw new Error('圖片壓縮後仍超過 1MB，請先設定 Cloudinary 或改用較小圖片。');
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
