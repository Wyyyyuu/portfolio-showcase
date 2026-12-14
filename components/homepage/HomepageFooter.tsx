"use client";

import { useRef } from "react";
import { NavigationBubble, NavigationContactDetails, NavigationPortrait, NavigationRows, orderedStickerItems } from "./StickerNavigation";
import { useFooterStickerMotion } from "./useFooterStickerMotion";
import styles from "./HomepageFooter.module.css";
import { useLocale } from "@/components/site/LocaleProvider";

const links = orderedStickerItems();

export default function HomepageFooter({ reducedMotion }: { reducedMotion: boolean }) {
  const { t } = useLocale();
  const rootRef = useRef<HTMLElement>(null);
  useFooterStickerMotion(rootRef, reducedMotion);
  return <footer ref={rootRef} id="contact" className={styles.footer} data-footer-sticker data-reduced-motion={reducedMotion}>
    <h2 className={styles.srOnly}>{t("页面导航与联系方式", "Navigation and contact details")}</h2>
    <NavigationPortrait src="/images/homepage/footer-frown-sticker-v1.webp" label={t("皱眉肖像贴纸", "Frowning portrait sticker")} />
    <NavigationBubble>{t("再逛逛？", "Leaving so soon?")}</NavigationBubble>
    <NavigationRows items={links} label={t("页尾页面导航", "Footer navigation")} />
    <NavigationContactDetails />
  </footer>;
}
