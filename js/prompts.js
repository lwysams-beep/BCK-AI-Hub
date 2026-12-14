import { db, FieldValue } from './firebase.js';
import { canEditItem, getPromptById, state } from './state.js';
import { escapeHtml, formatDateTime, showToast } from './utils.js';

function getFilteredPrompts() {
    const { query, sort } = state.promptFilters;
    const q = query.trim().toLowerCase();

    const filtered = state.prompts.filter((p) => {
        if (!q) return true;
        const haystack = [p.title, p.purpose, p.content, p.author]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return haystack.includes(q);
    });

    filtered.sort((a, b) => {
        if (sort === 'likes') {
            return (b.likes?.length || 0) - (a.likes?.length || 0);
        }
        if (sort === 'comments') {
            return (b.comments?.length || 0) - (a.comments?.length || 0);
        }
        return (b.timestamp || 0) - (a.timestamp || 0);
    });

    return filtered;
}

export function renderPrompts() {
    const container = document.getElementById('promptsContainer');
    const countEl = document.getElementById('promptsResultCount');
    if (!container) return;

    const filtered = getFilteredPrompts();
    if (countEl) {
        countEl.textContent = `顯示 ${filtered.length} / ${state.prompts.length} 則指令`;
    }

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state">找不到符合條件的 Prompt 指令。</div>`;
        return;
    }

    const uid = state.currentUser?.uid;

    const html = filtered.map((p) => {
        const safeId = escapeHtml(p.id);
        const safeTitle = escapeHtml(p.title || '(未命名指令)');
        const safeAuthor = escapeHtml(p.author || '未知老師');
        const safeDate = escapeHtml(formatDateTime(p.timestamp));
        const safePurpose = escapeHtml(p.purpose || '');
        const safeContent = escapeHtml(p.content || '');

        const editBtn = canEditItem(p)
            ? `<button type="button" class="btn btn-outline btn-xs" data-action="edit-prompt" data-id="${safeId}">✏️ 編輯</button>`
            : '';

        const likes = Array.isArray(p.likes) ? p.likes : [];
        const userHasLiked = uid ? likes.includes(uid) : false;

        let commentsHtml = `<div style="color:#aaa; font-style:italic; font-size:0.8rem; padding:5px 0;">暫無留言，快來第一個分享吧！</div>`;
        if (Array.isArray(p.comments) && p.comments.length > 0) {
            commentsHtml = p.comments
                .map(c => `<div class="comment-item"><span class="comment-author">${escapeHtml(c.author)}：</span><span class="comment-content">${escapeHtml(c.content)}</span></div>`)
                .join('');
        }

        return `
            <div class="card" id="prompt-${safeId}">
                <div class="card-content">
                    <div class="card-title-row">
                        <h3>${safeTitle}</h3>
                        ${editBtn}
                    </div>
                    <div style="font-size:0.82rem; color:#7f8c8d; margin-bottom:10px;">
                        ${safeAuthor} • ${safeDate}
                    </div>
                    <p style="margin-top:0;"><strong>🎯 用途：</strong>${safePurpose}</p>
                    <div class="prompt-content-display">${safeContent}</div>

                    <div class="actions-bar">
                        <div class="like-section">
                            <button type="button" class="like-btn ${userHasLiked ? 'liked' : ''}" data-action="like-prompt" data-id="${safeId}" aria-label="讚好">❤️</button>
                            <span class="like-count">${likes.length} 人讚好</span>
                        </div>
                        <button type="button" class="btn btn-outline btn-xs" data-action="copy-prompt" data-id="${safeId}">📋 複製指令</button>
                    </div>

                    <div class="comments-section">
                        <div class="comments-title">💬 交流與回應 (${p.comments?.length || 0})</div>
                        <div class="comment-list">${commentsHtml}</div>
                        <div class="comment-input-group">
                            <input type="text" id="prompt_comment_input_${safeId}" class="comment-input" data-comment-prompt="${safeId}" placeholder="對此 Prompt 提出建議或分享用法...">
                            <button type="button" class="btn btn-primary btn-xs" data-action="comment-prompt" data-id="${safeId}">送出</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = html;
}

export async function togglePromptLike(promptId) {
    const prompt = getPromptById(promptId);
    if (!prompt || !state.currentUser) return;

    const uid = state.currentUser.uid;
    const likes = Array.isArray(prompt.likes) ? prompt.likes : [];
    const userHasLiked = likes.includes(uid);

    const docRef = db.collection('prompts').doc(promptId);
    const op = userHasLiked ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid);

    try {
        try {
            await docRef.update({ likes: op });
        } catch (_) {
            if (!userHasLiked) {
                await docRef.set({ likes: [uid] }, { merge: true });
            }
        }

        prompt.likes = userHasLiked
            ? likes.filter(id => id !== uid)
            : [...likes, uid];
        renderPrompts();
    } catch (err) {
        console.error(err);
        showToast('更新讚好失敗：' + err.message, 'error');
    }
}

export async function copyPromptById(promptId) {
    const prompt = getPromptById(promptId);
    if (!prompt) return;

    try {
        await navigator.clipboard.writeText(prompt.content || '');
        showToast('已複製 Prompt 指令！', 'success');
    } catch (_) {
        // 舊版瀏覽器備援
        const ta = document.createElement('textarea');
        ta.value = prompt.content || '';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast('已複製 Prompt 指令！', 'success');
    }
}

export async function submitPromptComment(promptId) {
    const prompt = getPromptById(promptId);
    if (!prompt || !state.currentUser) return;

    const input = document.getElementById(`prompt_comment_input_${promptId}`);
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
        const docRef = db.collection('prompts').doc(promptId);
        try {
            await docRef.update({ comments: FieldValue.arrayUnion(newComment) });
        } catch (_) {
            await docRef.set({ comments: [newComment] }, { merge: true });
        }

        prompt.comments = [...(prompt.comments || []), newComment];
        showToast('留言已送出', 'success');
        renderPrompts();
    } catch (err) {
        console.error(err);
        showToast('留言送出失敗：' + err.message, 'error');
        input.disabled = false;
    }
}
