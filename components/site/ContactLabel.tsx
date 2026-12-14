"use client";

import { useLocale } from "./LocaleProvider";
import styles from "./ContactLabel.module.css";

export default function ContactLabel() {
  const { t } = useLocale();
  return <span className={styles.label}>
    <span className={styles.sizer} aria-hidden="true">Contact Me</span>
    <span className={styles.text}>{t("联系我", "Contact Me")}</span>
  </span>;
}
