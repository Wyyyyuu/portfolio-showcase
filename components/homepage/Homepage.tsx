"use client";
import { LATEST_STICKER, SITE_NAME } from "@/content/site";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref, type TransitionEvent } from "react";
import { preload } from "react-dom";
import SceneCanvas, { type SceneCanvasHandle, type SceneStatus } from "@/components/hero/SceneCanvas";
import HomeMenu from "@/components/homepage/HomeMenu";
import HeroInterestCarousel from "@/components/homepage/HeroInterestCarousel";
import PortraitStickerFilter from "@/components/homepage/PortraitStickerFilter";
import { SITE_NAV_ITEMS } from "@/content/navigation";
import { StatementSection } from "./StatementSection";
import HeroLatestSticker from "./HeroLatestSticker";
import { MediaSection } from "./MediaCollage";
import { AboutSection, LatestSection, QuoteSection } from "./LowerHomepage";
import WoodProjectBoard from "./WoodProjectBoard";
import HomepageFooter from "./HomepageFooter";
import PaperSectionTransition from "@/components/homepage/PaperSectionTransition";
import { advanceHeroIntroElapsed, heroIntroPlaybackProgress, heroPortraitLayout, sampleHeroIntro, sampleHeroPortraitPlacement, shouldPlayHeroIntro } from "@/motion/hero-intro";
import { HERO_INTEREST_KEYS, HERO_TEXTURE_PACK, type InterestKey } from "@/motion/hero-assets";
import { sampleJourneyProgress } from "@/motion/progress";
import { LOADER_SHOW_GRACE_MS, mayStartIntro, sampleLoadingPercent, shouldShowLoader } from "@/motion/loading-progress";
import { shouldUseReducedMotion } from "@/motion/reduced-motion";
import { sampleHeroNameScroll } from "@/motion/hero-name-scroll";
import { useOnceTextReveal } from "@/components/homepage/useOnceTextReveal";
import { useLocale } from "@/components/site/LocaleProvider";
import LanguageSwitch from "@/components/site/LanguageSwitch";
import ContactLabel from "@/components/site/ContactLabel";
import { ContactTrigger } from "@/components/site/ContactProvider";
import TransitionLink from "@/components/site/TransitionLink";

type LoaderPhase = "checking" | "loading" | "intro" | "complete";

const HERO_LETTER_STAGGER_MS = 50;
// Keep the entrance stagger aligned with rendered characters, including non-BMP names.
function getNameLetters(name: string) {
  let staggerIndex = 0;
  return Array.from(name, letter => ({
    letter,
    delay: letter === " " ? 0 : staggerIndex++ * HERO_LETTER_STAGGER_MS,
  }));
}

const nameLetters = getNameLetters(SITE_NAME);

const interestLabels: Record<InterestKey, string> = {
  music: "音乐",
  photography: "摄影",
  portfolio: "作品集",
  coding: "Vibe Coding",
};
const interests: Array<{ key: InterestKey; label: string }> = HERO_INTEREST_KEYS.map((key) => ({ key, label: interestLabels[key] }));

