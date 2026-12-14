"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { shouldUseReducedMotion } from "@/motion/reduced-motion";

/** Combines the page's ?motion=reduce override with the live OS preference. */
export function useReducedMotion(): boolean {
  const pathname = usePathname();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
      setReducedMotion(shouldUseReducedMotion(preference.matches, window.location.search));
    };

    syncPreference();
    preference.addEventListener("change", syncPreference);
    window.addEventListener("popstate", syncPreference);
    return () => {
      preference.removeEventListener("change", syncPreference);
      window.removeEventListener("popstate", syncPreference);
    };
  }, [pathname]);

  return reducedMotion;
}
