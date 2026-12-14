import { subjectList, tag5C, tagKeywords } from './config.js';
import { db, uploadResourceImage } from './firebase.js';
import { getAppById, getPromptById, state } from './state.js';
import { compressImageFile, escapeHtml, sanitizeUrl, showToast } from './utils.js';

let pendingImage = null; // { blob, dataUrl }
let existingImageLink = ''; // 編輯圖片資源且未更換圖片時保留原值
let onDataChangedCallback = null;
let navigateCallback = null;

export function initUploadModule({ onDataChanged, onNavigate }) {
    onDataChangedCallback = onDataChanged;
    navigateCallback = onNavigate;

    renderSubjectCheckboxes();
    renderTagCheckboxes();
    bindUploadEvents();
    handleCategoryChange();
    handleResourceTypeChange();
}

function renderSubjectCheckboxes() {
    const container = document.getElementById('crossSubjectCheckboxes');
    if (!container) return;
    container.innerHTML = subjectList
        .map(sub => `<label class="checkbox-label"><input type="checkbox" name="crossSub" value="${escapeHtml(sub)}"> ${escapeHtml(sub)}</label>`)
        .join('');
}

function renderTagCheckboxes() {
    const container = document.getElementById('tagsCheckboxContainer');
    if (!container) return;

    const fiveCHtml = tag5C
        .map(t => `<label class="checkbox-label"><input type="checkbox" name="appTag" value="${escapeHtml(t.val)}"> ${escapeHtml(t.label)}</label>`)
        .join('');
    const kwHtml = tagKeywords
        .map(k => `<label class="checkbox-label"><input type="checkbox" name="appTag" value="${escapeHtml(k)}"> ${escapeHtml(k)}</label>`)
        .join('');

    container.innerHTML = `
        <div class="tag-category-title">🌟 5C+ 核心素養</div>
        ${fiveCHtml}
        <div class="tag-category-title">🔑 功能關鍵字</div>
        ${kwHtml}
    `;
}

function bindUploadEvents() {
    document.getElementById('uploadType')?.addEventListener('change', toggleUploadForm);
    document.getElementById('appCategory')?.addEventListener('change', handleCategoryChange);
    document.getElementById('appSubject')?.addEventListener('change', handleSubjectChange);
    document.getElementById('resourceType')?.addEventListener('change', handleResourceTypeChange);
    document.getElementById('appPrompt')?.addEventListener('blur', triggerAutoTag);
    document.getElementById('appFile')?.addEventListener('change', handleImageFileSelected);
    document.getElementById('submitBtn')?.addEventListener('click', submitUpload);
    document.getElementById('cancelBtn')?.addEventListener('click', () => resetForm(true));
    document.getElementById('deleteBtn')?.addEventListener('click', deleteResource);
}

export function toggleUploadForm() {
    const type = document.getElementById('uploadType').value;
    document.getElementById('appForm').style.display = type === 'app' ? 'block' : 'none';
    document.getElementById('promptForm').style.display = type === 'prompt' ? 'block' : 'none';
    resetForm(false);
}

export function handleCategoryChange() {
    const cat = document.getElementById('appCategory').value;
    const isAdmin = cat === 'admin';

    document.getElementById('subjectGroup').style.display = isAdmin ? 'none' : 'block';
    document.getElementById('adminTypeGroup').style.display = isAdmin ? 'block' : 'none';

    const tagsContainer = document.getElementById('tagsCheckboxContainer');
    if (isAdmin) {
        tagsContainer.style.opacity = '0.4';
        tagsContainer.style.pointerEvents = 'none';
        tagsContainer.style.filter = 'grayscale(100%)';
        tagsContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
    } else {
        tagsContainer.style.opacity = '1';
        tagsContainer.style.pointerEvents = 'auto';
        tagsContainer.style.filter = 'none';
    }
}

