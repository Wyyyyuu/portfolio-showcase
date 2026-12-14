"use client";

import TransitionLink from "@/components/site/TransitionLink";
import { useLocale } from "@/components/site/LocaleProvider";
import { projectPreview, type Project } from "@/content/projects";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import styles from "./ProjectDetail.module.css";

export default function ProjectDetail({ project }: { project: Project }) {
  const { t, locale } = useLocale();
  const reducedMotion = useReducedMotion();
  const preview = projectPreview(project, locale);

  return (
    <article
      className={styles.page}
      data-reduced-motion={reducedMotion ? "true" : undefined}
      aria-labelledby="project-title"
    >
      <div className={styles.topline}>
        <TransitionLink
          className={styles.close}
          href="/#projects"
          aria-label={t("关闭详情并返回作品集", "Close details and return to the portfolio")}
        >
          <span aria-hidden="true">×</span>
        </TransitionLink>
      </div>

      <div className={styles.detail}>
        <figure className={styles.artwork}>
          <img
            className={styles.bookCover}
            src={preview.image}
            width="800"
            height="450"
            alt={preview.title}
          />
        </figure>

        <div className={styles.copy}>
          <h1 className={styles.title} id="project-title">
            {preview.title}
          </h1>
          <p className={styles.description}>{preview.description}</p>
        </div>
      </div>

      <nav className={styles.actionTray} aria-label={t("作品导航", "Portfolio navigation")}>
        <TransitionLink href="/#projects">{t("返回作品集", "Back to portfolio")}</TransitionLink>
      </nav>
    </article>
  );
}
