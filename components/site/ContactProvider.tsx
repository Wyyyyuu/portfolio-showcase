"use client";
import { SITE_NAME } from "@/content/site";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useLocale } from "./LocaleProvider";
import LanguageSwitch from "./LanguageSwitch";
import { CONTACT_DETAILS as details } from "@/content/contact";
import styles from "./ContactModal.module.css";

type ContactOptions = { wechat?: boolean };
const ContactContext = createContext<((options?: ContactOptions) => void) | null>(null);

export function ContactTrigger({ children, onOpen, wechat = false, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  onOpen?: () => void; wechat?: boolean;
}) {
  const openContact = useContext(ContactContext);
  if (!openContact) throw new Error("ContactTrigger requires ContactProvider");
  return <button {...props} type="button" data-contact-trigger aria-haspopup="dialog" onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    // Close an open navigation menu in the same update, before the dialog takes focus.
    onOpen?.();
    openContact({ wechat });
  }}>{children}</button>;
}

function ActionIcon({ kind }: { kind: "copy" | "close" | "check" | "qr" }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === "copy" && <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" /></>}
    {kind === "close" && <path d="m6 6 12 12M6 18 18 6" />}
    {kind === "check" && <path d="m5 12 4 4L19 6" />}
    {kind === "qr" && <><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5" /><path d="M7 7h3v3H7zM14 7h3v3h-3zM7 14h3v3H7zM14 14h3v3h-3z" /></>}
  </svg>;
}

export default function ContactProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const scrollPosition = useRef(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealAnimation = useRef<Animation | null>(null);
  const closing = useRef(false);
  const titleId = useId();
  const qrId = useId();

  const openContact = useCallback((options?: ContactOptions) => {
    const active = document.activeElement;
    returnFocus.current = active instanceof HTMLElement ? active : null;
    if (returnFocus.current?.closest("#home-menu")) {
      returnFocus.current = document.querySelector<HTMLButtonElement>('[aria-controls="home-menu"]');
    }
    scrollPosition.current = window.scrollY;
    setCopied("");
    setCopyFailed(false);
    setQrOpen(options?.wechat ?? false);
    setOpen(true);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    document.documentElement.dataset.contactOpen = "true";
    dialog.showModal();
    dialog.scrollTop = 0;
    closing.current = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    dialog.dataset.motion = reducedMotion ? "open" : "opening";
    if (!reducedMotion) {
      // Reveal the whole panel, including its background, like the navigation menu.
      // Start before paint so showModal() never exposes an already-open frame.
      const animation = dialog.animate([
        { clipPath: "inset(0 0 100% 0)" },
        { clipPath: "inset(0 0 0% 0)" },
      ], { duration: 800, easing: "cubic-bezier(.645,0,0,1)", fill: "both" });
      revealAnimation.current = animation;
      void animation.finished.then(() => {
        if (revealAnimation.current !== animation) return;
        dialog.dataset.motion = "open";
        revealAnimation.current = null;
        animation.cancel();
      }).catch(() => { /* Closing early reverses the active reveal. */ });
    }
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      revealAnimation.current?.cancel();
      revealAnimation.current = null;
      closing.current = false;
      dialog.close();
      delete dialog.dataset.motion;
      delete document.documentElement.dataset.contactOpen;
      returnFocus.current?.focus({ preventScroll: true });
      window.scrollTo({ top: scrollPosition.current, behavior: "instant" });
    };
  }, [open]);

  const closeContact = () => {
    const dialog = dialogRef.current;
    if (!dialog || closing.current) return;
    closing.current = true;
    // Reverse from the current edge when Escape is pressed during the entrance.
    const from = getComputedStyle(dialog).clipPath;
    revealAnimation.current?.cancel();
    revealAnimation.current = null;
    dialog.dataset.motion = "closing";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpen(false);
      return;
    }
    const animation = dialog.animate([
      { clipPath: from === "none" ? "inset(0 0 0% 0)" : from },
      { clipPath: "inset(0 0 100% 0)" },
    ], { duration: 520, easing: "cubic-bezier(.55,0,.2,1)", fill: "both" });
    revealAnimation.current = animation;
    void animation.finished.then(() => {
      if (revealAnimation.current === animation) setOpen(false);
    }).catch(() => { /* Provider cleanup cancels an unfinished exit. */ });
  };

  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setCopyFailed(false);
    } catch {
      setCopied("");
      setCopyFailed(true);
    }
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => { setCopied(""); setCopyFailed(false); }, 2400);
  };

  const cards = [
    { key: "email", label: t("邮箱", "Email"), value: details.email },
    { key: "wechat", label: t("微信", "WeChat"), value: details.wechat },
    { key: "github", label: "GitHub", value: details.github },
    { key: "phone", label: t("电话", "Phone"), value: null },
  ];

  return <ContactContext.Provider value={openContact}>
    {children}
    <dialog className={styles.dialog} ref={dialogRef} aria-labelledby={titleId} data-contact-dialog onCancel={event => { event.preventDefault(); closeContact(); }} onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      {open && <div className={styles.surface} data-qr-open={qrOpen}>
        <header className={styles.header}>
          <span className={styles.wordmark}>{SITE_NAME}</span>
          <div className={styles.controls}>
            <LanguageSwitch />
            <button className={styles.close} ref={closeRef} type="button" aria-label={t("关闭联系弹窗", "Close contact dialog")} onClick={closeContact}><ActionIcon kind="close" /></button>
          </div>
        </header>
        <main className={styles.content}>
          <h2 className={styles.title} id={titleId}>{t("联系我", "Contact Me")}</h2>
          {qrOpen && <figure className={styles.qr} id={qrId}>
            <button type="button" className={styles.qrClose} aria-label={t("收起微信二维码", "Hide WeChat QR code")} onClick={() => {
              setQrOpen(false);
              dialogRef.current?.querySelector<HTMLButtonElement>('[data-wechat-toggle]')?.focus({ preventScroll: true });
            }}><ActionIcon kind="close" /></button>
            <img src={details.wechatQr} width={560} height={560} alt={t("二维码位置示意", "QR code placeholder")} />
          </figure>}
          <div className={styles.cards}>
            {cards.map(card => {
              const body = <><span className={styles.label}>{card.label}</span><span className={styles.value}>{card.value ?? t("未设置", "Unavailable")}</span></>;
              return <article className={styles.card} data-kind={card.key} key={card.key}>
                <span className={styles.art} aria-hidden="true" />
                <div className={styles.paper}>
                  {card.key === "wechat" ? <button type="button" className={styles.mainAction} data-wechat-toggle aria-expanded={qrOpen} aria-controls={qrOpen ? qrId : undefined} onClick={() => setQrOpen(value => !value)}>{body}<span className={styles.qrHint}><ActionIcon kind="qr" /></span></button> :
                    <div className={styles.mainAction}>{body}</div>}
                  {card.value && card.key !== "github" && <button type="button" className={styles.copy} data-copy={card.key} aria-label={t(`复制${card.label}`, `Copy ${card.label.toLowerCase()}`)} title={t("复制", "Copy")} onClick={() => card.value && void copy(card.key, card.value)}><ActionIcon kind={copied === card.key ? "check" : "copy"} /></button>}
                </div>
              </article>;
            })}
          </div>
        </main>
        <p className={styles.status} role="status" aria-live="polite">{copyFailed ? t("暂时无法复制，请长按或选中文字复制。", "Unable to copy. Please select the text to copy it.") : copied ? t("已复制", "Copied") : ""}</p>
      </div>}
    </dialog>
  </ContactContext.Provider>;
}
