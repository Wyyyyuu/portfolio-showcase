"use client";
import { SITE_NAME } from "@/content/site";
import BiographyCopy from "@/components/site/BiographyCopy";
import { ContactTrigger } from "@/components/site/ContactProvider";

import { useEffect, useRef } from "react";
import PaperSectionTransition from "@/components/homepage/PaperSectionTransition";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import { useLocale } from "@/components/site/LocaleProvider";
import styles from "./AboutPage.module.css";
import SubpageTicker from "./SubpageTicker";

export default function AboutPage() {
  const { t } = useLocale();
  const pageRef = useRef<HTMLDivElement>(null);
  const collageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const revealNodes = [...page.querySelectorAll<HTMLElement>("[data-reveal]")];
    let revealObserver: IntersectionObserver | undefined;
    let frame = 0;

    if (reducedMotion || !("IntersectionObserver" in window)) {
      revealNodes.forEach((node) => { node.dataset.visible = "true"; });
    } else {
      revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.visible = "true";
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.16, rootMargin: "0px 0px -7% 0px" });
      revealNodes.forEach((node) => revealObserver?.observe(node));
    }

    const onScroll = () => {
      if (reducedMotion) {
        collageRef.current?.style.setProperty("--collage-drift", "0px");
        return;
      }
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const bounds = collageRef.current?.getBoundingClientRect();
        if (bounds) {
          const offset = Math.max(-34, Math.min(34, (window.innerHeight * 0.52 - bounds.top) * 0.035));
          collageRef.current?.style.setProperty("--collage-drift", `${offset}px`);
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      revealObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const stages = [...page.querySelectorAll<HTMLElement>("[data-about-stage]")];
    let stageObserver: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      stageObserver = new IntersectionObserver((entries) => {
        const current = entries.filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (current) document.documentElement.dataset.aboutStage = (current.target as HTMLElement).dataset.aboutStage ?? "";
      }, { threshold: 0, rootMargin: "-45% 0px -45% 0px" });
      stages.forEach((stage) => stageObserver?.observe(stage));
    } else {
      document.documentElement.dataset.aboutStage = stages[0]?.dataset.aboutStage ?? "blue";
    }

    return () => {
      stageObserver?.disconnect();
      delete document.documentElement.dataset.aboutStage;
    };
  }, []);

  return (
    <div className={styles.page} ref={pageRef} data-reduced-motion={reducedMotion ? "true" : undefined}>
      <section className={styles.hero} data-about-stage="blue" aria-labelledby="about-title">
        <h1 className={styles.heroTitle} id="about-title">{t("关于此人", "About")}</h1>
        <div className={styles.heroPortrait} aria-hidden="true">
          <img src="/images/ewan-neutral.png" alt="" />
        </div>
        <SubpageTicker
          className={styles.heroTicker}
          href="/shows#shows-list"
          label={{ zh: "最近动态", en: "Latest" }}
          text={{ zh: "最近动态　✳　", en: "Latest updates　✳　" }}
          ariaLabel={{ zh: "查看最近动态", en: "View the latest updates" }}
          reducedMotion={reducedMotion}
        />
        <ContactTrigger className={styles.heroSocial} aria-label={t("打开联系弹窗", "Open contact dialog")}>
          <span><svg viewBox="0 0 20 16"><path d="M2 2h16v12H2z" /><path d="m3 3 7 6 7-6" /></svg></span>
          <span>{SITE_NAME}</span>
        </ContactTrigger>
        <a className={styles.heroDown} href="#about-bio" aria-label={t("继续向下浏览", "Continue scrolling")}>↓</a>
      </section>

      <section className={styles.bioSection} id="about-bio" data-about-stage="bio" aria-labelledby="bio-title">
        <h2 className={styles.statement} data-reveal id="bio-title">
          <span>{t("从灵感出发，", "Start with an idea.")}</span>
          <span>{t("把想法做出来。", "See what it becomes.")}</span>
        </h2>
        <div className={styles.bioGrid} data-reveal>
          <h3>{t("简介", "Bio")}</h3>
          <BiographyCopy />
        </div>
      </section>

      <section className={styles.collageSection} data-about-stage="collage" aria-label={t("人物拼贴", "Portrait collage")}>
        <div className={styles.collage} ref={collageRef}>
          <div className={`${styles.blankFrame} ${styles.frameOne}`} aria-hidden="true"><span className={styles.blankCurl} /></div>
          <div className={`${styles.blankFrame} ${styles.frameTwo}`} aria-hidden="true"><span className={styles.blankCurl} /></div>
          <div className={`${styles.blankFrame} ${styles.frameThree}`} aria-hidden="true"><span className={styles.blankCurl} /></div>
          <div className={`${styles.blankFrame} ${styles.frameFour}`} aria-hidden="true"><span className={styles.blankCurl} /></div>
          <div className={`${styles.blankFrame} ${styles.frameFive}`} aria-hidden="true"><span className={styles.blankCurl} /></div>
          <div className={styles.collagePortrait} data-reveal>
            <img src="/images/ewan-neutral.png" alt="" />
          </div>
          <div className={styles.collageHand} aria-hidden="true">
            <img src="/images/homepage/about-hand.png" alt="" />
          </div>
        </div>
      </section>

      <section className={styles.practiceSection} data-about-stage="practice" aria-labelledby="practice-title">
        <h2 className={styles.practiceHeading} data-reveal id="practice-title">
          <span>{t("兴趣与", "Interests and")}</span><span>{t("实践。", "practice.")}</span>
        </h2>
        <div className={styles.practiceGrid} data-reveal>
          <h3>{t("兴趣", "Interests")}</h3>
          <div className={styles.practiceList}>
            <div className={styles.practiceRow}>
              <div className={styles.practiceName}>
                <img src="/images/interests/headphones-render-v2.png" alt="" />
                <span>{t("音乐", "Music")}</span>
              </div>
              <div className={styles.practiceBody} aria-hidden="true" />
            </div>
            <div className={styles.practiceRow}>
              <div className={styles.practiceName}>
                <img src="/images/interests/codex-icon-v1.png" alt="" />
                <span>Vibe Coding</span>
              </div>
              <div className={styles.practiceBody} aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <PaperSectionTransition
        className={styles.paperTransition}
        direction="left"
        fromColor="#1d243e"
        toColor="#2b2b2b"
        reducedMotion={reducedMotion}
      />

      <section className={styles.photoSection} data-about-stage="foundation" aria-labelledby="photo-title">
        <div className={styles.sectionInner}>
          <h2 className={styles.photoHeading} id="photo-title" data-reveal>{t("摄影", "Photography")}</h2>
          <div className={styles.photoGallery}>
            <div className={styles.photoSpread} data-reveal>
              <figure className={`${styles.photoFrame} ${styles.photoFrameOne}`} aria-hidden="true">
                <span className={styles.photoBlank} /><span className={styles.photoCurl} />
              </figure>
              <div className={styles.photoBlankSpace} aria-hidden="true" />
            </div>
            <div className={`${styles.photoSpread} ${styles.photoSpreadReverse}`} data-reveal>
              <figure className={`${styles.photoFrame} ${styles.photoFrameTwo}`} aria-hidden="true">
                <span className={styles.photoBlank} /><span className={styles.photoCurl} />
              </figure>
              <div className={styles.photoBlankSpace} aria-hidden="true" />
            </div>
            <div className={styles.photoSpread} data-reveal>
              <figure className={`${styles.photoFrame} ${styles.photoFrameThree}`} aria-hidden="true">
                <span className={styles.photoBlank} /><span className={styles.photoCurl} />
              </figure>
              <img className={styles.photoCamera} src="/images/interests/camera-render-v2.png" alt="" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <PaperSectionTransition
        className={styles.paperTransition}
        direction="right"
        fromColor="#2b2b2b"
        toColor="#1d243e"
        reducedMotion={reducedMotion}
      />

      <section className={styles.contactSection} data-about-stage="contact" aria-labelledby="contact-title">
        <div className={styles.contactTitle} data-reveal>
          <h2 id="contact-title"><span>{t("聊聊？", "Let's talk?")}</span><span>{t("联系我", "Contact me")}</span></h2>
          <p aria-hidden="true">{SITE_NAME} <i>✳</i> {SITE_NAME} <i>✳</i></p>
        </div>
        <div className={styles.contactGrid} data-reveal>
          <h3>{t("邮箱", "Email")}</h3>
          <ContactTrigger>{t("联系我", "Contact me")}<span aria-hidden="true">↗</span></ContactTrigger>
        </div>
      </section>
    </div>
  );
}
