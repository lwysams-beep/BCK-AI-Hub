import { adminColors, subjectColors } from './config.js';
import { state } from './state.js';
import { escapeHtml, formatShortDate } from './utils.js';

let teachingChartRef = null;
let subjectChartRef = null;
let adminChartRef = null;

export function renderDashboard() {
    const { apps, prompts } = state;
    const teachingApps = apps.filter(a => a.category === 'teaching');
    const adminApps = apps.filter(a => a.category === 'admin');

    const totalAppsEl = document.getElementById('totalApps');
    const totalAdminEl = document.getElementById('totalAdmin');
    const totalPromptsEl = document.getElementById('totalPrompts');
    const activeTeachersEl = document.getElementById('activeTeachers');

    if (totalAppsEl) totalAppsEl.textContent = teachingApps.length;
    if (totalAdminEl) totalAdminEl.textContent = adminApps.length;
    if (totalPromptsEl) totalPromptsEl.textContent = prompts.length;

    const authors = new Set(
        [...apps.map(a => a.author), ...prompts.map(p => p.author)].filter(Boolean)
    );
    if (activeTeachersEl) activeTeachersEl.textContent = authors.size;

    renderTeaching5CChart(teachingApps);
    renderSubjectChart(teachingApps);
    renderAdminChart(adminApps);
    renderLeaderboard(apps, prompts);
}

function renderTeaching5CChart(teachingApps) {
    const canvas = document.getElementById('teachingChart');
    if (!canvas) return;

    const skillCounts = {
        Communication: 0,
        Contribution: 0,
        Creativity: 0,
        'Critical Thinking': 0,
        Collaboration: 0
    };

    teachingApps.forEach((a) => {
        let tagsList = [];
        if (Array.isArray(a.tags)) {
            tagsList = a.tags;
        } else if (typeof a.tags === 'string') {
            tagsList = a.tags.split(',').map(t => t.trim());
        }

        tagsList.forEach((t) => {
            if (!t) return;
            const tagLower = t.toLowerCase();
            if (tagLower.includes('creativity')) skillCounts.Creativity++;
            else if (tagLower.includes('critical')) skillCounts['Critical Thinking']++;
            else if (tagLower.includes('communication')) skillCounts.Communication++;
            else if (tagLower.includes('collaboration')) skillCounts.Collaboration++;
            else if (tagLower.includes('contribution')) skillCounts.Contribution++;
        });
    });

    if (teachingChartRef) teachingChartRef.destroy();
    teachingChartRef = new Chart(canvas.getContext('2d'), {
        type: 'radar',
        data: {
            labels: [
                '創意 Creativity',
                '明辨 Critical Thinking',
                '溝通 Communication',
                '協作 Collaboration',
                '貢獻 Contribution'
            ],
            datasets: [{
                label: '5C+ 素養分佈',
                data: [
                    skillCounts.Creativity,
                    skillCounts['Critical Thinking'],
                    skillCounts.Communication,
                    skillCounts.Collaboration,
                    skillCounts.Contribution
                ],
                backgroundColor: 'rgba(52, 152, 219, 0.2)',
                borderColor: '#3498db',
                pointBackgroundColor: '#3498db'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    suggestedMax: Math.max(5, ...Object.values(skillCounts)),
                    ticks: { stepSize: 1 }
                }
            }
        }
    });
}

