"use client";

import HomepageFooter from "@/components/homepage/HomepageFooter";
import { useReducedMotion } from "@/motion/use-reduced-motion";

export default function SubpageFooter() {
  const reducedMotion = useReducedMotion();

  return <HomepageFooter reducedMotion={reducedMotion} />;
}
