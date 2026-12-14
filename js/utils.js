export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function sanitizeUrl(url, allowDataImage = false) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (allowDataImage && trimmed.startsWith('data:image/')) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.href;
        }
    } catch (_) {
        // Invalid URL
    }
    return '';
}

export function formatDateTime(timestamp) {
    if (!timestamp) return '(舊資料)';
    try {
        return new Date(timestamp).toLocaleString('zh-HK', {
            timeZone: 'Asia/Hong_Kong',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
    } catch (_) {
        return '(舊資料)';
    }
}

export function formatShortDate(timestamp) {
    if (!timestamp) return '---';
    try {
        return new Date(timestamp).toLocaleDateString('zh-HK', {
            timeZone: 'Asia/Hong_Kong',
            month: '2-digit',
            day: '2-digit'
        });
    } catch (_) {
        return '---';
    }
}

export function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || icons.info}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, duration);
}

export function compressImageFile(file, maxWidth = 1200, maxHeight = 1200, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('讀取圖片失敗'));
        reader.onload = (evt) => {
            const img = new Image();
            img.onerror = () => reject(new Error('圖片格式不支援'));
            img.onload = () => {
                let { width, height } = img;
                if (width > height) {
                    if (width > maxWidth) {
                        height = Math.round(height * (maxWidth / width));
                        width = maxWidth;
                    }
                } else if (height > maxHeight) {
                    width = Math.round(width * (maxHeight / height));
                    height = maxHeight;
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            reject(new Error('圖片壓縮失敗'));
                            return;
                        }
                        resolve({ blob, dataUrl });
                    },
                    'image/jpeg',
                    quality
                );
            };
            img.src = evt.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function csvCell(value) {
    const str = value === null || value === undefined ? '' : String(value);
    return `"${str.replace(/"/g, '""')}"`;
}

export function exportAppsToCsv(apps) {
    const header = [
        'ID', 'Title', 'Category', 'Subject/Type', 'CrossSubjects',
        'ResourceType', 'Author', 'PainPoint', 'Remarks', 'AvgEase', 'AvgEffect', 'CreatedAt'
    ].join(',');

    const rows = apps.map((d) => {
        const sub = d.category === 'teaching' ? (d.subject || '') : (d.adminType || '');
        const cross = Array.isArray(d.crossSubjects) ? d.crossSubjects.join(' + ') : '';
        const rType = d.resourceType || 'url';
        const ratings = d.ratings ? Object.values(d.ratings) : [];
        const avgEase = ratings.length
            ? (ratings.reduce((s, r) => s + (r.ease || 0), 0) / ratings.length).toFixed(1)
            : '';
        const avgEffect = ratings.length
            ? (ratings.reduce((s, r) => s + (r.effect || 0), 0) / ratings.length).toFixed(1)
            : '';

        return [
            csvCell(d.id),
            csvCell(d.title),
            csvCell(d.category),
            csvCell(sub),
            csvCell(cross),
            csvCell(rType),
            csvCell(d.author),
            csvCell(d.painPoint),
            csvCell(d.remarks),
            csvCell(avgEase),
            csvCell(avgEffect),
            csvCell(formatDateTime(d.timestamp))
        ].join(',');
    });

    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BCK_AI_Hub_Apps_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

export function openLightbox(src, caption = '') {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    const cap = document.getElementById('lightboxCaption');
    if (!modal || !img) return;
    img.src = src;
    if (cap) cap.textContent = caption;
    modal.classList.add('active');
}

export function closeLightbox() {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    if (!modal) return;
    modal.classList.remove('active');
    if (img) img.src = '';
}
