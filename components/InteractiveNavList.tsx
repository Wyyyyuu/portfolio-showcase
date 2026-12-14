"use client";

import type { MouseEvent } from "react";
import { useLocale } from "@/components/site/LocaleProvider";

export const NAV_ITEMS = [
  { id: "top", label: "首页" },
  { id: "interests", label: "兴趣" },
  { id: "about", label: "关于" },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]["id"];
export type NavHandler = (id: NavId, event: MouseEvent<HTMLAnchorElement>) => void;

type Props = {
  variant: "header" | "menu" | "footer";
  onNavigate?: NavHandler;
};

function NavPreview({ id }: { id: NavId }) {
  if (id === "interests") {
    return (
      <span className="nav-preview nav-preview-interests" aria-hidden="true">
        <svg viewBox="0 0 96 64" focusable="false">
          <path d="M9 35v-7a16 16 0 0 1 32 0v7M12 34v13a5 5 0 0 0 10 0V34H12Zm23 0v13a5 5 0 0 1-10 0V34h10Z" />
          <rect x="52" y="21" width="31" height="22" rx="4" />
          <circle cx="68" cy="32" r="6" />
          <path d="m39 53 7-7h25l7 7H39Zm23-27h6m-8 27v4m8-4v4" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`nav-preview nav-preview-${id}`} aria-hidden="true">
      <img src="/images/ewan-neutral.png" alt="" />
    </span>
  );
}

export default function InteractiveNavList({ variant, onNavigate }: Props) {
  const { t } = useLocale();
  return (
    <nav className={`interactive-nav interactive-nav-${variant}`} aria-label={t("页面导航", "Site navigation")}>
      {NAV_ITEMS.map(({ id, label }) => (
        <a key={id} className="interactive-nav-link" href={`#${id}`} onClick={(event) => onNavigate?.(id, event)}>
          <span>{t(label)}</span>
          <NavPreview id={id} />
          {variant === "menu" ? <i className="nav-indicator" aria-hidden="true" /> : null}
        </a>
      ))}
    </nav>
  );
}