export function handleSubjectChange() {
    const sub = document.getElementById('appSubject').value;
    document.getElementById('crossSubjectSection').style.display = sub === '跨課程' ? 'block' : 'none';
}

export function handleResourceTypeChange() {
    const type = document.getElementById('resourceType').value;
    const linkGroup = document.getElementById('linkInputGroup');
    const fileGroup = document.getElementById('fileInputGroup');
    const linkLabel = document.getElementById('linkLabel');

    if (type === 'image') {
        linkGroup.style.display = 'none';
        fileGroup.style.display = 'block';
    } else {
        linkGroup.style.display = 'block';
        fileGroup.style.display = 'none';
        if (type === 'video') linkLabel.textContent = '影片連結 (YouTube / Google Drive)';
        else if (['presentation', 'worksheet', 'lessonplan'].includes(type)) {
            linkLabel.textContent = '雲端硬碟連結 (Google Drive / OneDrive)';
        } else {
            linkLabel.textContent = '網頁連結 (URL)';
        }
    }
}

async function handleImageFileSelected(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewBox = document.getElementById('imagePreviewBox');
    const previewImg = document.getElementById('imagePreview');

    try {
        const compressed = await compressImageFile(file);
        pendingImage = compressed;
        previewImg.src = compressed.dataUrl;
        previewBox.style.display = 'block';
    } catch (err) {
        console.error(err);
        showToast(err.message || '圖片處理失敗', 'error');
        e.target.value = '';
        pendingImage = null;
        previewBox.style.display = 'none';
    }
}

function triggerAutoTag() {
    if (document.getElementById('appCategory').value === 'admin') return;
    const combined = (document.getElementById('appPrompt').value || '') + (document.getElementById('appTitle').value || '');
    const checkTag = (val) => {
        const cb = document.querySelector(`#upload input[name="appTag"][value="${val}"]`);
        if (cb) cb.checked = true;
    };

    if (combined.includes('畫') || combined.includes('創') || combined.includes('Design')) checkTag('Creativity');
    if (combined.includes('問') || combined.includes('思') || combined.includes('Think')) checkTag('Critical Thinking');
    if (combined.includes('組') || combined.includes('合') || combined.includes('Group')) checkTag('Collaboration');
    if (combined.includes('說') || combined.includes('話') || combined.includes('Speak')) checkTag('Communication');
    if (combined.includes('幫') || combined.includes('享') || combined.includes('Share')) checkTag('Contribution');
    if (combined.includes('AI')) checkTag('AI 生成');
    if (combined.includes('評估') || combined.includes('測驗')) checkTag('評估工具');
}