export function renderSubjectChart(teachingApps = state.apps.filter(a => a.category === 'teaching')) {
    const canvas = document.getElementById('subjectChart');
    if (!canvas) return;

    const subjectCounts = {};
    teachingApps.forEach((a) => {
        if (
            state.expandCrossSubjectsInChart &&
            a.subject === '跨課程' &&
            Array.isArray(a.crossSubjects) &&
            a.crossSubjects.length > 0
        ) {
            a.crossSubjects.forEach((sub) => {
                const key = (sub || '').trim();
                if (key) subjectCounts[key] = (subjectCounts[key] || 0) + 1;
            });
        } else {
            const subj = a.subject || '未分類';
            subjectCounts[subj] = (subjectCounts[subj] || 0) + 1;
        }
    });

    const labels = Object.keys(subjectCounts);
    if (subjectChartRef) subjectChartRef.destroy();
    subjectChartRef = new Chart(canvas.getContext('2d'), {
        type: 'pie',
        data: {
            labels,
            datasets: [{
                data: Object.values(subjectCounts),
                backgroundColor: labels.map(l => subjectColors[l] || '#95a5a6')
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
}

function renderAdminChart(adminApps) {
    const canvas = document.getElementById('adminChart');
    if (!canvas) return;

    const adminCounts = {};
    adminApps.forEach((a) => {
        const type = a.adminType || '未分類';
        adminCounts[type] = (adminCounts[type] || 0) + 1;
    });

    const labels = Object.keys(adminCounts);
    if (adminChartRef) adminChartRef.destroy();
    adminChartRef = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: '行政工具分類',
                data: Object.values(adminCounts),
                backgroundColor: labels.map(t => adminColors[t] || '#34495e'),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1 } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

function renderLeaderboard(apps, prompts) {
    const lb = document.getElementById('leaderboardList');
    if (!lb) return;

    const authorStats = {};
    Object.values(state.teacherDirectory).forEach((name) => {
        authorStats[name] = {
            count: 0,
            sumRating: 0,
            ratedItems: 0,
            avgRating: 0,
            bestItem: null,
            bestItemType: 'app',
            maxScore: 0,
            lastUploadTime: 0
        };
    });

    const allItems = [
        ...apps.map(item => ({ item, type: 'app' })),
        ...prompts.map(item => ({ item, type: 'prompt' }))
    ];

    allItems.forEach(({ item, type }) => {
        const author = item.author;
        if (!author) return;

        if (!authorStats[author]) {
            authorStats[author] = {
                count: 0,
                sumRating: 0,
                ratedItems: 0,
                avgRating: 0,
                bestItem: null,
                bestItemType: type,
                maxScore: 0,
                lastUploadTime: 0
            };
        }

        const s = authorStats[author];
        s.count++;

        const itemTime = item.timestamp || 0;
        if (itemTime > s.lastUploadTime) {
            s.lastUploadTime = itemTime;
        }

        let itemAvg = 0;
        if (item.ratings) {
            const rVals = Object.values(item.ratings);
            if (rVals.length > 0) {
                const sum = rVals.reduce((acc, r) => acc + ((r.ease || 0) + (r.effect || 0)) / 2, 0);
                itemAvg = sum / rVals.length;
            }
        }
        if (itemAvg > 0) {
            s.sumRating += itemAvg;
            s.ratedItems++;
        }
        if (itemAvg > s.maxScore) {
            s.maxScore = itemAvg;
            s.bestItem = item;
            s.bestItemType = type;
        }
        if (!s.bestItem) {
            s.bestItem = item;
            s.bestItemType = type;
        }
    });

    let maxContributionCount = 0;
    Object.values(authorStats).forEach((s) => {
        if (s.ratedItems > 0) s.avgRating = s.sumRating / s.ratedItems;
        if (s.count > maxContributionCount) maxContributionCount = s.count;
    });
    if (maxContributionCount === 0) maxContributionCount = 1;

    const leaderboardData = Object.keys(authorStats)
        .map((name) => {
            const s = authorStats[name];
            const scoreQty = (s.count / maxContributionCount) * 50;
            const scoreQuality = s.avgRating > 0 ? (s.avgRating / 5) * 50 : 0;
            return {
                name,
                count: s.count,
                avg: s.avgRating.toFixed(1),
                bestItem: s.bestItem,
                bestItemType: s.bestItemType,
                finalScore: (scoreQty + scoreQuality).toFixed(1),
                lastUploadTime: s.lastUploadTime
            };
        })
        .filter(d => d.count > 0)
        .sort((a, b) => parseFloat(b.finalScore) - parseFloat(a.finalScore));

    if (leaderboardData.length === 0) {
        lb.innerHTML = `<div class="empty-state">暫未有貢獻記錄</div>`;
        return;
    }

    const html = leaderboardData.map((data, index) => {
        const rank = index + 1;
        let rankClass = 'rank-rest';
        let rowClass = '';
        let rankIcon = `#${rank}`;

        if (rank === 1) { rankClass = 'rank-1'; rowClass = 'top-3 r1'; rankIcon = '🥇'; }
        else if (rank === 2) { rankClass = 'rank-2'; rowClass = 'top-3 r2'; rankIcon = '🥈'; }
        else if (rank === 3) { rankClass = 'rank-3'; rowClass = 'top-3 r3'; rankIcon = '🥉'; }

        const rawTitle = data.bestItem && data.bestItem.title ? data.bestItem.title : '';
        const shortTitle = rawTitle.length > 12 ? rawTitle.slice(0, 12) + '…' : rawTitle;
        const bestBtn = (data.bestItem && data.bestItem.id && shortTitle)
            ? `<button type="button" class="lb-best-link" data-action="focus-item" data-id="${escapeHtml(data.bestItem.id)}" data-type="${escapeHtml(data.bestItemType)}">✨ ${escapeHtml(shortTitle)}</button>`
            : '';

        return `
            <div class="lb-card ${rowClass}">
                <div class="lb-rank ${rankClass}">${rankIcon}</div>
                <div class="lb-info">
                    <div class="lb-name">${escapeHtml(data.name)}</div>
                    <div class="lb-metrics">
                        <span>📦 貢獻: ${data.count}</span>
                        <span>⭐ 平均: ${data.avg}</span>
                        <span>🕒 最後: ${escapeHtml(formatShortDate(data.lastUploadTime))}</span>
                        ${bestBtn}
                    </div>
                </div>
                <div class="lb-score-box">
                    <div class="lb-score-val">${data.finalScore}</div>
                    <div class="lb-score-label">戰力指數</div>
                </div>
            </div>
        `;
    }).join('');

    lb.innerHTML = html;
}
