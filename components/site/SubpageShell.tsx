"use client";
import { SITE_NAME } from "@/content/site";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import HomeMenu from "@/components/homepage/HomeMenu";
import TransitionLink from "@/components/site/TransitionLink";
import { SITE_NAV_ITEMS } from "@/content/navigation";
import { ContactTrigger } from "./ContactProvider";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import styles from "./SubpageShell.module.css";
import { useLocale } from "./LocaleProvider";
import LanguageSwitch from "./LanguageSwitch";
import ContactLabel from "./ContactLabel";

const MENU_ID = "home-menu";
const FOCUSABLE_SELECTOR = "a[href]:not([aria-disabled='true']), button:not([disabled]), [tabindex]:not([tabindex='-1'])";

type SubpageShellProps = {
  children: ReactNode;
  footer?: ReactNode;
};

export default function SubpageShell({ children, footer }: SubpageShellProps) {
  const { t } = useLocale();
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [routePhase, setRoutePhase] = useState<"entered" | "arriving" | "leaving">("entered");
  const menuRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const previousPathRef = useRef(pathname);
  const routeRecoveryTimerRef = useRef<number | null>(null);

  const closeMenu = useCallback((restoreFocus = true) => {
    setMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => menuButtonRef.current?.focus({ preventScroll: true }));
    }
  }, []);

  const handleRouteSelect = useCallback((href: string) => {
    const destination = new URL(href, window.location.href);
    const current = new URL(window.location.href);
    const isCurrentRoute = destination.pathname === current.pathname && destination.search === current.search;
    closeMenu(isCurrentRoute);
    if (routeRecoveryTimerRef.current !== null) {
      window.clearTimeout(routeRecoveryTimerRef.current);
      routeRecoveryTimerRef.current = null;
    }
    if (isCurrentRoute) {
      setRoutePhase("entered");
      return;
    }

    setRoutePhase(reducedMotion ? "entered" : "leaving");
    if (!reducedMotion) {
      routeRecoveryTimerRef.current = window.setTimeout(() => {
        routeRecoveryTimerRef.current = null;
        setRoutePhase("entered");
      }, 420);
    }
  }, [closeMenu, reducedMotion]);

  useEffect(() => () => {
    if (routeRecoveryTimerRef.current !== null) window.clearTimeout(routeRecoveryTimerRef.current);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
    });

    const getFocusable = () => Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
    ).filter((element) => (
      !element.hasAttribute("hidden") &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.tabIndex >= 0 &&
      element.getClientRects().length > 0
    ));

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      if (!first || !last) {
        event.preventDefault();
        closeButtonRef.current?.focus({ preventScroll: true });
      } else if (!menuRef.current?.contains(activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      root.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeMenu, menuOpen]);

  useLayoutEffect(() => {
    if (previousPathRef.current === pathname) return;
    previousPathRef.current = pathname;
    if (routeRecoveryTimerRef.current !== null) {
      window.clearTimeout(routeRecoveryTimerRef.current);
      routeRecoveryTimerRef.current = null;
    }
    closeMenu(false);

    const main = document.getElementById("subpage-main-content");
    if (reducedMotion) {
      setRoutePhase("entered");
      window.requestAnimationFrame(() => main?.focus({ preventScroll: true }));
      return;
    }

    setRoutePhase("arriving");
    const enterFrame = window.requestAnimationFrame(() => {
      setRoutePhase("entered");
      window.requestAnimationFrame(() => main?.focus({ preventScroll: true }));
    });
    return () => window.cancelAnimationFrame(enterFrame);
  }, [closeMenu, pathname, reducedMotion]);

  const onMenuTransitionEnd = useCallback(() => undefined, []);

  return (
    <div className={styles.shell} data-current-path={pathname ?? "/"} data-reduced-motion={reducedMotion ? "true" : undefined}>
      <header className={styles.header} inert={menuOpen}>
        <TransitionLink className={styles.wordmark} href="/" onNavigateStart={handleRouteSelect}>
          {SITE_NAME}
        </TransitionLink>
        <div className={styles.headerActions}>
          <LanguageSwitch />
          <button
            className={styles.menuButton}
            ref={menuButtonRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            aria-label={menuOpen ? t("关闭菜单", "Close menu") : t("打开菜单", "Open menu")}
            onClick={() => menuOpen ? closeMenu() : setMenuOpen(true)}
          >
            <span className={styles.menuGlyph} aria-hidden="true"><i /><i /></span>
          </button>
          <ContactTrigger className={styles.contactLink}><ContactLabel /></ContactTrigger>
        </div>
      </header>

      <main
        className={styles.main}
        data-route-phase={routePhase}
        id="subpage-main-content"
        inert={menuOpen}
        tabIndex={-1}
      >
        {children}
      </main>

      {footer ? <div className={styles.footerSlot} inert={menuOpen}>{footer}</div> : null}

      <HomeMenu
        open={menuOpen}
        menuRef={menuRef}
        closeButtonRef={closeButtonRef}
        onClose={closeMenu}
        onNavigate={() => {}}
        onTransitionEnd={onMenuTransitionEnd}
        items={SITE_NAV_ITEMS}
        wordmarkHref="/"
        variant="subpage"
        reducedMotion={reducedMotion}
        onRouteSelect={handleRouteSelect}
      />
    </div>
  );
}
