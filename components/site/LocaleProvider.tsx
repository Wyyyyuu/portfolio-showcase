"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

export type Locale = "en" | "zh";
const STORAGE_KEY = "portfolio-showcase-language";
const commonEnglish: Record<string, string> = {
  "影像与声音": "Watch & Listen", "关于此人": "About", "最近动态": "Latest",
  "示例流程": "Sample Process",
  "作品与实验": "Projects", "联系我": "Contact Me", "联系": "Contact",
  "隐私说明": "Privacy", "首页": "Home", "兴趣": "Interests", "关于": "About",
  "音乐": "Music", "摄影": "Photography", "作品集": "Portfolio",
  "最近": "Latest", "邮箱": "Email", "邮件": "Email", "电话": "Phone", "微信": "WeChat",
};
export function translate(locale: Locale, chinese: string, english?: string) {
  return locale === "zh" ? chinese : english ?? commonEnglish[chinese] ?? chinese;
}
type LocaleContextValue = { locale: Locale; setLocale: (locale: Locale) => void; t: (chinese: string, english?: string) => string };
const LocaleContext = createContext<LocaleContextValue>({ locale: "en", setLocale: () => {}, t: (zh, en) => translate("en", zh, en) });

export function LocaleProvider({ children }: { children: ReactNode }) {
  // The server and first client render agree; browser preference is optional.
  const [locale, updateLocale] = useState<Locale>("en");
  useLayoutEffect(() => {
    try { if (localStorage.getItem(STORAGE_KEY) === "zh") updateLocale("zh"); } catch { /* Storage may be disabled. */ }
  }, []);
  const setLocale = useCallback((next: Locale) => {
    updateLocale(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Switching still works without storage. */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    document.documentElement.dataset.locale = locale;
    // Existing scroll effects cache text geometry; refresh it after copy changes.
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    return () => cancelAnimationFrame(frame);
  }, [locale]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) updateLocale(event.newValue === "zh" ? "zh" : "en");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const value = useMemo(() => ({ locale, setLocale, t: (zh: string, en?: string) => translate(locale, zh, en) }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

export function LocaleText({ zh, en }: { zh: string; en: string }) {
  const { t } = useLocale();
  return t(zh, en);
}
