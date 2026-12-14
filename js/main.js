import { APP_VERSION, resourceTypeConfig, subjectList } from './config.js';
import { auth, db, fetchRemoteTeacherDirectory } from './firebase.js';
import { isSuperAdmin, setLoading, state } from './state.js';
import { closeLightbox, exportAppsToCsv, showToast } from './utils.js';
import { renderDashboard, renderSubjectChart } from './dashboard.js';
import { openAppImageById, renderApps, submitAppComment, submitAppRating } from './apps.js';
import { copyPromptById, renderPrompts, submitPromptComment, togglePromptLike } from './prompts.js';
import { editAppById, editPromptById, initUploadModule } from './upload.js';

function initStaticFilters() {
    const versionTag = document.getElementById('versionTag');
    if (versionTag) versionTag.textContent = APP_VERSION;

    const subjectSelect = document.getElementById('appsSubjectFilter');
    if (subjectSelect) {
        subjectList.forEach((sub) => {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent = sub;
            subjectSelect.appendChild(opt);
        });
    }

    const typeSelect = document.getElementById('appsTypeFilter');
    if (typeSelect) {
        Object.entries(resourceTypeConfig).forEach(([key, cfg]) => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = `${cfg.icon} ${cfg.label}`;
            typeSelect.appendChild(opt);
        });
    }
}

export function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId)?.classList.add('active');

    document.querySelectorAll('.menu-item').forEach(item => item.classList.remove('active'));
    document.getElementById(`menu-${pageId}`)?.classList.add('active');

    if (window.innerWidth <= 768 && document.querySelector('.sidebar')?.classList.contains('active')) {
        toggleSidebar();
    }
    const main = document.querySelector('.main-content');
    if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleSidebar() {
    if (window.innerWidth > 768) {
        document.body.classList.toggle('desktop-collapsed');
    } else {
        document.querySelector('.sidebar')?.classList.toggle('active');
        document.querySelector('.sidebar-overlay')?.classList.toggle('active');
    }
}

function focusOnItem(id, type) {
    if (type === 'prompt') {
        state.promptFilters.query = '';
        const searchEl = document.getElementById('promptsSearchInput');
        if (searchEl) searchEl.value = '';
        renderPrompts();
        showPage('prompts');
    } else {
        state.appFilters.category = 'all';
        state.appFilters.subject = 'all';
        state.appFilters.resourceType = 'all';
        state.appFilters.query = '';
        syncAppFilterUi();
        renderApps();
        showPage('apps');
    }

    setTimeout(() => {
        const el = document.getElementById(`${type}-${id}`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.remove('highlight-flash');
            void el.offsetWidth;
            el.classList.add('highlight-flash');
        }
    }, 100);
}

function syncAppFilterUi() {
    document.querySelectorAll('[data-app-cat]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.appCat === state.appFilters.category);
    });
    const searchEl = document.getElementById('appsSearchInput');
    if (searchEl) searchEl.value = state.appFilters.query;
    const subEl = document.getElementById('appsSubjectFilter');
    if (subEl) subEl.value = state.appFilters.subject;
    const typeEl = document.getElementById('appsTypeFilter');
    if (typeEl) typeEl.value = state.appFilters.resourceType;
}

async function loadData() {
    setLoading(true);
    try {
        const [appsSnap, promptsSnap] = await Promise.all([
            db.collection('apps').orderBy('timestamp', 'desc').get(),
            db.collection('prompts').orderBy('timestamp', 'desc').get()
        ]);

        state.apps = appsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        state.prompts = promptsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        renderDashboard();
        renderApps();
        renderPrompts();
    } catch (err) {
        console.error('Error loading data:', err);
        showToast('載入資料失敗：' + err.message, 'error', 4000);
    } finally {
        setLoading(false);
    }
}

function updateUserDisplay() {
    const display = document.getElementById('currentUserDisplay');
    const adminBadge = document.getElementById('adminRoleBadge');
    if (display && state.currentUser) {
        display.textContent = state.currentUser.name;
    }
    if (adminBadge) {
        adminBadge.style.display = isSuperAdmin() ? 'inline-block' : 'none';
    }
}

