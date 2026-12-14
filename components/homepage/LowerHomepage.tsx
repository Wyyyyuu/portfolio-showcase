"use client";
import { SITE_NAME } from "@/content/site";

import {
  useCallback,
  useEffect,
  useRef,
  type RefObject,
} from "react";
import { lowerRevealProgress } from "@/motion/lower-scroll-progress";
import { useOnceTextReveal } from "./useOnceTextReveal";
import { ContactTrigger } from "@/components/site/ContactProvider";
import "./lower-homepage.css";
import { useLocale } from "@/components/site/LocaleProvider";
import ContactLabel from "@/components/site/ContactLabel";
import BiographyCopy from "@/components/site/BiographyCopy";
import { experiences } from "@/content/experience";
import QuoteMark from "./QuoteMark";

type LowerMotionProps = {
  reducedMotion: boolean;
};

function useLowerScrollMotion(sectionRef: RefObject<HTMLElement | null>, reducedMotion: boolean) {
  useOnceTextReveal(sectionRef, reducedMotion, "[data-lower-reveal]");
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const lines = Array.from(section.querySelectorAll<HTMLElement>("[data-lower-line]"));
    const parallax = Array.from(section.querySelectorAll<HTMLElement>("[data-lower-parallax]"));
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lineTops = new Map<HTMLElement, number>();
    const parallaxCenters = new Map<HTMLElement, number>();
    let frame = 0;

    const setStaticState = () => {
      for (const element of lines) element.style.setProperty("--lower-progress", "1");
      for (const element of parallax) {
        element.style.setProperty("--lower-parallax-y", "0px");
        element.style.setProperty("--lower-parallax-turn", "0deg");
      }
    };

    const refreshGeometry = () => {
      for (const element of parallax) {
        element.style.setProperty("--lower-parallax-y", "0px");
        element.style.setProperty("--lower-parallax-turn", "0deg");
      }

      const scrollY = window.scrollY;
      lineTops.clear();
      parallaxCenters.clear();
      for (const element of lines) {
        const row = element.parentElement ?? element;
        lineTops.set(element, row.getBoundingClientRect().top + scrollY);
      }
      for (const element of parallax) {
        const rect = element.getBoundingClientRect();
        parallaxCenters.set(element, rect.top + scrollY + rect.height / 2);
      }
    };

    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (reducedMotion || media.matches) {
          setStaticState();
          return;
        }

        const viewportHeight = window.innerHeight;
        const scrollY = window.scrollY;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewportHeight);
        const progressAt = (documentTop: number, finishViewportRatio?: number) =>
          lowerRevealProgress(documentTop, scrollY, viewportHeight, maxScroll, finishViewportRatio);

        for (const element of lines) {
          const progress = progressAt(lineTops.get(element) ?? scrollY + viewportHeight);
          element.style.setProperty("--lower-progress", progress.toFixed(3));
        }

        for (const element of parallax) {
          const center = parallaxCenters.get(element) ?? scrollY + viewportHeight / 2;
          const distance = (center - scrollY - viewportHeight / 2) / Math.max(1, viewportHeight);
          const strength = Number.parseFloat(element.dataset.lowerParallax ?? "") || 28;
          const normalized = Math.max(-1, Math.min(1, distance));
          element.style.setProperty("--lower-parallax-y", `${(-normalized * strength).toFixed(1)}px`);
          element.style.setProperty("--lower-parallax-turn", `${(-normalized * 2.2).toFixed(2)}deg`);
        }
      });
    };

    const onResize = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      refreshGeometry();
      update();
    };

    refreshGeometry();
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", onResize);
    media.addEventListener("change", update);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
      media.removeEventListener("change", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [sectionRef, reducedMotion]);
}
function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 12h15M13 5l7 7-7 7" />
    </svg>
  );
}

