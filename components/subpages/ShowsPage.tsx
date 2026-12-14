"use client";
import { SITE_NAME } from "@/content/site";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, type Locale } from "@/components/site/LocaleProvider";
import styles from "./ShowsPage.module.css";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import { events } from "@/content/events";
import {
  emptyEventFilters,
  EVENT_PAGE_SIZE,
  filterEvents,
  getEventFacetOptions,
  type EventFacet,
  type EventFilters,
} from "@/motion/event-filter";

const facetLabels: Record<EventFacet, string> = {
  country: "国家或地区",
  city: "城市",
  type: "类型",
};

const facetEnglishLabels: Record<EventFacet, string> = {
  country: "Country or region",
  city: "City",
  type: "Type",
};

const facetValueTranslations: Partial<Record<EventFacet, Record<string, { zh: string; en: string }>>> = {
  country: {
    "中国": { zh: "中国", en: "China" },
    China: { zh: "中国", en: "China" },
    "美国": { zh: "美国", en: "United States" },
    "United States": { zh: "美国", en: "United States" },
    "加拿大": { zh: "加拿大", en: "Canada" },
    Canada: { zh: "加拿大", en: "Canada" },
    "英国": { zh: "英国", en: "United Kingdom" },
    "United Kingdom": { zh: "英国", en: "United Kingdom" },
    "澳大利亚": { zh: "澳大利亚", en: "Australia" },
    Australia: { zh: "澳大利亚", en: "Australia" },
    "日本": { zh: "日本", en: "Japan" },
    Japan: { zh: "日本", en: "Japan" },
    "韩国": { zh: "韩国", en: "South Korea" },
    "South Korea": { zh: "韩国", en: "South Korea" },
    "新加坡": { zh: "新加坡", en: "Singapore" },
    Singapore: { zh: "新加坡", en: "Singapore" },
  },
  city: {
    "北京": { zh: "北京", en: "Beijing" },
    Beijing: { zh: "北京", en: "Beijing" },
    "上海": { zh: "上海", en: "Shanghai" },
    Shanghai: { zh: "上海", en: "Shanghai" },
    "深圳": { zh: "深圳", en: "Shenzhen" },
    Shenzhen: { zh: "深圳", en: "Shenzhen" },
    "杭州": { zh: "杭州", en: "Hangzhou" },
    Hangzhou: { zh: "杭州", en: "Hangzhou" },
    "成都": { zh: "成都", en: "Chengdu" },
    Chengdu: { zh: "成都", en: "Chengdu" },
    "纽约": { zh: "纽约", en: "New York" },
    "New York": { zh: "纽约", en: "New York" },
    "伦敦": { zh: "伦敦", en: "London" },
    London: { zh: "伦敦", en: "London" },
    "东京": { zh: "东京", en: "Tokyo" },
    Tokyo: { zh: "东京", en: "Tokyo" },
    "首尔": { zh: "首尔", en: "Seoul" },
    Seoul: { zh: "首尔", en: "Seoul" },
    "多伦多": { zh: "多伦多", en: "Toronto" },
    Toronto: { zh: "多伦多", en: "Toronto" },
    "悉尼": { zh: "悉尼", en: "Sydney" },
    Sydney: { zh: "悉尼", en: "Sydney" },
  },
  type: {
    "演讲": { zh: "演讲", en: "Talk" },
    Talk: { zh: "演讲", en: "Talk" },
    "讲座": { zh: "讲座", en: "Talk" },
    "访谈": { zh: "访谈", en: "Interview" },
    Interview: { zh: "访谈", en: "Interview" },
    "表演": { zh: "表演", en: "Performance" },
    Performance: { zh: "表演", en: "Performance" },
    "演出": { zh: "演出", en: "Show" },
    Show: { zh: "演出", en: "Show" },
    "播客": { zh: "播客", en: "Podcast" },
    Podcast: { zh: "播客", en: "Podcast" },
    "活动": { zh: "活动", en: "Event" },
    Event: { zh: "活动", en: "Event" },
    "会议": { zh: "会议", en: "Conference" },
    Conference: { zh: "会议", en: "Conference" },
  },
};

function localizeEventValue(value: string, locale: Locale, facet?: EventFacet) {
  const label = facet
    ? facetValueTranslations[facet]?.[value]
    : Object.values(facetValueTranslations).map((labels) => labels?.[value]).find(Boolean);
  return label?.[locale] ?? value;
}

const facetFields: EventFacet[] = ["country", "city", "type"];