function bindGlobalEvents() {
    // 登入表單（支援 Enter 送出）
    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const pass = document.getElementById('loginPass').value;
        const msg = document.getElementById('loginMsg');
        const btn = document.getElementById('loginBtn');

        msg.textContent = '登入中...';
        btn.disabled = true;
        try {
            await auth.signInWithEmailAndPassword(email, pass);
            msg.textContent = '';
        } catch (err) {
            msg.textContent = '登入失敗：' + err.message;
        } finally {
            btn.disabled = false;
        }
    });

    // 側邊欄與頁面導覽
    document.getElementById('menuToggleBtn')?.addEventListener('click', toggleSidebar);
    document.getElementById('sidebarOverlay')?.addEventListener('click', toggleSidebar);
    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        auth.signOut().then(() => location.reload());
    });

    document.querySelectorAll('.menu-item[data-page]').forEach((item) => {
        item.addEventListener('click', () => showPage(item.dataset.page));
    });

    // 儀表板事件
    document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
        if (!state.apps.length) {
            showToast('目前沒有可匯出的資源資料', 'warning');
            return;
        }
        exportAppsToCsv(state.apps);
        showToast('已匯出 CSV 報告', 'success');
    });

    document.getElementById('expandCrossToggle')?.addEventListener('change', (e) => {
        state.expandCrossSubjectsInChart = e.target.checked;
        renderSubjectChart();
    });

    document.getElementById('leaderboardList')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="focus-item"]');
        if (btn) {
            focusOnItem(btn.dataset.id, btn.dataset.type);
        }
    });

    // 資源展示庫篩選與搜尋
    document.querySelectorAll('[data-app-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
            state.appFilters.category = btn.dataset.appCat;
            syncAppFilterUi();
            renderApps();
        });
    });

    document.getElementById('appsSearchInput')?.addEventListener('input', (e) => {
        state.appFilters.query = e.target.value;
        renderApps();
    });

    document.getElementById('appsSubjectFilter')?.addEventListener('change', (e) => {
        state.appFilters.subject = e.target.value;
        renderApps();
    });

    document.getElementById('appsTypeFilter')?.addEventListener('change', (e) => {
        state.appFilters.resourceType = e.target.value;
        renderApps();
    });

    document.getElementById('appsSortSelect')?.addEventListener('change', (e) => {
        state.appFilters.sort = e.target.value;
        renderApps();
    });

    // 資源卡片事件委派
    const appsContainer = document.getElementById('appsContainer');
    appsContainer?.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        const { action, id } = target.dataset;
        if (action === 'edit-app') editAppById(id);
        else if (action === 'rate-app') submitAppRating(id, renderDashboard);
        else if (action === 'comment-app') submitAppComment(id);
        else if (action === 'open-image') openAppImageById(id);
    });

    appsContainer?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input[data-comment-app]')) {
            e.preventDefault();
            submitAppComment(e.target.dataset.commentApp);
        }
    });

    // Prompt 篩選與搜尋
    document.getElementById('promptsSearchInput')?.addEventListener('input', (e) => {
        state.promptFilters.query = e.target.value;
        renderPrompts();
    });

    document.getElementById('promptsSortSelect')?.addEventListener('change', (e) => {
        state.promptFilters.sort = e.target.value;
        renderPrompts();
    });

    // Prompt 卡片事件委派
    const promptsContainer = document.getElementById('promptsContainer');
    promptsContainer?.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        const { action, id } = target.dataset;
        if (action === 'edit-prompt') editPromptById(id);
        else if (action === 'like-prompt') togglePromptLike(id);
        else if (action === 'copy-prompt') copyPromptById(id);
        else if (action === 'comment-prompt') submitPromptComment(id);
    });

    promptsContainer?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input[data-comment-prompt]')) {
            e.preventDefault();
            submitPromptComment(e.target.dataset.commentPrompt);
        }
    });

    // 圖片燈箱關閉
    document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'lightboxModal') closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeLightbox();
    });
}

// 初始化流程
initStaticFilters();
bindGlobalEvents();
initUploadModule({
    onDataChanged: loadData,
    onNavigate: showPage
});

auth.onAuthStateChanged(async (user) => {
    const loginModal = document.getElementById('loginModal');
    if (user) {
        // 合併 Firestore users（若存在）與預設名單
        const { remoteMap, remoteAdmins } = await fetchRemoteTeacherDirectory();
        Object.assign(state.teacherDirectory, remoteMap);
        remoteAdmins.forEach(email => state.adminEmails.add(email));

        const lowerEmail = (user.email || '').toLowerCase();
        const finalName = state.teacherDirectory[lowerEmail] || user.email.split('@')[0];

        state.currentUser = {
            name: finalName,
            email: user.email,
            uid: user.uid
        };

        if (loginModal) loginModal.style.display = 'none';
        updateUserDisplay();
        loadData();
    } else {
        state.currentUser = null;
        if (loginModal) loginModal.style.display = 'flex';
    }
});
