"use client";
import { SITE_NAME } from "@/content/site";

import { useState } from "react";
import { ContactTrigger } from "@/components/site/ContactProvider";
import TransitionLink from "@/components/site/TransitionLink";
import { SITE_NAV_ITEMS } from "@/content/navigation";
import styles from "./HomepageFooter.module.css";
import { useLocale } from "@/components/site/LocaleProvider";

export type StickerNavigationItem = { id: string; label: string; href?: string; target?: string; rel?: string };
const order = ["experience", "shows", "latest", "watch-listen", "media", "projects", "about", "contact"];
export function orderedStickerItems(items: readonly StickerNavigationItem[] = SITE_NAV_ITEMS) {
  const result = [...items];
  if (!result.some(item => item.id === "contact")) result.push({ id: "contact", label: "联系我" });
  return result.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

const previews: Record<string, { src: string; width: number; height: number; kind: string }> = {
  experience: { src: "/images/interests/microphone-render-v1-web-v1.webp", width: 1024, height: 1536, kind: "mic" },
  "watch-listen": { src: "/images/homepage/media-player-web-v1.webp", width: 1374, height: 1145, kind: "media" },
  about: { src: "/images/homepage/about-brain-soft-v2.webp", width: 1367, height: 1150, kind: "brain" },
  shows: { src: "/images/interests/microphone-render-v1-web-v1.webp", width: 1024, height: 1536, kind: "mic" },
  projects: { src: "/images/interests/portfolio-console-v4-web-v1.webp", width: 1073, height: 1466, kind: "portfolio" },
  contact: { src: "/images/homepage/decorations/ghost-portfolio-v1.webp", width: 1254, height: 1254, kind: "contact" },
};
previews.media = previews["watch-listen"];
previews.latest = previews.shows;

export function NavigationPortrait({ src, label, eager = false, alternateSrc }: { src: string; label: string; eager?: boolean; alternateSrc?: string }) {
  const [loadedExpression, setLoadedExpression] = useState<string | null>(null);
  const photos = <>
    <img className={styles.peelContent} src={src} width={1198} height={1313} alt="" data-portrait-expression="primary" loading={eager ? "eager" : "lazy"} decoding="async" />
    {alternateSrc && <picture>
      <source media="(min-width: 992px) and (prefers-reduced-motion: no-preference)" srcSet={alternateSrc} />
      <img className={styles.peelContent} src={src} width={1198} height={1313} alt="" data-portrait-expression="alternate" decoding="async" onLoad={event => {
        if (event.currentTarget.currentSrc === new URL(alternateSrc, window.location.href).href) setLoadedExpression(alternateSrc);
      }} />
    </picture>}
  </>;
  return <div className={styles.portraitWrap} data-navigation-portrait data-expressions-ready={Boolean(alternateSrc && loadedExpression === alternateSrc)}>
    <figure className={styles.portrait} role="img" aria-label={label}>
      <div className={styles.peelContainer} aria-hidden="true">
        <div className={styles.unpeeled}>{photos}</div>
        <div className={styles.peeled}>{photos}</div>
      </div>
    </figure>
  </div>;
}

export function NavigationBubble({ children, eager = false, showArtwork = true }: { children: string; eager?: boolean; showArtwork?: boolean }) {
  return <div className={styles.bubble} data-navigation-bubble aria-hidden="true">
    {showArtwork && <img src="/images/ui/footer-speech-paper.svg" width="289" height="148" alt="" loading={eager ? "eager" : "lazy"} decoding="async" />}
    <span>{children}</span>
  </div>;
}

export function NavigationRows({ items, label, menu = false, showArtwork = true, onRouteSelect, onAnchorSelect, onContactSelect }: {
  items: readonly StickerNavigationItem[]; label: string; menu?: boolean;
  showArtwork?: boolean;
  onRouteSelect?: (href: string) => void; onAnchorSelect?: (id: string) => void; onContactSelect?: () => void;
}) {
  const { t } = useLocale();
  return <nav className={styles.navigation} aria-label={label}>
    {items.map((item, index) => {
      const preview = previews[item.id];
      const content = <>
        <span className={styles.itemBackground} aria-hidden="true">
          {preview && showArtwork && <img className={`${styles.preview} ${styles[preview.kind]}`} src={preview.src} width={preview.width} height={preview.height} alt="" loading="lazy" decoding="async" />}
        </span>
        <span className={styles.itemInner}>
          <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
          <span className={styles.linkLabel}>{t(item.label)}</span>
          <span className={styles.arrow}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span>
        </span>
      </>;
      const attributes = { className: styles.link, "data-footer-link": menu ? undefined : item.id, "data-menu-row": menu ? true : undefined, "data-navigation-row": item.id };
      if (item.id === "contact") return <ContactTrigger {...attributes} key={item.id} onOpen={onContactSelect}>{content}</ContactTrigger>;
      if (item.href) return <TransitionLink {...attributes} key={item.id} href={item.href} target={item.target} rel={item.rel} onNavigateStart={onRouteSelect}>{content}</TransitionLink>;
      return <a {...attributes} key={item.id} href={`#${item.id}`} onClick={event => { if (onAnchorSelect) { event.preventDefault(); onAnchorSelect(item.id); } }}>{content}</a>;
    })}
  </nav>;
}

function ContactIcon({ kind }: { kind: "email" | "phone" | "wechat" | "github" }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {kind === "email" && <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>}
    {kind === "phone" && <path d="M6.1 3.5h3l1.5 4-2 1.7a15 15 0 0 0 6.2 6.2l1.7-2 4 1.5v3c0 1.2-1 2.1-2.2 2.1A16.8 16.8 0 0 1 4 5.7c0-1.2.9-2.2 2.1-2.2Z" />}
    {kind === "wechat" && <><path d="M10 4C5.6 4 2 6.7 2 10c0 1.8 1 3.4 2.7 4.5L4 17l3-1.4c.9.3 1.9.4 3 .4 4.4 0 8-2.7 8-6s-3.6-6-8-6Z" /><path d="M8 8h.1M12.5 8h.1M18 10.1c2.4.7 4 2.3 4 4.3 0 1.3-.7 2.4-1.9 3.2l.5 1.9-2.3-1a8.1 8.1 0 0 1-2.1.3c-2.6 0-4.9-1.3-5.5-3.1" /></>}
    {kind === "github" && <path d="M8.5 20c-5 .8-5-2.6-7-3m14 5v-3.5c0-1-.3-1.8-.9-2.3 3-.3 6.2-1.4 6.2-6.5a5.1 5.1 0 0 0-1.4-3.5 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.4 12.4 0 0 0-6.6 0C6.6 2.4 5.5 2.7 5.5 2.7a4.7 4.7 0 0 0-.1 3.5A5.1 5.1 0 0 0 4 9.7c0 5.1 3.2 6.2 6.2 6.5-.5.5-.8 1.1-.9 1.8V22" transform="translate(1 -1) scale(.92)" />}
  </svg>;
}

export function NavigationContactDetails({ onRouteSelect, onContactSelect }: { active?: boolean; onRouteSelect?: (href: string) => void; onContactSelect?: () => void }) {
  const { t } = useLocale();
  return <div className={styles.bottom}>
    <div className={styles.finePrint}><span>© 2026 {SITE_NAME}</span><TransitionLink href="/legal/privacy-policy" onNavigateStart={onRouteSelect}>{t("隐私说明")}</TransitionLink><ContactTrigger onOpen={onContactSelect}>{t("联系", "Contact")}</ContactTrigger></div>
    <div className={styles.contactArea}>
      <div className={styles.contacts} role="group" aria-label={t("联系方式", "Contact details")}>
        {([{kind:"email",label:"邮箱"},{kind:"phone",label:"电话"},{kind:"wechat",label:"微信"}] as const).map(item => <ContactTrigger key={item.kind} onOpen={onContactSelect} wechat={item.kind === "wechat"} aria-label={t(item.label)} title={t(item.label)}><ContactIcon kind={item.kind} /></ContactTrigger>)}
        <ContactTrigger onOpen={onContactSelect} aria-label="GitHub" title="GitHub"><ContactIcon kind="github" /></ContactTrigger>
      </div>
    </div>
  </div>;
}
