// ---------------------------------------------------------------------------
// 地道英语口语屋 (Natural English Speaking House)
// 面向中国 6–12 岁小学生的英语学习工具。
// 基于 VeteranXYZ/LuciaDictionary (Apache-2.0) 改造，保留原项目归属信息。
// ---------------------------------------------------------------------------
export const siteOrigin = "https://english-house.workbuddy.cn";
export const siteName = "地道英语口语屋";
export const siteAlternateNames = [
  "地道英语口语屋",
  "Natural English Speaking House",
  "英语口语屋",
  "小学生英语学习",
];

export const homeTitle = "地道英语口语屋｜小学生英语学习好伙伴";
export const homeDescription =
  "面向中国小学生的英语学习工具：单词、音标、中文释义、发音、自然拼读和日常口语，让学英语变得简单又有趣。";
export const brandSubtitle = "小学生英语学习好伙伴";
export const appShortName = "英语口语屋";
export const appDescription = "单词、拼读、口语、听力，一起快乐学英语！";
export const siteOwner = "地道英语口语屋";
export const sitePublisher = "地道英语口语屋";
export const contactEmail = "hello@english-house.workbuddy.cn";
// 原项目归属（Apache-2.0 要求保留来源信息）
export const sourceRepositoryUrl =
  "https://github.com/VeteranXYZ/LuciaDictionary";
export const copyrightYear = new Date().getUTCFullYear();

export const logoPath = "/assets/logo.png";
export const displayLogoPath = "/assets/logo-64.webp";
export const displayLogoSrcSet =
  "/assets/logo-64.webp 64w, /assets/logo-128.webp 128w";
export const luciaMascotPath = "/assets/lucia-160.webp";
export const luciaMascotSrcSet =
  "/assets/lucia-160.webp 160w, /assets/lucia-320.webp 320w";
export const emptyMascotPath = "/assets/monkey-80.webp";
export const emptyMascotSrcSet =
  "/assets/monkey-80.webp 80w, /assets/monkey-160.webp 160w";
export const faviconPngPath = "/favicon.png";
export const manifestPath = "/manifest.webmanifest";
export const serviceWorkerPath = "/sw.js";
export const siteLogo = `${siteOrigin}${logoPath}`;

// theme_color tints the browser/PWA chrome sitting directly above the page, so
// it has to be the colour at the very top of the viewport: the paper surface.
export const themeColor = "#FBFAF6";
export const backgroundColor = "#FBFAF6";

export const infoPages = [
  {
    id: "about",
    path: "/about/",
    label: "关于",
    labelEn: "About",
    settingsIcon: "L",
  },
  {
    id: "guide",
    path: "/guide/",
    label: "使用指南",
    labelEn: "Guide",
    settingsIcon: "?",
  },
  {
    id: "sources",
    path: "/sources/",
    label: "数据来源",
    labelEn: "Sources",
    settingsIcon: "⌁",
  },
  {
    id: "privacy",
    path: "/privacy/",
    label: "隐私与数据",
    labelEn: "Privacy",
    settingsIcon: "✓",
  },
];

export const publicPagePaths = ["/", ...infoPages.map((page) => page.path)];
export const infoPageById = Object.fromEntries(
  infoPages.map((page) => [page.id, page]),
);

export const corePrecacheUrls = [
  "/",
  manifestPath,
  "/assets/dict.json",
  "/assets/lexicon/core-lexicon.json",
  "/assets/lexicon/phrase-lexicon.json",
  "/assets/phonetics.json",
  "/assets/phrasebook.json",
  "/assets/primary-100.json",
  "/assets/phonics-curriculum.json",
  "/assets/conversation-curriculum.json",
  logoPath,
  displayLogoPath,
  "/assets/logo-128.webp",
  luciaMascotPath,
  "/assets/lucia-320.webp",
  emptyMascotPath,
  "/assets/monkey-160.webp",
  faviconPngPath,
];

// Cached after activation instead of during install, so the first visit is not
// held up by half a megabyte of long-tail vocabulary it probably will not need.
export const deferredPrecacheUrls = [
  "/assets/lexicon/core-lexicon-extended.json",
  "/assets/audio-manifest.json",
];

export const extendedLexiconPath = "/assets/lexicon/core-lexicon-extended.json";
