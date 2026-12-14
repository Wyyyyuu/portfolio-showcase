"use client";

import { PROFILE_BIO_PARAGRAPHS } from "@/content/profile";
import { useLocale } from "./LocaleProvider";
import styles from "./BiographyCopy.module.css";

export default function BiographyCopy() {
  const { locale } = useLocale();
  const [identity, practice, ambition] = PROFILE_BIO_PARAGRAPHS[locale];

  return <div className={styles.copy} data-profile-copy lang={locale === "zh" ? "zh-CN" : "en"}>
    <p className={styles.lead}>{identity}</p>
    <p>{practice}</p>
    <p>{ambition}</p>
  </div>;
}