export default function ShowsPage() {
  const { locale, t } = useLocale();
  const heroRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [filters, setFilters] = useState<EventFilters>(emptyEventFilters);
  const [draftQuery, setDraftQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(EVENT_PAGE_SIZE);
  const [openFacet, setOpenFacet] = useState<EventFacet | "search" | null>(null);
  const [popoverPosition, setPopoverPosition] = useState<{ left: number; bottom: number } | null>(null);
  const reducedMotion = useReducedMotion();
  const filteredEvents = useMemo(() => filterEvents(events, filters), [filters]);
  const visibleEvents = filteredEvents.slice(0, visibleCount);
  const facetOptions = useMemo(() => getEventFacetOptions(events, filters), [filters]);
  const hasFilters = Boolean(filters.country || filters.city || filters.type || filters.query);

  const closePopover = useCallback((restoreFocus = true) => {
    setOpenFacet(null);
    if (restoreFocus && openFacet) {
      requestAnimationFrame(() => triggerRefs.current[openFacet]?.focus());
    }
  }, [openFacet]);

  useEffect(() => {
    if (!openFacet) return;
    const focusTarget = openFacet === "search"
      ? searchInputRef.current
      : dialogRef.current?.querySelector<HTMLButtonElement>("[data-option]");
    focusTarget?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex='-1'])",
      )].filter((item) => !item.hasAttribute("hidden"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closePopover, openFacet]);

  useLayoutEffect(() => {
    if (!openFacet) {
      setPopoverPosition(null);
      return;
    }

    const updatePosition = () => {
      const trigger = triggerRefs.current[openFacet];
      if (!trigger) return;
      const bounds = trigger.getBoundingClientRect();
      const panelWidth = openFacet === "search"
        ? Math.min(716, window.innerWidth - 32)
        : Math.min(224, window.innerWidth - 40);
      const center = openFacet === "search" ? window.innerWidth / 2 : bounds.left + bounds.width / 2;
      const left = Math.max(panelWidth / 2 + 8, Math.min(window.innerWidth - panelWidth / 2 - 8, center));
      const bottom = Math.max(16, window.innerHeight - bounds.top + 12);
      setPopoverPosition((current) => current?.left === left && current.bottom === bottom
        ? current
        : { left, bottom });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [openFacet]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    if (reducedMotion) {
      hero.style.setProperty("--tilt-x", "0deg");
      hero.style.setProperty("--tilt-y", "0deg");
      hero.style.setProperty("--float-y", "0px");
      return;
    }

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let scrollY = window.scrollY;
    const renderTilt = () => {
      frame = 0;
      const bounds = hero.getBoundingClientRect();
      const pointerRotateY = pointerX ? pointerX * 8 : 0;
      const pointerRotateX = pointerY ? pointerY * -5 : 0;
      const scrollRotate = Math.max(-7, Math.min(7, (scrollY - bounds.top) * 0.018));
      hero.style.setProperty("--tilt-x", `${pointerRotateX + scrollRotate}deg`);
      hero.style.setProperty("--tilt-y", `${pointerRotateY}deg`);
      hero.style.setProperty("--float-y", `${Math.max(-16, Math.min(18, (scrollY - bounds.top) * -0.06))}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(renderTilt);
    };
    const onPointerMove = (event: PointerEvent) => {
      const bounds = hero.getBoundingClientRect();
      pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
      pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;
      schedule();
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
      schedule();
    };
    const onScroll = () => {
      scrollY = window.scrollY;
      schedule();
    };
    hero.addEventListener("pointermove", onPointerMove);
    hero.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
    };
  }, [reducedMotion]);

  const updateFacet = (facet: EventFacet, value: string) => {
    setFilters((current) => {
      const next = { ...current, [facet]: value };
      if (facet === "country" && current.city) {
        const matchingCities = getEventFacetOptions(events, { ...next, city: "" }).city;
        if (!matchingCities.includes(current.city)) next.city = "";
      }
      return next;
    });
    setVisibleCount(EVENT_PAGE_SIZE);
    closePopover();
  };

  const resetFilters = () => {
    setFilters(emptyEventFilters);
    setDraftQuery("");
    setVisibleCount(EVENT_PAGE_SIZE);
    closePopover();
  };

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, query: draftQuery.trim() }));
    setVisibleCount(EVENT_PAGE_SIZE);
    closePopover();
  };

  const scrollToList = () => {
    listRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
  };

  const open = (name: EventFacet | "search") => {
    if (openFacet === name) {
      closePopover();
      return;
    }
    setOpenFacet(name);
  };

  return (
    <div className={styles.page} data-reduced-motion={reducedMotion ? "true" : undefined}>
      <section className={styles.hero} ref={heroRef} aria-labelledby="shows-title">
        <h1 className={styles.heroTitle} id="shows-title">{t("最近动态", "Latest")}</h1>
        <div className={styles.micStage} aria-hidden="true">
          <img src="/images/homepage/media-microphone.png" alt="" />
        </div>
        <a className={styles.latestTicker} href="#shows-list" aria-label={t("查看最近动态", "View the latest updates")} onClick={(event) => { event.preventDefault(); scrollToList(); }}>
          <span className={styles.latestTag}>{t("最近动态", "Latest updates")}</span>
          <span className={styles.latestPhoto} aria-hidden="true"><img src="/images/homepage/city-placeholder.png" alt="" /><i /></span>
          <span className={styles.tickerMarquee} aria-hidden="true">
            <span>{t("最近动态　✳　最近动态　✳　", "Latest updates　✳　Latest updates　✳　")}</span><span>{t("最近动态　✳　最近动态　✳　", "Latest updates　✳　Latest updates　✳　")}</span>
          </span>
        </a>
        <button className={styles.downButton} type="button" onClick={scrollToList} aria-label={t("向下查看动态", "Scroll to updates")}>
          <span aria-hidden="true">↓</span>
        </button>
      </section>

      <section className={styles.listSection} id="shows-list" ref={listRef} aria-labelledby="list-title">
        <div className={styles.listHeading}>
          <h2 id="list-title"><span>{t("最新", "Latest")}</span><span>{t("动态", "updates")}</span></h2>
          <p className={styles.resultCount} aria-live="polite">{t(`${filteredEvents.length} 条公开动态`, `${filteredEvents.length} public updates`)}</p>
        </div>

        <div className={styles.eventList} aria-live="polite">
          {visibleEvents.map((event) => (
            <article className={styles.eventRow} key={event.id}>
              <time className={styles.eventDate} dateTime={event.date}>{event.date}</time>
              <span className={styles.eventVenue}>{event.venue}</span>
              <span className={styles.eventCity}>{[event.city, event.region, event.country].filter((value): value is string => Boolean(value)).map((value) => localizeEventValue(value, locale)).join(" · ")}</span>
              {event.href ? <a className={styles.eventAction} href={event.href} target="_blank" rel="noreferrer">{t("了解更多", "Learn more")} <span aria-hidden="true">↗</span></a> : <span className={styles.eventActionPlaceholder} aria-hidden="true" />}
            </article>
          ))}
          {!visibleEvents.length && (
            <div className={styles.emptyState}>
              <span className={styles.emptyMark} aria-hidden="true">✳</span>
              <p>{hasFilters ? t("没有找到匹配的公开动态", "No matching public updates found") : t("暂无公开动态", "No public updates yet")}</p>
              {hasFilters && <button type="button" onClick={resetFilters}>{t("清除筛选", "Clear filters")}</button>}
            </div>
          )}
        </div>

        {filteredEvents.length > EVENT_PAGE_SIZE && visibleCount < filteredEvents.length && (
          <button className={styles.loadMore} type="button" onClick={() => setVisibleCount((count) => count + EVENT_PAGE_SIZE)}>
            {t("加载更多", "Load more")} <span aria-hidden="true">↓</span>
          </button>
        )}

        <div className={styles.filterDock}>
          <nav className={styles.filterBar} aria-label={t("动态筛选", "Filter updates")}>
            {facetFields.map((facet) => (
              <button
                className={`${styles.filterPill} ${filters[facet] ? styles.filterPillActive : ""}`}
                type="button"
                key={facet}
                ref={(element) => { triggerRefs.current[facet] = element; }}
                aria-haspopup="dialog"
                aria-expanded={openFacet === facet}
                onClick={() => open(facet)}
              >
                <span>{filters[facet] ? localizeEventValue(filters[facet], locale, facet) : t(facetLabels[facet], facetEnglishLabels[facet])}</span><span aria-hidden="true" className={styles.chevron}>⌄</span>
              </button>
            ))}
            <button
              className={`${styles.searchButton} ${openFacet === "search" ? styles.searchOpen : ""} ${filters.query ? styles.searchActive : ""}`}
              type="button"
              ref={(element) => { triggerRefs.current.search = element; }}
              aria-label={openFacet === "search" ? t("关闭搜索", "Close search") : filters.query ? t(`搜索：${filters.query}`, `Search: ${filters.query}`) : t("搜索动态", "Search updates")}
              aria-haspopup="dialog"
              aria-expanded={openFacet === "search"}
              onClick={() => open("search")}
            >
              {openFacet === "search"
                ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
                : <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 5 5" /></svg>}
            </button>
            {hasFilters && <button className={styles.clearButton} type="button" onClick={resetFilters} aria-label={t("清除全部筛选", "Clear all filters")}>×</button>}
          </nav>
        </div>

        {openFacet && <>
          <button className={styles.backdrop} type="button" aria-label={t("关闭筛选面板", "Close filter panel")} onClick={() => closePopover()} />
          <div
            className={`${styles.popover} ${openFacet === "search" ? styles.searchPopover : ""}`}
            ref={dialogRef}
            style={popoverPosition ? { left: popoverPosition.left, bottom: popoverPosition.bottom } : undefined}
            role="dialog"
            aria-modal="true"
            aria-label={openFacet === "search" ? t("搜索动态", "Search updates") : t(`筛选：${facetLabels[openFacet]}`, `Filter by ${facetEnglishLabels[openFacet]}`)}
          >
            {openFacet === "search" ? (
              <form className={styles.searchForm} onSubmit={submitSearch}>
                <label className={styles.srOnly} htmlFor="show-search">{t("搜索场地、城市或地区", "Search venues, cities, or regions")}</label>
                <input
                  ref={searchInputRef}
                  id="show-search"
                  type="search"
                  value={draftQuery}
                  onChange={(event) => setDraftQuery(event.target.value)}
                  placeholder={t("搜索场地、城市或地区", "Search venues, cities, or regions")}
                />
                <button type="submit">{t("搜索动态", "Search updates")} <span aria-hidden="true">↗</span></button>
              </form>
            ) : (
              <>
                <div className={styles.popoverHeader}>
                  <span>{t(facetLabels[openFacet], facetEnglishLabels[openFacet])}</span>
                  <button type="button" className={styles.popoverClose} onClick={() => closePopover()} aria-label={t("关闭筛选", "Close filters")}>×</button>
                </div>
                <div className={styles.optionList} role="listbox" aria-label={t(facetLabels[openFacet], facetEnglishLabels[openFacet])}>
                  <button
                    type="button"
                    data-option
                    role="option"
                    aria-selected={!filters[openFacet]}
                    className={styles.filterOption}
                    onClick={() => updateFacet(openFacet, "")}
                  >{t("全部", "All")} <span aria-hidden="true">{!filters[openFacet] ? "✓" : ""}</span></button>
                  {facetOptions[openFacet].map((option) => (
                    <button
                      type="button"
                      data-option
                      role="option"
                      aria-selected={filters[openFacet] === option}
                      className={styles.filterOption}
                      key={option}
                      onClick={() => updateFacet(openFacet, option)}
                    >{localizeEventValue(option, locale, openFacet)}<span aria-hidden="true">{filters[openFacet] === option ? "✓" : ""}</span></button>
                  ))}
                  {!facetOptions[openFacet].length && <p className={styles.noOptions}>{t("暂无可选项", "No options available")}</p>}
                </div>
                <button className={styles.panelClear} type="button" onClick={resetFilters}>{t("清除筛选", "Clear filters")}</button>
              </>
            )}
          </div>
        </>}
      </section>

      <section className={styles.whereNow} aria-labelledby="where-title">
        <h2 id="where-title"><span>{t("何处，", "Where,")}</span><span>{t("此刻。", "right now.")}</span></h2>
        <div className={styles.planetStage}>
          <img
            className={styles.globe}
            src="/images/subpages/globe-v1.png"
            alt=""
            aria-hidden="true"
            width={1254}
            height={1254}
            decoding="async"
            loading="lazy"
          />
          <div className={styles.nameBubble}>
            <img src="/images/ewan-neutral.png" alt="" />
            <span>{SITE_NAME}</span>
          </div>
        </div>
        <div className={styles.marquee} aria-label={t("音乐、摄影、Vibe Coding", "Music, photography, and Vibe Coding")}>
          <div className={styles.marqueeTrack} aria-hidden="true">
            <span>{t("音乐", "Music")} <i>✳</i> {t("摄影", "Photography")} <i>✳</i> Vibe Coding <i>✳</i> {t("音乐", "Music")} <i>✳</i> {t("摄影", "Photography")} <i>✳</i> Vibe Coding <i>✳</i></span>
            <span>{t("音乐", "Music")} <i>✳</i> {t("摄影", "Photography")} <i>✳</i> Vibe Coding <i>✳</i> {t("音乐", "Music")} <i>✳</i> {t("摄影", "Photography")} <i>✳</i> Vibe Coding <i>✳</i></span>
          </div>
        </div>
      </section>
    </div>
  );
}
