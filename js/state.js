import { defaultTeacherDirectory, SUPER_ADMIN_EMAILS } from './config.js';

export const state = {
    currentUser: null,
    teacherDirectory: { ...defaultTeacherDirectory },
    adminEmails: new Set(SUPER_ADMIN_EMAILS.map(e => e.toLowerCase())),
    apps: [],
    prompts: [],
    isLoading: false,
    expandCrossSubjectsInChart: false,
    appFilters: {
        category: 'all',
        subject: 'all',
        resourceType: 'all',
        query: '',
        sort: 'newest'
    },
    promptFilters: {
        query: '',
        sort: 'newest'
    }
};

export function isSuperAdmin(user = state.currentUser) {
    if (!user || !user.email) return false;
    return state.adminEmails.has(user.email.toLowerCase());
}

export function canEditItem(item, user = state.currentUser) {
    if (!user || !item) return false;
    if (isSuperAdmin(user)) return true;
    if (item.authorEmail && item.authorEmail.toLowerCase() === user.email.toLowerCase()) {
        return true;
    }
    // 向下相容早期沒有 authorEmail 的舊資料
    if (!item.authorEmail && item.author && item.author === user.name) {
        return true;
    }
    return false;
}

export function getAppById(id) {
    return state.apps.find(a => a.id === id) || null;
}

export function getPromptById(id) {
    return state.prompts.find(p => p.id === id) || null;
}

export function setLoading(loading) {
    state.isLoading = loading;
    const banner = document.getElementById('loadingBanner');
    if (banner) {
        banner.classList.toggle('active', loading);
    }
}
