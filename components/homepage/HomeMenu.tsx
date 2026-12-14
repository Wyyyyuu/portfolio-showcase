"use client";
import { SITE_NAME } from "@/content/site";

import { useLayoutEffect, useRef, useState, type RefObject, type TransitionEvent } from "react";
import TransitionLink from "@/components/site/TransitionLink";
import { ContactTrigger } from "@/components/site/ContactProvider";
import { NavigationBubble, NavigationContactDetails, NavigationPortrait, NavigationRows, orderedStickerItems, type StickerNavigationItem } from "./StickerNavigation";
import shared from "./HomepageFooter.module.css";
import styles from "./HomeMenu.module.css";
import { useLocale } from "@/components/site/LocaleProvider";
import LanguageSwitch from "@/components/site/LanguageSwitch";
import ContactLabel from "@/components/site/ContactLabel";

export type HomeMenuItem = StickerNavigationItem;
type HomeMenuProps = {
  open: boolean;
  portraitSrc?: string;
  menuRef: RefObject<HTMLElement | null>;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: (restoreFocus?: boolean) => void;
  onNavigate: (target: string) => void;
  onTransitionEnd: (event: TransitionEvent<HTMLElement>) => void;
  items?: readonly HomeMenuItem[];
  wordmarkHref?: string;
  variant?: "home" | "subpage";
  reducedMotion?: boolean;
  onRouteSelect?: (href: string) => void;
};

export default function HomeMenu({ open, portraitSrc = "/images/homepage/menu-surprised-sticker-v6.webp", menuRef, closeButtonRef, onClose, onNavigate, onTransitionEnd, items, wordmarkHref, variant = "home", reducedMotion = false, onRouteSelect }: HomeMenuProps) {
  const { t } = useLocale();
  const [artworkRequested, setArtworkRequested] = useState(open);
  const scrollLocked = useRef(open);
  useLayoutEffect(() => {
    if (open) {
      setArtworkRequested(true);
      scrollLocked.current = true;
      if (menuRef.current) menuRef.current.scrollTop = 0;
      return;
    }
    // Keep wheel/touch input locked until the closing mask has left the page.
    if (reducedMotion) { scrollLocked.current = false; return; }
    const timer = window.setTimeout(() => { scrollLocked.current = false; }, 900);
    return () => window.clearTimeout(timer);
  }, [menuRef, open, reducedMotion]);
  useLayoutEffect(() => {
    const blockWheel = (event: WheelEvent) => {
      if (document.documentElement.dataset.contactOpen) return;
      if (scrollLocked.current && !event.ctrlKey) event.preventDefault();
    };
    const blockTouch = (event: TouchEvent) => {
      if (document.documentElement.dataset.contactOpen) return;
      if (scrollLocked.current && event.touches.length === 1) event.preventDefault();
    };
    const blockScrollKey = (event: KeyboardEvent) => {
      if (document.documentElement.dataset.contactOpen) return;
      if (!scrollLocked.current || !["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) return;
      if (event.key === " " && event.target instanceof Element && event.target.closest("button, input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
    };
    window.addEventListener("wheel", blockWheel, { passive: false });
    window.addEventListener("touchmove", blockTouch, { passive: false });
    window.addEventListener("keydown", blockScrollKey);
    return () => {
      window.removeEventListener("wheel", blockWheel);
      window.removeEventListener("touchmove", blockTouch);
      window.removeEventListener("keydown", blockScrollKey);
    };
  }, []);
  const menuItems = orderedStickerItems(items);
  const closeContact = () => onClose(false);
  return <section className={styles.overlay} data-open={String(open)} data-variant={variant} data-reduced-motion={reducedMotion ? "true" : undefined} id="home-menu" ref={menuRef} role="dialog" aria-modal="true" aria-labelledby="home-menu-title" aria-hidden={!open} inert={!open} onTransitionEnd={onTransitionEnd}>
    <h2 className={shared.srOnly} id="home-menu-title">{variant === "home" ? t("首页导航", "Homepage navigation") : t("站点导航", "Site navigation")}</h2>
    <div className={styles.topline}>
      {wordmarkHref ? <TransitionLink className={styles.wordmark} href={wordmarkHref} onNavigateStart={onRouteSelect}>{SITE_NAME}</TransitionLink> : <a className={styles.wordmark} href="#top" onClick={event => { event.preventDefault(); onNavigate("top"); }}>{SITE_NAME}</a>}
      <LanguageSwitch />
      <button className={styles.close} type="button" ref={closeButtonRef} aria-label={t("关闭菜单", "Close menu")} onClick={() => onClose()}><span aria-hidden="true"><i /><i /></span></button>
      <ContactTrigger className={styles.contact} onOpen={closeContact}><ContactLabel /></ContactTrigger>
    </div>
    <div className={`${shared.footer} ${styles.surface}`}>
      {(open || artworkRequested) && <NavigationPortrait src={portraitSrc} alternateSrc={reducedMotion ? undefined : "/images/homepage/footer-frown-sticker-v1.webp"} label={t("肖像贴纸", "Portrait sticker")} eager />}
      <NavigationBubble eager showArtwork={open || artworkRequested}>{t("接下来，去哪？", "What next?")}</NavigationBubble>
      <NavigationRows items={menuItems} label={t("菜单页面导航", "Menu navigation")} menu showArtwork={open || artworkRequested} onRouteSelect={onRouteSelect} onAnchorSelect={onNavigate} onContactSelect={closeContact} />
      <NavigationContactDetails active={open} onRouteSelect={onRouteSelect} onContactSelect={closeContact} />
    </div>
  </section>;
}