function ContactGlyphs({ elementRef }: { elementRef: Ref<HTMLDivElement> }) {
  const { t } = useLocale();
  return (
    <div className="home-contact-icons" ref={elementRef} role="group" aria-label={t("联系方式", "Contact details")}>
      <ContactTrigger aria-label={t("邮箱", "Email")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></svg>
      </ContactTrigger>
      <ContactTrigger aria-label={t("电话", "Phone")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 3.8h3l1.4 4-2 1.7a15 15 0 0 0 4.9 4.9l1.7-2 4 1.4v3c0 1.1-.9 2-2 2A15.5 15.5 0 0 1 5.2 5.8c0-1.1.9-2 2-2Z" /></svg>
      </ContactTrigger>
      <ContactTrigger wechat aria-label={t("微信", "WeChat")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.2 4.2c-4.4 0-7.8 2.7-7.8 6.1 0 1.8 1 3.4 2.7 4.5l-.8 2.5 3.1-1.5c.9.3 1.8.5 2.8.5 4.3 0 7.6-2.5 7.6-5.8s-3.4-6.3-7.6-6.3Z" /><path d="M7.8 9.4h.1m7.1 0h.1m-2.4 5.4c.5 2 2.7 3.4 5.2 3.4.5 0 1-.1 1.5-.2l1.8.9-.5-1.5c1-.7 1.6-1.7 1.6-2.8 0-1.4-1.1-2.6-2.6-3.1" /></svg>
      </ContactTrigger>
      <ContactTrigger aria-label="GitHub" title="GitHub">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 20c-5 .8-5-2.6-7-3m14 5v-3.5c0-1-.3-1.8-.9-2.3 3-.3 6.2-1.4 6.2-6.5a5.1 5.1 0 0 0-1.4-3.5 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.4 12.4 0 0 0-6.6 0C6.6 2.4 5.5 2.7 5.5 2.7a4.7 4.7 0 0 0-.1 3.5A5.1 5.1 0 0 0 4 9.7c0 5.1 3.2 6.2 6.2 6.5-.5.5-.8 1.1-.9 1.8V22" transform="translate(1 -1) scale(.92)" /></svg>
      </ContactTrigger>
    </div>
  );
}

function MenuGlyph({ open = false }: { open?: boolean }) {
  return (
    <span className={`menu-glyph${open ? " menu-glyph-open" : ""}`} aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

export default function Homepage() {
  preload(LATEST_STICKER, { as: "image", fetchPriority: "low" });
  preload(HERO_TEXTURE_PACK, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "high" });

  const { t } = useLocale();
  const mainRef = useRef<HTMLElement>(null);
  const heroPanelRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuFocusTimerRef = useRef<number | null>(null);
  const contactIconsRef = useRef<HTMLDivElement>(null);
  const sceneCanvasRef = useRef<SceneCanvasHandle>(null);
  const portraitRef = useRef<HTMLImageElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const introFrameRef = useRef(0);
  const introDoneRef = useRef(false);
  const heroExtrasStartedRef = useRef(false);
  const [heroExtrasRevealed, setHeroExtrasRevealed] = useState(false);
  const loaderStartedAtRef = useRef(0);
  const finishIntroRef = useRef<() => void>(() => {});
  const loaderPhaseRef = useRef<LoaderPhase>("checking");
  const [loaderPhase, setLoaderPhase] = useState<LoaderPhase>("checking");
  const [loaderValue, setLoaderValue] = useState(0);
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>("loading");
  const sceneStatusRef = useRef<SceneStatus>("loading");
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const [selectedInterest, setSelectedInterest] = useState<InterestKey | null>(null);
  const [carouselInterest, setCarouselInterest] = useState<InterestKey | null>(null);
  const activeInterest = selectedInterest ?? carouselInterest;
  const [hoveredInterest, setHoveredInterest] = useState<InterestKey | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useOnceTextReveal(mainRef, reducedMotion);
  loaderPhaseRef.current = loaderPhase;
  sceneStatusRef.current = sceneStatus;
  const sceneFailed = sceneStatus === "asset-error" || sceneStatus === "render-error";

  const completeIntro = useCallback((skipTitleAnimation = true) => {
    if (introDoneRef.current) return;
    introDoneRef.current = true;
    cancelAnimationFrame(introFrameRef.current);
    introFrameRef.current = 0;
    const image = portraitRef.current;
    const title = heroTitleRef.current;
    const header = headerRef.current;
    const hero = heroPanelRef.current;
    const layout = heroPortraitLayout(document.documentElement.clientWidth || window.innerWidth, window.innerHeight);
    if (image) {
      image.style.height = `${layout.finalHeight}px`;
      image.style.width = "auto";
      image.style.top = `${layout.finalTop}px`;
      image.style.opacity = "1";
      image.style.transform = "translateX(-50%)";
    }
    if (title) {
      title.dataset.revealActive = "true";
      if (skipTitleAnimation) delete title.dataset.letterEntrance;
    }
    if (header) {
      header.dataset.revealActive = "true";
      if (skipTitleAnimation) delete header.dataset.controlEntrance;
    }
    if (skipTitleAnimation && contactIconsRef.current) delete contactIconsRef.current.dataset.controlEntrance;
    hero?.setAttribute("data-intro-progress", "1.0000");
    hero?.setAttribute("data-intro-phase", "complete");
    sceneCanvasRef.current?.setHeroIntro(1);
    heroExtrasStartedRef.current = true;
    setHeroExtrasRevealed(true);
    setLoaderPhase("complete");
  }, []);
  finishIntroRef.current = completeIntro;

  const applyProgress = useCallback((value: number) => {
    const width = Math.max(document.documentElement.clientWidth || window.innerWidth, 1);
    const progress = sampleJourneyProgress(value, width <= 700 ? "mobile" : "desktop");
    const height = Math.max(window.innerHeight, 1);
    const layout = heroPortraitLayout(width, height);
    const portrait = portraitRef.current;
    if (introDoneRef.current && portrait) {
      portrait.style.height = `${layout.finalHeight}px`;
      portrait.style.width = "auto";
      portrait.style.top = `${layout.finalTop}px`;
      portrait.style.transform = "translateX(-50%)";
    }
    if (heroPanelRef.current) {
      heroPanelRef.current.dataset.heroProgress = progress.hero.toFixed(4);
      heroPanelRef.current.dataset.paperProgress = progress.paperOne.toFixed(4);
      heroPanelRef.current.dataset.introPhase = introDoneRef.current ? "complete" : heroPanelRef.current.dataset.introPhase ?? "waiting";
    }
    sceneCanvasRef.current?.setProgress(progress);
  }, []);

  const syncScrollProgress = useCallback(() => {
    const height = Math.max(window.innerHeight, 1);
    applyProgress(window.scrollY / height);
  }, [applyProgress]);

  const closeMenu = useCallback((restoreFocus = true) => {
    setMenuOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuButtonRef.current?.focus({ preventScroll: true }));
  }, []);

  const navigateMenuRoute = useCallback((href: string) => {
    const destination = new URL(href, window.location.href);
    const current = new URL(window.location.href);
    const isCurrentRoute = destination.pathname === current.pathname && destination.search === current.search;
    setMenuOpen(false);
    if (isCurrentRoute) requestAnimationFrame(() => menuButtonRef.current?.focus({ preventScroll: true }));
  }, []);

  const focusMenuClose = useCallback(() => {
    if (menuFocusTimerRef.current !== null) {
      window.clearTimeout(menuFocusTimerRef.current);
      menuFocusTimerRef.current = null;
    }
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const onMenuTransitionEnd = useCallback((event: TransitionEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== "clip-path") return;
    if (menuOpen) focusMenuClose();
  }, [focusMenuClose, menuOpen]);

  const setResourceProgress = useCallback((value: number) => {
    setLoaderValue(sampleLoadingPercent(value * 100, 100));
  }, []);

  const retryScene = useCallback(() => {
    setSceneStatus("loading");
    setLoaderValue(0);
    if (!introDoneRef.current) setLoaderPhase("loading");
    setSceneAttempt((attempt) => attempt + 1);
  }, []);

  const selectHeroInterest = useCallback((key: InterestKey) => {
    setSelectedInterest((current) => current === key ? null : key);
  }, []);

  const changeCarouselInterest = useCallback((key: InterestKey | null) => {
    if (key) setSelectedInterest(null);
    setCarouselInterest(key);
  }, []);

  useLayoutEffect(() => {
    loaderStartedAtRef.current = performance.now();
    const image = portraitRef.current;
    const title = heroTitleRef.current;
    const header = headerRef.current;
    if (!image || !title || !header) return;
    const layout = heroPortraitLayout(document.documentElement.clientWidth || window.innerWidth, window.innerHeight);
    image.style.height = `${layout.finalHeight}px`;
    image.style.width = "auto";
    image.style.top = `${layout.introTop}px`;
    image.style.opacity = "0";
    image.style.transform = `translateX(-50%) scale(${layout.introScale})`;
    title.dataset.revealActive = "false";
    delete title.dataset.letterEntrance;
    header.dataset.revealActive = "false";
    delete header.dataset.controlEntrance;
    sceneCanvasRef.current?.setHeroIntro(0);
  }, []);

  useLayoutEffect(() => {
    if (loaderPhaseRef.current === "intro" || loaderPhaseRef.current === "complete") return;
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!shouldPlayHeroIntro({
      hash: window.location.hash,
      scrollY: window.scrollY,
      navigationType: navigation?.type,
      reducedMotion: reducedMotion || shouldUseReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches, window.location.search),
    })) {
      finishIntroRef.current();
      return;
    }
    if (sceneFailed) {
      setLoaderPhase("loading");
      return;
    }
    const elapsed = performance.now() - loaderStartedAtRef.current;
    if (!mayStartIntro(sceneStatus === "ready", elapsed)) {
      const graceRemaining = Math.max(0, LOADER_SHOW_GRACE_MS - elapsed);
      const graceTimer = window.setTimeout(() => {
        if (shouldShowLoader(true, performance.now() - loaderStartedAtRef.current)) {
          setLoaderPhase("loading");
        }
      }, Math.ceil(graceRemaining));
      return () => window.clearTimeout(graceTimer);
    }
    setLoaderPhase("intro");
  }, [reducedMotion, sceneFailed, sceneStatus]);

  useLayoutEffect(() => {
    if (loaderPhase !== "intro" || introDoneRef.current) return;
    const image = portraitRef.current;
    const title = heroTitleRef.current;
    const header = headerRef.current;
    const hero = heroPanelRef.current;
    if (!image || !title || !header || !hero) {
      finishIntroRef.current();
      return;
    }
    if (reducedMotion) {
      finishIntroRef.current();
      return;
    }

    let elapsedMs = 0;
    let previousFrame: number | undefined;
    let progress = 0;
    let layout = heroPortraitLayout(document.documentElement.clientWidth || window.innerWidth, window.innerHeight);
    const renderFrame = (value: number) => {
      const sample = sampleHeroIntro(value);
      const { top, scale } = sampleHeroPortraitPlacement(layout, sample.portrait);
      image.style.top = `${top}px`;
      image.style.transform = `translateX(-50%) scale(${scale})`;
      sceneCanvasRef.current?.setHeroIntro(value);
      if (sample.headTear === 1 && sample.title > 0 && !heroExtrasStartedRef.current) {
        heroExtrasStartedRef.current = true;
        title.dataset.letterEntrance = "true";
        title.dataset.revealActive = "true";
        header.dataset.controlEntrance = "true";
        header.dataset.revealActive = "true";
        if (contactIconsRef.current) contactIconsRef.current.dataset.controlEntrance = "true";
        setHeroExtrasRevealed(true);
      }
      hero.dataset.introProgress = sample.progress.toFixed(4);
      hero.dataset.introPhase = sample.phase;
    };
    const tick = (now: number) => {
      if (sceneStatusRef.current !== "ready") {
        previousFrame = undefined;
        introFrameRef.current = requestAnimationFrame(tick);
        return;
      }
      if (previousFrame !== undefined) elapsedMs = advanceHeroIntroElapsed(elapsedMs, now - previousFrame);
      previousFrame = now;
      progress = heroIntroPlaybackProgress(elapsedMs);
      renderFrame(progress);
      if (progress === 1) {
        completeIntro(false);
        return;
      }
      introFrameRef.current = requestAnimationFrame(tick);
    };
    introFrameRef.current = requestAnimationFrame(tick);
    const onResize = () => {
      if (introDoneRef.current) {
        syncScrollProgress();
        return;
      }
      layout = heroPortraitLayout(document.documentElement.clientWidth || window.innerWidth, window.innerHeight);
      image.style.height = `${layout.finalHeight}px`;
      renderFrame(progress);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      cancelAnimationFrame(introFrameRef.current);
      introFrameRef.current = 0;
      window.removeEventListener("resize", onResize);
    };
  }, [completeIntro, loaderPhase, reducedMotion, syncScrollProgress]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(shouldUseReducedMotion(media.matches, window.location.search));
    };
    update();
    media.addEventListener("change", update);
    window.addEventListener("popstate", update);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("popstate", update);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const title = heroTitleRef.current;
    const letters = Array.from(title?.querySelectorAll<HTMLElement>("[data-hero-letter]") ?? []);
    const compactName = headerRef.current?.querySelector<HTMLElement>(".compact-header-name");
    let titleTop = title?.offsetTop ?? 0;
    let titleHeight = title?.offsetHeight ?? 1;
    const update = () => {
      frame = 0;
      const nameMotion = sampleHeroNameScroll(window.scrollY, titleTop, titleHeight, letters.length);
      letters.forEach((letter, index) => {
        const erased = reducedMotion ? Number(nameMotion.compact) : nameMotion.letters[index];
        letter.style.setProperty("--letter-erase", `${-35 + erased * 170}%`);
      });
      if (compactName) {
        const reveal = reducedMotion ? Number(nameMotion.compactReveal > 0) : nameMotion.compactReveal;
        compactName.style.setProperty("--compact-rise", `${(1 - reveal) * 120}%`);
        compactName.dataset.nameVisible = String(reveal > 0);
        compactName.setAttribute("aria-hidden", String(reveal <= 0));
        compactName.tabIndex = reveal > 0 ? 0 : -1;
      }
      setCompactHeader((previous) => {
        const next = nameMotion.compact;
        return previous === next ? previous : next;
      });

    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onResize = () => {
      titleTop = title?.offsetTop ?? 0;
      titleHeight = title?.offsetHeight ?? 1;
      scheduleUpdate();
    };
    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", onResize);
    };
  }, [reducedMotion]);

  useEffect(() => {
    const contacts = contactIconsRef.current;
    if (!contacts) return;
    const syncVisibility = () => {
      contacts.dataset.visible = String(heroExtrasRevealed && window.scrollY <= 2);
    };
    syncVisibility();
    window.addEventListener("scroll", syncVisibility, { passive: true });
    return () => window.removeEventListener("scroll", syncVisibility);
  }, [heroExtrasRevealed]);

  useEffect(() => {
    const locked = menuOpen || loaderPhase === "checking" || loaderPhase === "loading";
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    if (locked) root.style.overflow = "hidden";
    else root.style.overflow = previousOverflow;
    return () => { root.style.overflow = previousOverflow; };
  }, [loaderPhase, menuOpen]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const getFocusable = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>(
      "a[href]:not([aria-disabled='true']), button:not([disabled]), [tabindex]:not([tabindex='-1'])",
    ) ?? []);
    if (reducedMotion) focusMenuClose();
    else menuFocusTimerRef.current = window.setTimeout(focusMenuClose, 940);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
      } else if (event.key === "Tab") {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);
        if (activeIndex < 0) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && activeIndex === 0) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && activeIndex === focusable.length - 1) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      if (menuFocusTimerRef.current !== null) {
        window.clearTimeout(menuFocusTimerRef.current);
        menuFocusTimerRef.current = null;
      }
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeMenu, focusMenuClose, menuOpen, reducedMotion]);

  useEffect(() => {
    if (introDoneRef.current) return;
    const finishOnIntent = () => {
      if (loaderPhaseRef.current === "intro") finishIntroRef.current();
    };
    const finishOnKeyIntent = (event: KeyboardEvent) => {
      if (["ArrowDown", "PageDown", "Home", "End", " "].includes(event.key)) finishOnIntent();
    };
    const onScroll = () => {
      if (window.scrollY > 2) finishOnIntent();
      syncScrollProgress();
    };
    window.addEventListener("wheel", finishOnIntent, { passive: true });
    window.addEventListener("touchstart", finishOnIntent, { passive: true });
    window.addEventListener("keydown", finishOnKeyIntent);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncScrollProgress, { passive: true });
    syncScrollProgress();
    return () => {
      window.removeEventListener("wheel", finishOnIntent);
      window.removeEventListener("touchstart", finishOnIntent);
      window.removeEventListener("keydown", finishOnKeyIntent);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", syncScrollProgress);
    };
  }, [syncScrollProgress]);

  const showLoader = loaderPhase === "checking" || loaderPhase === "loading" || sceneFailed;
  const heroExtrasVisible = heroExtrasRevealed || loaderPhase === "complete";

  return (
    <div
      className="experience-shell"
      data-loader-phase={loaderPhase}
      data-scene-state={sceneStatus}
      data-reduced-motion={reducedMotion}
    >

        <PortraitStickerFilter />
        <div className="experience-content" inert={menuOpen || showLoader}>
          <main className="site-main" ref={mainRef}>
          <section
            className="scene-panel hero-panel"
            id="top"
            ref={heroPanelRef}
            tabIndex={-1}
            aria-labelledby="hero-title"
            data-intro-progress="0.0000"
            data-intro-phase="waiting"
          >
            <SceneCanvas
              ref={sceneCanvasRef}
              selectedInterest={activeInterest}
              hoveredInterest={hoveredInterest}
              reducedMotion={reducedMotion}
              onHeroInterestHover={setHoveredInterest}
              onHeroInterestSelect={selectHeroInterest}
              onResourceProgress={setResourceProgress}
              onStatusChange={setSceneStatus}
              attempt={sceneAttempt}
            />
            <h1
              className="hero-title"
              id="hero-title"
              aria-label={SITE_NAME}
              ref={heroTitleRef}
              onAnimationEnd={(event) => {
                if (event.target instanceof HTMLElement && event.target.matches(".hero-title-letter:last-child")) {
                  delete event.currentTarget.dataset.letterEntrance;
                }
              }}
            >
              <span className="hero-title-text" aria-hidden="true">
                {nameLetters.map(({ letter, delay }, index) => letter === " "
                  ? <span key={index}> </span>
                  : <span
                    className="hero-title-letter"
                    data-hero-letter
                    key={index}
                    style={{ animationDelay: `${delay}ms` }}
                  >{letter}</span>)}
              </span>
            </h1>
            <img
              className="hero-portrait-anchor"
              ref={portraitRef}
              data-scene-portrait
              width={1230}
              height={1278}
              alt=""
              aria-hidden="true"
            />
            <div className="hero-hotspot-layer" role="group" aria-label={t("兴趣物件", "Interest objects")}>
              {interests.map((interest) => (
                <button
                  className={`hero-hotspot${hoveredInterest === interest.key ? " is-hovered" : ""}${activeInterest === interest.key ? " is-selected" : ""}`}
                  key={interest.key}
                  data-interest-hotspot={interest.key}
                  type="button"
                  aria-label={t(`选择${interest.label}`, `Select ${t(interest.label)}`)}
                  aria-pressed={activeInterest === interest.key}
                  hidden
                  onFocus={() => setHoveredInterest(interest.key)}
                  onBlur={() => setHoveredInterest(null)}
                  onPointerEnter={event => {
                    if (event.pointerType === "mouse" && heroPanelRef.current?.dataset.heroRenderer === "canvas2d") setHoveredInterest(interest.key);
                  }}
                  onPointerLeave={event => {
                    if (event.pointerType === "mouse" && heroPanelRef.current?.dataset.heroRenderer === "canvas2d") setHoveredInterest(null);
                  }}
                  onClick={() => selectHeroInterest(interest.key)}
                  onKeyDown={(event) => {
                    if (event.key !== "Escape") return;
                    event.stopPropagation();
                    setSelectedInterest(null);
                    setHoveredInterest(null);
                    event.currentTarget.blur();
                  }}
                >
                  <span className="hero-hotspot-label">{t(interest.label)}</span>
                </button>
              ))}
            </div>
            <HeroInterestCarousel current={activeInterest} labels={interestLabels}
              visible={loaderPhase === "complete" && sceneStatus === "ready"}
              enabled={!menuOpen} reducedMotion={reducedMotion} onChange={changeCarouselInterest} />
            <div className="hero-after-intro" data-visible={heroExtrasVisible} aria-hidden={!heroExtrasVisible} inert={!heroExtrasVisible}>
              <HeroLatestSticker artwork={LATEST_STICKER} prepare={sceneStatus === "ready" || heroExtrasVisible} visible={heroExtrasVisible} reducedMotion={reducedMotion} />
            </div>
            <header className="site-header" data-compact={String(compactHeader)} ref={headerRef} inert={loaderPhase !== "complete"}>
              <TransitionLink className="compact-header-name" href="#top"><span>{SITE_NAME}</span></TransitionLink>
              <div className="site-header-actions">
                <LanguageSwitch />
                <button
                  className="menu-button"
                  ref={menuButtonRef}
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={menuOpen}
                  aria-controls="home-menu"
                  aria-label={menuOpen ? t("关闭菜单", "Close menu") : t("打开菜单", "Open menu")}
                  onClick={() => { finishIntroRef.current(); setMenuOpen(true); }}
                >
                  <MenuGlyph open={menuOpen} />
                </button>
                <ContactTrigger className="contact-link"><ContactLabel /></ContactTrigger>
              </div>
            </header>
            <ContactGlyphs elementRef={contactIconsRef} />
          </section>
          <StatementSection />
          <MediaSection reducedMotion={reducedMotion} loadImages={loaderPhase === "complete"} />
          <PaperSectionTransition id="media-to-about" direction="left" fromColor="#1d2440" toColor="#1c1c1c" reducedMotion={reducedMotion} />
          <AboutSection reducedMotion={reducedMotion} loadImages={loaderPhase === "complete"} />
          <LatestSection reducedMotion={reducedMotion} />
          <PaperSectionTransition id="latest-to-quote" direction="right" fromColor="#1c1c1c" toColor="#1d2440" reducedMotion={reducedMotion} />
          <QuoteSection reducedMotion={reducedMotion} />
          <WoodProjectBoard reducedMotion={reducedMotion} />
          <HomepageFooter reducedMotion={reducedMotion} />
          </main>
        </div>


      {showLoader && (
        <div className="loading-screen" data-state={loaderPhase}>
          {sceneFailed ? (
            <div className="loading-retry">
              <p role="status">{t("入场动画加载失败，请重试。", "The intro couldn’t load. Please try again.")}</p>
              <button type="button" onClick={retryScene}>{t("重试", "Try again")}</button>
            </div>
          ) : (
            <div
              className="loading-number"
              role="progressbar"
              aria-label={t("加载进度", "Loading progress")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loaderValue}
            >
              {loaderValue}
            </div>
          )}
        </div>
      )}

      <HomeMenu
        open={menuOpen}
        menuRef={menuRef}
        closeButtonRef={closeButtonRef}
        onClose={closeMenu}
        onNavigate={() => {}}
        onTransitionEnd={onMenuTransitionEnd}
        items={SITE_NAV_ITEMS}
        wordmarkHref="/#top"
        reducedMotion={reducedMotion}
        onRouteSelect={navigateMenuRoute}
      />
    </div>
  );
}
