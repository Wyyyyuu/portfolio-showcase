"use client";

import styles from "./StatementSection.module.css";
import { useLocale } from "@/components/site/LocaleProvider";

export function StatementSection() {
  const { locale } = useLocale();
  return (
    <section className={styles.statement} aria-labelledby="statement-title" data-statement-section>
      <h2 className={styles.statementCopy} id="statement-title" lang={locale === "zh" ? "zh-CN" : "en"}>
        <span className={styles.statementLines} data-copy-reveal-group="statement">
          <span className={styles.statementLine} data-statement-line>
            <span className={styles.statementLineText}>
              {locale === "zh" ? (
                <>生活在AI时代，</>
              ) : (
                <>
                  Think in <span className={styles.pinkText}>products</span>.
                </>
              )}
            </span>
          </span>
          <span className={styles.statementLine} data-statement-line>
            <span className={styles.statementLineText}>
              {locale === "zh" ? (
                <>
                  保持<span className={styles.pinkText}>好奇</span>，
                </>
              ) : (
                <>
                  Build with <span className={styles.pinkText}>technology</span>.
                </>
              )}
            </span>
          </span>
          <span className={styles.statementLine} data-statement-line>
            <span className={styles.statementLineText}>
              {locale === "zh" ? (
                <>用灵感与行动，</>
              ) : (
                <>
                  Create with <span className={styles.pinkText}>taste</span>.
                </>
              )}
            </span>
          </span>
          <span className={styles.statementLine} data-statement-line>
            <span className={styles.statementLineText}>
              {locale === "zh" ? (
                <>
                  让世界<span className={styles.pinkText}>改变</span>一点。
                </>
              ) : (
                <>Accelerate with AI.</>
              )}
            </span>
          </span>
        </span>
      </h2>
    </section>
  );
}
