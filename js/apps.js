import { adminColors, resourceTypeConfig, subjectColors, tag5CValues, tagMap } from './config.js';
import { db, FieldValue } from './firebase.js';
import { canEditItem, getAppById, state } from './state.js';
import { escapeHtml, formatDateTime, openLightbox, sanitizeUrl, showToast } from './utils.js';

function getAppAverageScore(app) {
    const values = app.ratings ? Object.values(app.ratings) : [];
    if (!values.length) return 0;
    const sum = values.reduce((acc, r) => acc + ((r.ease || 0) + (r.effect || 0)) / 2, 0);
    return sum / values.length;
}

function getFilteredApps() {
    const { category, subject, resourceType, query, sort } = state.appFilters;
    const q = query.trim().toLowerCase();

    const filtered = state.apps.filter((app) => {
        if (category === 'teaching' && app.category !== 'teaching') return false;
        if (category === 'admin' && app.category !== 'admin') return false;
        if (category === 'value' && app.subject !== '價值觀教育') return false;

        if (subject !== 'all') {
            const matchMain = app.subject === subject;
            const matchCross = Array.isArray(app.crossSubjects) && app.crossSubjects.includes(subject);
            if (!matchMain && !matchCross) return false;
        }

        if (resourceType !== 'all' && (app.resourceType || 'url') !== resourceType) {
            return false;
        }

        if (q) {
            const haystack = [
                app.title,
                app.author,
                app.painPoint,
                app.remarks,
                app.promptText,
                app.subject,
                app.adminType,
                ...(Array.isArray(app.crossSubjects) ? app.crossSubjects : []),
                ...(Array.isArray(app.tags) ? app.tags : [])
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            if (!haystack.includes(q)) return false;
        }

        return true;
    });

    filtered.sort((a, b) => {
        if (sort === 'rating') {
            return getAppAverageScore(b) - getAppAverageScore(a);
        }
        if (sort === 'comments') {
            return (b.comments?.length || 0) - (a.comments?.length || 0);
        }
        return (b.timestamp || 0) - (a.timestamp || 0);
    });

    return filtered;
}

export function renderApps() {
    const container = document.getElementById('appsContainer');
    const countEl = document.getElementById('appsResultCount');
    if (!container) return;

    const filtered = getFilteredApps();
    if (countEl) {
        countEl.textContent = `顯示 ${filtered.length} / ${state.apps.length} 項資源`;
    }

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state">找不到符合條件的資源，請調整搜尋關鍵字或篩選條件。</div>`;
        return;
    }

    const html = filtered.map((app) => buildAppCardHtml(app)).join('');
    container.innerHTML = html;
}

