"use client";

import Link, { type LinkProps } from "next/link";
import { useEffect, useMemo, useState, type ComponentPropsWithRef, type MouseEvent, type MouseEventHandler, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { inheritReducedMotionHref } from "@/motion/navigation-query";

type TransitionLinkProps = Omit<LinkProps, "href" | "onClick"> &
  Omit<ComponentPropsWithRef<"a">, "href" | "onClick"> & {
  href: LinkProps["href"];
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  onNavigateStart?: (href: string) => void;
  anchorScrollBehavior?: ScrollBehavior;
};

function hrefToString(href: LinkProps["href"]): string {
  if (typeof href === "string") return href;
  return "";
}

function shouldNotifyNavigation(event: MouseEvent<HTMLAnchorElement>, href: string): boolean {
  const anchor = event.currentTarget;
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    (anchor.target && anchor.target.toLowerCase() !== "_self") ||
    anchor.hasAttribute("download") ||
    !href
  ) {
    return false;
  }

  try {
    const destination = new URL(href, window.location.href);
    return destination.origin === window.location.origin;
  } catch {
    return false;
  }
}

function findCurrentPageAnchor(href: string): HTMLElement | null {
  try {
    const destination = new URL(href, window.location.href);
    if (
      destination.origin !== window.location.origin ||
      destination.pathname !== window.location.pathname ||
      destination.search !== window.location.search ||
      !destination.hash
    ) return null;
    return document.getElementById(decodeURIComponent(destination.hash.slice(1)));
  } catch {
    return null;
  }
}

function scrollToAnchor(target: HTMLElement, behavior: ScrollBehavior) {
  // A directly selected text block should already be readable at its landing
  // position, rather than starting its 48px entrance after the menu closes.
  if (target.hasAttribute("data-copy-state")) target.dataset.copyState = "done";
  // Reveal animations translate the visible box. Use layout coordinates so
  // approaching from above or below always produces the same resting position.
  let top = 0;
  let element: HTMLElement | null = target;
  while (element) {
    top += element.offsetTop;
    const parent = element.offsetParent as HTMLElement | null;
    top += parent?.clientTop ?? 0;
    element = parent;
  }
  const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    new URLSearchParams(window.location.search).get("motion") === "reduce";
  target.focus({ preventScroll: true });
  window.scrollTo({ top: Math.max(0, top - margin), behavior: reducedMotion ? "instant" : behavior });
}

export default function TransitionLink({
  href,
  onClick,
  onNavigateStart,
  anchorScrollBehavior = "smooth",
  children,
  ...props
}: TransitionLinkProps) {
  const pathname = usePathname();
  const [inheritReducedMotion, setInheritReducedMotion] = useState(false);

  useEffect(() => {
    const syncFromLocation = () => {
      setInheritReducedMotion(new URLSearchParams(window.location.search).get("motion") === "reduce");
    };

    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, [pathname]);

  const resolvedHref = useMemo(
    () => inheritReducedMotion ? inheritReducedMotionHref(href, "?motion=reduce") : href,
    [href, inheritReducedMotion],
  );
  const hrefString = hrefToString(resolvedHref);
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onClick?.(event);
    if (!shouldNotifyNavigation(event, hrefString)) return;
    onNavigateStart?.(hrefString);

    const target = props.scroll === false ? null : findCurrentPageAnchor(hrefString);
    if (!target) return;
    const dialog = event.currentTarget.closest<HTMLElement>('[role="dialog"]');
    // Next's same-URL navigation does not re-scroll an unchanged hash. Every
    // anchor click should work, even after manually scrolling away from it.
    event.preventDefault();
    const destination = new URL(hrefString, window.location.href);
    if (destination.href !== window.location.href) {
      window.history[props.replace ? "replaceState" : "pushState"](null, "", destination.href);
    }
    // Let menu state, inert and scroll-lock cleanup commit before measuring.
    requestAnimationFrame(() => requestAnimationFrame(async () => {
      // Reveal the page first so its scroll is visible, rather than happening
      // behind a closing menu. Only wait for the dialog's own mask transition.
      if (dialog?.getAttribute("aria-hidden") === "true") {
        await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
      }
      if (target.isConnected && destination.href === window.location.href) scrollToAnchor(target, anchorScrollBehavior);
    }));
  };

  return (
    <Link {...props} href={resolvedHref} onClick={handleClick}>
      {children}
    </Link>
  );
}
