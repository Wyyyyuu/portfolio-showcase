"use client";

import { useLocale } from "./LocaleProvider";
import styles from "./LanguageSwitch.module.css";

export default function LanguageSwitch() {
  const { locale, setLocale, t } = useLocale();
  return <button type="button" className={styles.button} data-language-switch data-locale={locale}
    aria-label={t("切换为英文", "Switch to Chinese")} title={t("切换为英文", "Switch to Chinese")}
    onClick={() => setLocale(locale === "en" ? "zh" : "en")}>
    <span lang={locale === "en" ? "zh-CN" : "en"}>{locale === "en" ? "中" : "EN"}</span>
  </button>;
}