function buildAppCardHtml(app) {
    const safeId = escapeHtml(app.id);
    const safeTitle = escapeHtml(app.title || '(未命名作品)');
    const safeAuthor = escapeHtml(app.author || '未知老師');
    const safePainPoint = escapeHtml(app.painPoint || '');
    const safeDate = escapeHtml(formatDateTime(app.timestamp));

    let tagsHtml = '';
    if (Array.isArray(app.tags) && app.tags.length > 0) {
        const fiveCTags = [];
        const kwTags = [];
        app.tags.forEach((t) => {
            if (!t) return;
            if (tag5CValues.includes(t)) fiveCTags.push(tagMap[t]);
            else kwTags.push(t);
        });
        const inner = [
            ...fiveCTags.map(label => `<span class="tag smart-tag">🌟 ${escapeHtml(label)}</span>`),
            ...kwTags.map(label => `<span class="tag keyword-tag">🏷️ ${escapeHtml(label)}</span>`)
        ].join('');
        if (inner) tagsHtml = `<div class="tags-container">${inner}</div>`;
    }

    let catBadge = '';
    let cardClass = app.category === 'admin' ? 'admin' : 'teaching';

    if (app.category === 'teaching') {
        if (app.subject === '跨課程') {
            const validCross = (app.crossSubjects || []).filter(s => s && s.trim() !== '');
            const crossText = validCross.length > 0 ? validCross.join(' + ') : '綜合';
            catBadge = `<span class="tag" style="background:#7f8c8d; color:white">跨課程: ${escapeHtml(crossText)}</span>`;
        } else if (app.subject === '價值觀教育') {
            catBadge = `<span class="tag" style="background:var(--value-edu-color); color:white">💗 ${escapeHtml(app.subject)}</span>`;
            cardClass = 'value-edu';
        } else {
            const color = subjectColors[app.subject] || 'var(--accent-dark)';
            catBadge = `<span class="tag" style="background:${color}; color:white">學教評: ${escapeHtml(app.subject || '未分類')}</span>`;
        }
    } else {
        const color = adminColors[app.adminType] || 'var(--admin-color)';
        catBadge = `<span class="tag" style="background:${color}; color:white">行政: ${escapeHtml(app.adminType || '未分類')}</span>`;
    }

    const editBtn = canEditItem(app)
        ? `<button type="button" class="btn btn-outline btn-xs" data-action="edit-app" data-id="${safeId}">✏️ 編輯</button>`
        : '';

    const type = app.resourceType || 'url';
    const typeInfo = resourceTypeConfig[type] || resourceTypeConfig.url;
    const typeBadgeHtml = `<div class="type-badge">${typeInfo.icon} ${typeInfo.label}</div>`;

    const safeImageUrl = sanitizeUrl(app.link, true);
    const safeWebUrl = sanitizeUrl(app.link, false);

    let previewHtml = '';
    if (type === 'image' && safeImageUrl) {
        previewHtml = `<img src="${escapeHtml(safeImageUrl)}" alt="${safeTitle}" loading="lazy" class="app-preview clickable" data-action="open-image" data-id="${safeId}">`;
    } else if (type === 'video') {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">🎬</div><div class="preview-type">Video Resource</div></div>`;
    } else if (type === 'audio') {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">🔊</div><div class="preview-type">Audio Clip</div></div>`;
    } else if (type === 'presentation') {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">📊</div><div class="preview-type">Presentation</div></div>`;
    } else if (type === 'worksheet') {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">📄</div><div class="preview-type">Worksheet</div></div>`;
    } else if (type === 'lessonplan') {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">📝</div><div class="preview-type">Lesson Plan</div></div>`;
    } else if (safeWebUrl) {
        const thumbUrl = `https://image.thum.io/get/width/600/allowJPG/${encodeURI(safeWebUrl)}`;
        previewHtml = `<img src="${escapeHtml(thumbUrl)}" alt="${safeTitle}" loading="lazy" class="app-preview" onerror="this.style.display='none'">`;
    } else {
        previewHtml = `<div class="app-preview-placeholder"><div class="preview-icon">🌐</div></div>`;
    }

    const ratings = app.ratings || {};
    const ratingValues = Object.values(ratings);
    let avgEase = '-';
    let avgEffect = '-';
    if (ratingValues.length > 0) {
        const totalEase = ratingValues.reduce((sum, r) => sum + (r.ease || 0), 0);
        const totalEffect = ratingValues.reduce((sum, r) => sum + (r.effect || 0), 0);
        avgEase = (totalEase / ratingValues.length).toFixed(1);
        avgEffect = (totalEffect / ratingValues.length).toFixed(1);
    }

    const uid = state.currentUser?.uid;
    const hasRated = uid ? ratings[uid] : null;
    const ratingHtml = hasRated
        ? `<div style="margin-top:5px; color:var(--success); font-size:0.85rem;">✅ 你已評價 (易: ${escapeHtml(hasRated.ease)}, 效: ${escapeHtml(hasRated.effect)})</div>`
        : `<div class="rating-form">
               <div class="rating-input-row">
                   <label for="ease_${safeId}">易用:</label>
                   <select id="ease_${safeId}" class="rating-select">
                       <option value="5">5</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option>
                   </select>
                   <label for="effect_${safeId}">成效:</label>
                   <select id="effect_${safeId}" class="rating-select">
                       <option value="5">5</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option>
                   </select>
                   <button type="button" class="btn btn-primary btn-xs" data-action="rate-app" data-id="${safeId}">評分</button>
               </div>
           </div>`;

    let commentsHtml = `<div style="color:#aaa; font-style:italic; font-size:0.8rem; padding:5px 0;">暫無留言</div>`;
    if (Array.isArray(app.comments) && app.comments.length > 0) {
        commentsHtml = app.comments
            .map(c => `<div class="comment-item"><span class="comment-author">${escapeHtml(c.author)}：</span><span class="comment-content">${escapeHtml(c.content)}</span></div>`)
            .join('');
    }

    const promptHtml = app.promptText
        ? `<div class="prompt-box" title="Prompt 指令">${escapeHtml(app.promptText)}</div>`
        : '';
    const remarksHtml = app.remarks
        ? `<div class="remark-alert"><span class="remark-icon">⚠️</span><span><strong>備註：</strong>${escapeHtml(app.remarks)}</span></div>`
        : '';

    let actionBtnHtml = '';
    if (type === 'image' && safeImageUrl) {
        actionBtnHtml = `<button type="button" class="btn btn-primary btn-block" data-action="open-image" data-id="${safeId}">🔍 檢視原圖</button>`;
    } else if (safeWebUrl) {
        actionBtnHtml = `<a href="${escapeHtml(safeWebUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-block">前往資源 ↗</a>`;
    } else {
        actionBtnHtml = `<button type="button" class="btn btn-outline btn-block" disabled>無有效資源連結</button>`;
    }

    return `
        <div class="card ${cardClass}" id="app-${safeId}">
            ${typeBadgeHtml}
            ${previewHtml}
            <div class="card-content">
                <div class="card-title-row">
                    <h3>${safeTitle}</h3>
                    ${editBtn}
                </div>
                <div style="font-size:0.85rem; color:#7f8c8d; margin-bottom:10px;">
                    由 ${safeAuthor} 提供 • <span style="font-size:0.75rem">${safeDate}</span>
                </div>
                <div>${catBadge}</div>
                <p style="font-size:0.9rem; color:#444"><strong>💡 解決難點：</strong> ${safePainPoint}</p>
                ${remarksHtml}
                ${promptHtml}
                ${tagsHtml}
                <div class="rating-badge-container">
                    <div class="badge-rate bg-ease"><span class="rate-label">易用度</span><span class="rate-score">${avgEase}</span></div>
                    <div class="badge-rate bg-effect"><span class="rate-label">成效</span><span class="rate-score">${avgEffect}</span></div>
                </div>
                ${ratingHtml}
                <div class="comments-section">
                    <div class="comments-title">💬 同事留言 (${app.comments?.length || 0})</div>
                    <div class="comment-list">${commentsHtml}</div>
                    <div class="comment-input-group">
                        <input type="text" id="comment_input_${safeId}" class="comment-input" data-comment-app="${safeId}" placeholder="撰寫留言...">
                        <button type="button" class="btn btn-primary btn-xs" data-action="comment-app" data-id="${safeId}">送出</button>
                    </div>
                </div>
                ${actionBtnHtml}
            </div>
        </div>
    `;
}