export function AboutSection({ reducedMotion, loadImages }: LowerMotionProps & { loadImages: boolean }) {
  const { t, locale } = useLocale();
  const sectionRef = useRef<HTMLElement | null>(null);
  useLowerScrollMotion(sectionRef, reducedMotion);

  return (
    <section id="about" className="lower-about" ref={sectionRef} data-lower-reduced={reducedMotion ? "true" : undefined} aria-labelledby="lower-about-title">
      <h2 id="lower-about-title" className="lower-about__heading" data-lower-reveal data-lower-reveal-end="0.55">
        <span>{t("关于", "About")}</span>
        <span className="lower-about__heading-accent">{t("此人", "This Guy")}</span>
      </h2>

      <div className="lower-about__collage" aria-label={t("肖像拼贴", "Portrait collage")}>
        <img
          className="lower-about__brain"
          src={loadImages ? "/images/homepage/about-brain-soft-v2.webp" : undefined}
          width={1367}
          height={1150}
          alt=""
          aria-hidden="true"
          loading="lazy"
        />
        <img
          className="lower-about__thought"
          src={loadImages ? "/images/homepage/about-thought-3d-v1.webp" : undefined}
          width={1254}
          height={1254}
          alt=""
          aria-hidden="true"
          loading="lazy"
        />
        <span className="lower-about__question" aria-hidden="true">{t("造点什么？", "What to build?")}</span>
        <figure className="lower-about__portrait" data-lower-parallax="28">
          <img
            src={loadImages ? "/images/homepage/about-squint-right-v2.webp" : undefined}
            width={1350}
            height={1165}
            alt={t("向右看的肖像贴纸", "A portrait sticker looking to the right")}
            loading="lazy"
          />
        </figure>
      </div>

      <div className="lower-about__statement" data-lower-reveal lang={locale === "zh" ? "zh-CN" : "en"} aria-label={t("用 AI 探索可能，用代码把想法变成现实。", "Explore with AI. Build ideas with code.")}>
        {locale === "zh" ? <>
          <p>用 <span className="lower-about__statement-accent">AI</span> 探索可能</p>
          <p>用<span className="lower-about__statement-accent">代码</span>把想法<span className="lower-about__statement-ending">变成现实</span></p>
        </> : <>
          <p>Explore with <span className="lower-about__statement-accent">AI</span></p>
          <p>Build ideas with <span className="lower-about__statement-accent">code</span></p>
        </>}
      </div>
      <img
        className="lower-about__hand"
        src={loadImages ? "/images/homepage/about-hand-short-v3.webp" : undefined}
        width={1176}
        height={1337}
        alt=""
        aria-hidden="true"
        loading="lazy"
        data-lower-parallax="16"
      />

      <div className="lower-about__profile" id="about-profile" data-lower-reveal>
        <p className="lower-about__name">{SITE_NAME}</p>
        <span className="lower-about__divider" aria-hidden="true" />
        <div className="lower-about__details">
          <div className="lower-about__bio">
            <BiographyCopy />
          </div>
          <ContactTrigger className="lower-about__contact">
            <ContactLabel /> <ArrowIcon />
          </ContactTrigger>
        </div>
      </div>
    </section>
  );
}

export function LatestSection({ reducedMotion }: LowerMotionProps) {
  const { locale, t } = useLocale();
  const sectionRef = useRef<HTMLElement | null>(null);
  useLowerScrollMotion(sectionRef, reducedMotion);

  return (
    <section id="latest" className="lower-latest" ref={sectionRef} data-lower-reduced={reducedMotion ? "true" : undefined} aria-labelledby="lower-latest-title">
      <h2 id="lower-latest-title" className="lower-latest__heading" data-lower-reveal>
        <span>{t("示例", "Sample")}</span>
        <span className="lower-latest__heading-accent">{t("流程", "Process")}<span className="lower-latest__heading-punctuation">{t("。", ".")}</span></span>
      </h2>
      <div className="lower-latest__list">
        {experiences.map((experience) => {
          const copy = experience[locale];
          return (
            <article className="lower-latest__row" key={experience.id} aria-labelledby={`experience-${experience.id}`}>
              <div className="lower-latest__entry">
                <p className="lower-latest__period">{experience.period}</p>
                <div className="lower-latest__identity">
                  <h3 id={`experience-${experience.id}`}>{copy.title}</h3>
                  <p className="lower-latest__subtitle">{copy.subtitle}</p>
                </div>
                <p className="lower-latest__description">{copy.description}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function QuoteSection({ reducedMotion }: LowerMotionProps) {
  const { locale, t } = useLocale();
  const sectionRef = useRef<HTMLElement | null>(null);
  useLowerScrollMotion(sectionRef, reducedMotion);

  return (
    <section id="quote" className="lower-quote" ref={sectionRef} data-lower-reduced={reducedMotion ? "true" : undefined} aria-label={t("寄语", "Closing note")}>
      <QuoteMark reducedMotion={reducedMotion} />
      <blockquote className="lower-quote__text" data-lower-reveal>
        {locale === "zh" ? <p>
          <span className="lower-quote__line">留一点空间，</span>
          <span className="lower-quote__line">给下一个<em className="lower-quote__accent">还没试过</em>的想法。</span>
        </p> : <p>
          <span className="lower-quote__line">Leave a little </span>
          <span className="lower-quote__line"><em className="lower-quote__accent">room</em> for </span>
          <span className="lower-quote__line">the next idea.</span>
        </p>}
      </blockquote>
      <footer className="lower-quote__source" data-lower-reveal>
        <cite>{SITE_NAME}</cite>
      </footer>
    </section>
  );
}