async function submitUpload() {
    if (!state.currentUser) {
        showToast('請先登入系統', 'warning');
        return;
    }

    const editId = document.getElementById('editModeId').value;
    const isEdit = editId !== '';
    const uploadType = document.getElementById('uploadType').value;
    const collection = uploadType === 'app' ? 'apps' : 'prompts';
    const submitBtn = document.getElementById('submitBtn');

    const title = document.getElementById(collection === 'apps' ? 'appTitle' : 'promptTitle').value.trim();
    if (!title) {
        showToast(collection === 'apps' ? '請填寫作品名稱' : '請填寫 Prompt 主題', 'warning');
        return;
    }

    const data = { title };
    if (isEdit) {
        // 編輯模式保留原作者與原發布時間，避免管理員編輯時覆蓋原作者資料
        data.updatedAt = Date.now();
        data.updatedBy = state.currentUser.email;
    } else {
        data.author = state.currentUser.name;
        data.authorEmail = state.currentUser.email;
        data.timestamp = Date.now();
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = isEdit ? '更新中...' : '發布中...';

    try {
        if (collection === 'apps') {
            const category = document.getElementById('appCategory').value;
            const subject = document.getElementById('appSubject').value;
            const rType = document.getElementById('resourceType').value;

            const crossSubs = [];
            if (category === 'teaching' && subject === '跨課程') {
                document.querySelectorAll('#upload input[name="crossSub"]:checked').forEach(cb => {
                    if (cb.value) crossSubs.push(cb.value);
                });
            }

            const selectedTags = [];
            if (category !== 'admin') {
                document.querySelectorAll('#upload input[name="appTag"]:checked').forEach(cb => {
                    selectedTags.push(cb.value);
                });
            }

            let finalLink = '';
            let cloudinaryPublicId = '';

            if (rType === 'image') {
                if (pendingImage) {
                    const uploadRes = await uploadResourceImage(
                        pendingImage.blob,
                        pendingImage.dataUrl,
                        state.currentUser.uid
                    );
                    finalLink = uploadRes.url;
                    cloudinaryPublicId = uploadRes.publicId || '';
                    if (uploadRes.usedFallback && uploadRes.fallbackReason) {
                        showToast(uploadRes.fallbackReason, 'warning', 4000);
                    }
                } else if (isEdit && existingImageLink) {
                    finalLink = existingImageLink;
                } else {
                    throw new Error('請選擇要上傳的圖片');
                }
            } else {
                const rawLink = document.getElementById('appLink').value.trim();
                if (!rawLink) {
                    throw new Error('請填寫資源連結 (URL)');
                }
                const safeLink = sanitizeUrl(rawLink, false);
                if (!safeLink) {
                    throw new Error('請輸入有效的 http:// 或 https:// 網址');
                }
                finalLink = safeLink;
            }

            Object.assign(data, {
                category,
                subject,
                crossSubjects: crossSubs,
                adminType: document.getElementById('appAdminType').value,
                resourceType: rType,
                link: finalLink,
                painPoint: document.getElementById('appPainPoint').value.trim(),
                promptText: document.getElementById('appPrompt').value.trim(),
                remarks: document.getElementById('appRemarks').value.trim(),
                tags: selectedTags
            });

            if (cloudinaryPublicId) {
                data.cloudinaryPublicId = cloudinaryPublicId;
            }
            if (!isEdit) {
                data.ratings = {};
                data.comments = [];
            }
        } else {
            const content = document.getElementById('promptContent').value.trim();
            if (!content) {
                throw new Error('請填寫指令內容');
            }
            Object.assign(data, {
                content,
                purpose: document.getElementById('promptPurpose').value.trim()
            });
            if (!isEdit) {
                data.likes = [];
                data.comments = [];
            }
        }

        if (isEdit) {
            await db.collection(collection).doc(editId).update(data);
            showToast('更新成功！', 'success');
        } else {
            await db.collection(collection).add(data);
            showToast('發布成功！', 'success');
        }

        resetForm(true);
        if (onDataChangedCallback) await onDataChangedCallback();
    } catch (err) {
        console.error('Submit failed:', err);
        showToast(err.message || '操作失敗，請稍後再試', 'error', 4000);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
}

async function deleteResource() {
    const docId = document.getElementById('editModeId').value;
    if (!docId) return;

    if (!confirm('⚠️ 確定要刪除這個資源嗎？此動作無法還原。')) return;

    const collection = document.getElementById('uploadType').value === 'app' ? 'apps' : 'prompts';
    const deleteBtn = document.getElementById('deleteBtn');
    deleteBtn.disabled = true;

    try {
        await db.collection(collection).doc(docId).delete();
        showToast('資源已刪除', 'success');
        resetForm(true);
        if (onDataChangedCallback) await onDataChangedCallback();
    } catch (err) {
        console.error('Delete failed:', err);
        showToast('刪除失敗：' + err.message, 'error');
    } finally {
        deleteBtn.disabled = false;
    }
}

export function editAppById(appId) {
    const app = getAppById(appId);
    if (!app) return;

    if (navigateCallback) navigateCallback('upload');
    document.getElementById('uploadType').value = 'app';
    toggleUploadForm();

    document.getElementById('editModeId').value = app.id;
    document.getElementById('appTitle').value = app.title || '';
    document.getElementById('appCategory').value = app.category || 'teaching';
    handleCategoryChange();

    document.getElementById('appSubject').value = app.subject || '中文';
    handleSubjectChange();

    document.querySelectorAll('#upload input[name="crossSub"]').forEach(cb => { cb.checked = false; });
    if (app.subject === '跨課程' && Array.isArray(app.crossSubjects)) {
        document.getElementById('crossSubjectSection').style.display = 'block';
        app.crossSubjects.forEach((sub) => {
            const cb = document.querySelector(`#upload input[name="crossSub"][value="${CSS.escape(sub.trim())}"]`);
            if (cb) cb.checked = true;
        });
    }

    document.getElementById('appAdminType').value = app.adminType || '校務運作';
    document.getElementById('resourceType').value = app.resourceType || 'url';
    handleResourceTypeChange();

    if (app.resourceType === 'image' && typeof app.link === 'string' && app.link) {
        existingImageLink = app.link;
        document.getElementById('imagePreview').src = app.link;
        document.getElementById('imagePreviewBox').style.display = 'block';
    } else {
        document.getElementById('appLink').value = app.link || '';
    }

    document.getElementById('appPainPoint').value = app.painPoint || '';
    document.getElementById('appPrompt').value = app.promptText || '';
    document.getElementById('appRemarks').value = app.remarks || '';

    document.querySelectorAll('#upload input[name="appTag"]').forEach(cb => { cb.checked = false; });
    if (app.category !== 'admin' && Array.isArray(app.tags)) {
        app.tags.forEach((tag) => {
            const cb = document.querySelector(`#upload input[name="appTag"][value="${CSS.escape(tag)}"]`);
            if (cb) cb.checked = true;
        });
    }

    enterEditButtonState();
}

export function editPromptById(promptId) {
    const p = getPromptById(promptId);
    if (!p) return;

    if (navigateCallback) navigateCallback('upload');
    document.getElementById('uploadType').value = 'prompt';
    toggleUploadForm();

    document.getElementById('editModeId').value = p.id;
    document.getElementById('promptTitle').value = p.title || '';
    document.getElementById('promptContent').value = p.content || '';
    document.getElementById('promptPurpose').value = p.purpose || '';

    enterEditButtonState();
}

function enterEditButtonState() {
    const btn = document.getElementById('submitBtn');
    btn.textContent = '確認更新';
    btn.classList.remove('btn-primary');
    btn.classList.add('btn-success');
    document.getElementById('cancelBtn').style.display = 'inline-flex';
    document.getElementById('deleteBtn').style.display = 'inline-flex';
}

export function resetForm(shouldRedirect = false) {
    const uploadRoot = document.getElementById('upload');
    if (uploadRoot) {
        uploadRoot
            .querySelectorAll('input[type="text"], input[type="file"], input[type="hidden"], textarea')
            .forEach(el => { el.value = ''; });
        uploadRoot.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
    }

    pendingImage = null;
    existingImageLink = '';

    document.getElementById('appCategory').value = 'teaching';
    handleCategoryChange();
    document.getElementById('crossSubjectSection').style.display = 'none';
    document.getElementById('imagePreviewBox').style.display = 'none';
    document.getElementById('imagePreview').src = '';
    document.getElementById('resourceType').value = 'url';
    handleResourceTypeChange();

    const btn = document.getElementById('submitBtn');
    btn.textContent = '確認發布';
    btn.classList.remove('btn-success');
    btn.classList.add('btn-primary');
    document.getElementById('cancelBtn').style.display = 'none';
    document.getElementById('deleteBtn').style.display = 'none';

    if (shouldRedirect && navigateCallback) {
        const currentType = document.getElementById('uploadType').value;
        navigateCallback(currentType === 'app' ? 'apps' : 'prompts');
    }
}
