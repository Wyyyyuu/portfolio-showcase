"use client";
import { SITE_NAME } from "@/content/site";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { MEDIA_COUNT, PAST_SPECIALS, PRESS_PLAY_ITEMS, WATCH_NOW_ITEMS } from "@/content/media";
import { useLocale } from "@/components/site/LocaleProvider";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import SubpageTicker from "./SubpageTicker";
import styles from "./MediaPage.module.css";

function safeExternalProps(href: string) {
  return href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {};
}

export default function MediaPage() {
  const { t } = useLocale();
  const pageRef = useRef<HTMLElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const countRef = useRef<HTMLDivElement | null>(null);
  const [count, setCount] = useState(0);
  const [countVisible, setCountVisible] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    const revealTargets = Array.from(page.querySelectorAll<HTMLElement>("[data-media-reveal]"));
    if (reducedMotion || !("IntersectionObserver" in window)) {
      revealTargets.forEach((element) => { element.dataset.mediaVisible = "true"; });
      return;
    }

    const revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.mediaVisible = "true";
        revealObserver.unobserve(entry.target);
      }
    }, { threshold: 0.12 });

    revealTargets.forEach((element) => revealObserver.observe(element));
    return () => revealObserver.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const target = countRef.current;
    if (!target) return;
    if (reducedMotion || !("IntersectionObserver" in window)) {
      setCount(MEDIA_COUNT);
      setCountVisible(true);
      return;
    }

    let frame = 0;
    let startedAt = 0;
    const observeCount = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setCountVisible(true);
      observeCount.disconnect();

      const animate = (time: number) => {
        if (startedAt === 0) startedAt = time;
        const progress = Math.min(1, (time - startedAt) / 950);
        const eased = 1 - Math.pow(1 - progress, 3);
        setCount(Math.round(MEDIA_COUNT * eased));
        if (progress < 1) frame = window.requestAnimationFrame(animate);
      };

      frame = window.requestAnimationFrame(animate);
    }, { threshold: 0.42 });

    observeCount.observe(target);
    return () => {
      observeCount.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!reducedMotion || !heroRef.current) return;
    heroRef.current.style.removeProperty("--player-x");
    heroRef.current.style.removeProperty("--player-y");
    heroRef.current.style.removeProperty("--player-tilt");
  }, [reducedMotion]);

  function movePlayer(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || reducedMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--player-x", `${x * 12}px`);
    event.currentTarget.style.setProperty("--player-y", `${y * -9}px`);
    event.currentTarget.style.setProperty("--player-tilt", `${x * 2}deg`);
  }

  function resetPlayer(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.removeProperty("--player-x");
    event.currentTarget.style.removeProperty("--player-y");
    event.currentTarget.style.removeProperty("--player-tilt");
  }

  return (
    <article className={styles.page} ref={pageRef} data-reduced-motion={reducedMotion ? "true" : undefined}>
      <section className={styles.hero} ref={heroRef} onPointerMove={movePlayer} onPointerLeave={resetPlayer} aria-labelledby="media-title">
        <h1 className={styles.srOnly} id="media-title">{t("影像与声音", "Video and audio")}</h1>
        <span className={`${styles.heroWord} ${styles.heroWordTop}`} aria-hidden="true">{t("影像", "Video")}</span>
        <img className={styles.player} src="/images/homepage/media-player.png" width="1374" height="1145" alt="" aria-hidden="true" fetchPriority="high" />
        <span className={`${styles.heroWord} ${styles.heroWordBottom}`} aria-hidden="true">{t("与声音", "and audio")}</span>
        <SubpageTicker
          href="#watch-now"
          label={{ zh: "向下浏览", en: "Scroll" }}
          text={{ zh: "音乐 · 摄影 · Vibe Coding（Codex）", en: "Music · Photography · Vibe Coding (Codex)" }}
          ariaLabel={{ zh: "继续浏览影像与声音内容", en: "Continue browsing video and audio" }}
          reducedMotion={reducedMotion}
          className={styles.latestTicker}
        />
      </section>

      <section className={styles.intro} data-media-reveal>
        <h2>{t("留一点空间，", "Leave a little room")}<span>{t("给下一个想法。", "for the next idea.")}</span></h2>
      </section>

      <section className={styles.now} id="watch-now" data-media-reveal aria-labelledby="now-title">
        <h2 className={`${styles.sectionTitle} ${styles.nowTitle}`} id="now-title"><span>{t("音乐", "Music")}</span><span>{t("与影像", "and video")}</span></h2>
        <dl className={styles.interestRow}>
          <dt>{t("兴趣", "Interests")}</dt>
          <dd>{t("音乐、摄影、Vibe Coding（Codex）", "Music, photography, and Vibe Coding (Codex)")}</dd>
        </dl>
        <div className={styles.podcastIntro}>
          <div className={styles.podcastArtwork} aria-hidden="true">
            <span className={styles.cloud} />
            <div className={styles.coverStack}>
              <span className={styles.coverBlock} />
              <div className={styles.coverFace}>
                <img src="/images/interests/headphones-render-v2.png" width="1536" height="1024" alt="" loading="lazy" />
              </div>
            </div>
          </div>
          <p className={styles.podcastBlank}>{t("内容待补充。", "Content coming soon.")}</p>
        </div>
      </section>

      <section className={styles.countSection} data-media-reveal aria-labelledby="count-title">
        <div className={styles.countFrames} aria-hidden="true">
          {[styles.frameOne, styles.frameTwo, styles.frameThree, styles.frameFour].map((frame) => (
            <span className={`${styles.frame} ${frame}`} key={frame}>
              <span className={styles.frameThickness} />
              <span className={styles.frameSurface} />
              <span className={styles.frameCurl} />
            </span>
          ))}
        </div>
        <div className={styles.countContent} ref={countRef} data-visible={countVisible ? "true" : undefined}>
          <p className={styles.count} aria-live="off" aria-label={t(`${MEDIA_COUNT} 项已收录内容`, `${MEDIA_COUNT} items cataloged`)}>{count}</p>
          <h2 id="count-title">{t("已收录内容", "Items cataloged")}</h2>
        </div>
      </section>

      <section className={styles.watchNow} data-media-reveal aria-label={t("现在可以观看与收听", "Watch and listen now")}>
        {WATCH_NOW_ITEMS.length ? WATCH_NOW_ITEMS.map((item) => (
          <a className={styles.watchLink} href={item.href} key={item.slug} {...safeExternalProps(item.href)}>
            {item.title} <span aria-hidden="true">↗</span>
          </a>
        )) : <p className={styles.empty}>{t("内容待补充。", "Content coming soon.")}</p>}
      </section>

      <section className={styles.specials} data-media-reveal aria-labelledby="specials-title">
        <h2 className={styles.sectionTitle} id="specials-title">{t("往期特别内容", "Past specials")}</h2>
        <ul className={styles.specialList}>
          {PAST_SPECIALS.length ? PAST_SPECIALS.map((item, index) => (
            <li className={styles.specialRow} key={`${item.title}-${item.year}-${index}`}>
              {item.href ? (
                <a className={styles.specialTitle} href={item.href} {...safeExternalProps(item.href)}>{item.title}</a>
              ) : <span className={styles.specialTitle}>{item.title}</span>}
              <span className={styles.specialYear}>{item.year}</span>
              {item.href ? <a className={styles.watchPill} href={item.href} {...safeExternalProps(item.href)}>{t("观看", "Watch")}</a> : null}
            </li>
          )) : (
            <li className={`${styles.specialRow} ${styles.specialEmpty}`} role="status">{t("内容待补充。", "Content coming soon.")}</li>
          )}
        </ul>
      </section>

      <section className={styles.quote} data-media-reveal aria-label={t("自我介绍", "About")}>
        <img src="/images/homepage/quote-mark.png" width="600" height="600" alt="" aria-hidden="true" loading="lazy" />
        <blockquote>{t("留一点空间，", "Leave a little room")}<span>{t("给下一个想法。", "for the next idea.")}</span></blockquote>
        <cite>{SITE_NAME}</cite>
      </section>

      <section className={styles.pressPlay} data-media-reveal aria-labelledby="press-title">
        <h2 className={styles.pressTitle} id="press-title"><span>{t("影像", "Video")}</span><span>{t("与声音", "and audio")}</span></h2>
        {PRESS_PLAY_ITEMS.length ? (
          <div className={styles.videoGrid}>
            {PRESS_PLAY_ITEMS.map((item) => (
              <a className={styles.videoCard} href={item.href} key={item.slug} {...safeExternalProps(item.href)}>
                <img src={item.thumbnail} alt="" loading="lazy" />
                <span className={styles.videoTitle}>{item.title}</span>
                <time className={styles.videoDate}>{item.date}</time>
              </a>
            ))}
          </div>
        ) : <p className={styles.empty}>{t("内容待补充。", "Content coming soon.")}</p>}
      </section>
    </article>
  );
}
