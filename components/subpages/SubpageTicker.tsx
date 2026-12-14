import TransitionLink from "@/components/site/TransitionLink";
import { useLocale } from "@/components/site/LocaleProvider";
import styles from "./SubpageTicker.module.css";

type LocalizedCopy = { zh: string; en: string };

type SubpageTickerProps = {
  href: string;
  label: LocalizedCopy;
  text: LocalizedCopy;
  ariaLabel: LocalizedCopy;
  reducedMotion: boolean;
  className?: string;
};

export default function SubpageTicker({ href, label, text, ariaLabel, reducedMotion, className }: SubpageTickerProps) {
  const { t } = useLocale();
  return (
    <TransitionLink
      className={`${styles.ticker} ${reducedMotion ? styles.reduced : ""} ${className ?? ""}`}
      href={href}
      aria-label={t(ariaLabel.zh, ariaLabel.en)}
    >
      <span className={styles.photo} aria-hidden="true">
        <img src="/images/homepage/city-placeholder.png" alt="" width="1280" height="853" />
      </span>
      <span className={styles.label}>{t(label.zh, label.en)}</span>
      <span className={styles.marquee} aria-hidden="true">
        <span className={styles.track}>
          <span>{t(text.zh, text.en)}</span>
          <span>{t(text.zh, text.en)}</span>
        </span>
      </span>
    </TransitionLink>
  );
}