export async function submitAppRating(appId, onAfterUpdate) {
    const app = getAppById(appId);
    if (!app || !state.currentUser) return;

    const easeEl = document.getElementById(`ease_${appId}`);
    const effectEl = document.getElementById(`effect_${appId}`);
    if (!easeEl || !effectEl) return;

    const rating = {
        ease: parseInt(easeEl.value, 10),
        effect: parseInt(effectEl.value, 10)
    };

    const docRef = db.collection('apps').doc(appId);
    try {
        await docRef.update({ [`ratings.${state.currentUser.uid}`]: rating });
    } catch (_) {
        await docRef.set({ ratings: { [state.currentUser.uid]: rating } }, { merge: true });
    }

    app.ratings = { ...(app.ratings || {}), [state.currentUser.uid]: rating };
    showToast('評分成功！', 'success');
    renderApps();
    if (onAfterUpdate) onAfterUpdate();
}

export async function submitAppComment(appId) {
    const app = getAppById(appId);
    if (!app || !state.currentUser) return;

    const input = document.getElementById(`comment_input_${appId}`);
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const newComment = {
        author: state.currentUser.name,
        content: text,
        timestamp: Date.now()
    };

    input.disabled = true;
    try {
        const docRef = db.collection('apps').doc(appId);
        try {
            await docRef.update({ comments: FieldValue.arrayUnion(newComment) });
        } catch (_) {
            await docRef.set({ comments: [newComment] }, { merge: true });
        }

        app.comments = [...(app.comments || []), newComment];
        showToast('留言已送出', 'success');
        renderApps();
    } catch (err) {
        console.error(err);
        showToast('留言送出失敗：' + err.message, 'error');
        input.disabled = false;
    }
}

export function openAppImageById(appId) {
    const app = getAppById(appId);
    if (!app) return;
    const url = sanitizeUrl(app.link, true);
    if (!url) return;
    openLightbox(url, app.title || '');
}
