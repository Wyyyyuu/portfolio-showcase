"use client";
import WoodProjectBoard from "@/components/homepage/WoodProjectBoard";
import { useReducedMotion } from "@/motion/use-reduced-motion";
export default function ProjectsPage() { return <WoodProjectBoard standalone reducedMotion={useReducedMotion()} />; }
