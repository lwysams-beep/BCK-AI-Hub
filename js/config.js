export const APP_VERSION = 'V4.1 Cloudinary';

export const cloudinaryConfig = {
    cloudName: "hjhjdlhk",
    uploadPreset: "bck_ai_hub_unsigned",
    folder: "bck-ai-hub"
};

export const firebaseConfig = {
    apiKey: "AIzaSyBPRN5_vnvMOPAR0fTVaZoqM57ffIGZOQU",
    authDomain: "bck-ai-hub.firebaseapp.com",
    projectId: "bck-ai-hub",
    storageBucket: "bck-ai-hub.firebasestorage.app",
    messagingSenderId: "1010987556331",
    appId: "1:1010987556331:web:07dac81847056ae7520dae"
};

export const SUPER_ADMIN_EMAILS = [
    "lwysams@bcklas.edu.hk"
];

// 預設教師名單（作為備援；若 Firestore 有 `users` collection 會在登入後自動合併覆寫）
export const defaultTeacherDirectory = {
    "cpy2sams@bcklas.edu.hk": "容", "twksams@bcklas.edu.hk": "慧", "alison@bcklas.edu.hk": "靖",
    "cpysams@bcklas.edu.hk": "珮", "wpwsams@bcklas.edu.hk": "榮", "fwcsams@bcklas.edu.hk": "菁",
    "lsysams@bcklas.edu.hk": "呂", "ytysams@bcklas.edu.hk": "紫", "chc2sams@bcklas.edu.hk": "晴",
    "csfsams@bcklas.edu.hk": "芳", "cwksams@bcklas.edu.hk": "淇", "cwfsams@bcklas.edu.hk": "芬",
    "cwk2sams@bcklas.edu.hk": "健", "lkpsams@bcklas.edu.hk": "屏", "hwysams@bcklas.edu.hk": "賢",
    "lsl2sams@bcklas.edu.hk": "廖", "kplsams@bcklas.edu.hk": "鄺", "wmlsams@bcklas.edu.hk": "麗",
    "lyy2sams@bcklas.edu.hk": "婉", "whhsams@bcklas.edu.hk": "謙", "qxzsams@bcklas.edu.hk": "秦",
    "ccwsams@bcklas.edu.hk": "瑋", "csy2sams@bcklas.edu.hk": "書", "whwsams@bcklas.edu.hk": "馨",
    "wcnsams@bcklas.edu.hk": "娜", "chssams@bcklas.edu.hk": "詩", "wdwsams@bcklas.edu.hk": "多",
    "skysams@bcklas.edu.hk": "兒", "ywysams@bcklas.edu.hk": "俞", "scysams@bcklas.edu.hk": "蘇",
    "swysams@bcklas.edu.hk": "沈", "ltcsams@bcklas.edu.hk": "芷", "cym2sams@bcklas.edu.hk": "綺",
    "cymsams@bcklas.edu.hk": "文", "csysams@bcklas.edu.hk": "淑", "ynysams@bcklas.edu.hk": "楊",
    "lhksams@bcklas.edu.hk": "學", "pysams@bcklas.edu.hk": "彭", "shysams@bcklas.edu.hk": "盈",
    "lwy1sams@bcklas.edu.hk": "欣", "lysams@bcklas.edu.hk": "燕", "lpusams@bcklas.edu.hk": "妤",
    "lslsams@bcklas.edu.hk": "鈴", "ckc3sams@bcklas.edu.hk": "蔡", "nkysams@bcklas.edu.hk": "嘉",
    "dspsams@bcklas.edu.hk": "丁", "mcfsams@bcklas.edu.hk": "馬", "whmsams@bcklas.edu.hk": "浩",
    "ckysams@bcklas.edu.hk": "徐", "clysams@bcklas.edu.hk": "懿", "lcosams@bcklas.edu.hk": "安",
    "lwysams@bcklas.edu.hk": "穎", "slssams@bcklas.edu.hk": "珊"
};

export const subjectList = [
    "中文", "英文", "數學", "常識/科學", "人文", "視藝", "音樂",
    "體育", "圖書", "普通話", "佛學", "科技", "價值觀教育"
];

export const adminColors = {
    "校務運作": "#3498db",
    "文書處理": "#9b59b6",
    "數據分析": "#2ecc71",
    "資訊通訊": "#e67e22",
    "活動策劃": "#e74c3c",
    "資源管理": "#f1c40f",
    "未分類": "#95a5a6"
};

export const subjectColors = {
    "中文": "#e74c3c",
    "英文": "#3498db",
    "數學": "#f39c12",
    "常識/科學": "#27ae60",
    "人文": "#8e44ad",
    "視藝": "#e91e63",
    "音樂": "#1abc9c",
    "體育": "#34495e",
    "圖書": "#d35400",
    "普通話": "#c0392b",
    "佛學": "#f1c40f",
    "科技": "#16a085",
    "價值觀教育": "#e91e63",
    "跨課程": "#7f8c8d"
};

export const tag5C = [
    { val: "Creativity", label: "創意 (Creativity)" },
    { val: "Critical Thinking", label: "明辨 (Critical Thinking)" },
    { val: "Communication", label: "溝通 (Communication)" },
    { val: "Collaboration", label: "協作 (Collaboration)" },
    { val: "Contribution", label: "貢獻 (Contribution)" }
];

export const tagMap = Object.fromEntries(tag5C.map(t => [t.val, t.label]));
export const tag5CValues = tag5C.map(t => t.val);

export const tagKeywords = [
    "AI 生成", "評估工具", "課堂管理", "備課輔助", "差異化教學",
    "學生自學", "專題研習", "遊戲化學習", "行政效率", "其他"
];

export const resourceTypeConfig = {
    url: { icon: '🌐', label: '網頁', color: '#3498db' },
    image: { icon: '🖼️', label: '圖片', color: '#9b59b6' },
    video: { icon: '🎬', label: '影片', color: '#e74c3c' },
    audio: { icon: '🔊', label: '聲音', color: '#f1c40f' },
    presentation: { icon: '📊', label: '簡報', color: '#e67e22' },
    worksheet: { icon: '📄', label: '文件', color: '#2ecc71' },
    lessonplan: { icon: '📝', label: '教案', color: '#1abc9c' }
};
