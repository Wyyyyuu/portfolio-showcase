export type Project = {
  number: string;
  image: string;
  imageZh?: string;
};

// The keys keep existing bookmarks valid. The board and legacy pages share this public data.
export const PROJECTS = {
  "self-evolving-code-review": {
    number: "01",
    image: "/images/homepage/project-stickers/revo-rounded-v3.webp",
  },
  "project-dock": {
    number: "02",
    image: "/images/homepage/projects/project-dock.webp",
  },
  "finsight-ai": {
    number: "03",
    image: "/images/homepage/project-stickers/finsight-rounded-v3.webp",
  },
  "watchcat": {
    number: "04",
    image: "/images/homepage/projects/watchcat-en.webp",
    imageZh: "/images/homepage/projects/watchcat-zh.webp",
  },
  "humanity-game": {
    number: "05",
    image: "/images/homepage/projects/humanity-game-en.webp",
    imageZh: "/images/homepage/projects/humanity-game-zh.webp",
  },
  "offerlens": {
    number: "06",
    image: "/images/homepage/project-stickers/offerlens-artistic-en-v2.webp",
    imageZh: "/images/homepage/project-stickers/offerlens-artistic-zh-v2.webp",
  },
  "ex-libris-atelier": {
    number: "07",
    image: "/images/homepage/projects/ex-libris-atelier.webp",
  },
  "chat-archify": {
    number: "08",
    image: "/images/homepage/project-stickers/chat-archify-oval-en-v3.webp",
    imageZh: "/images/homepage/project-stickers/chat-archify-oval-zh-v3.webp",
  },
  "lightroom-style": {
    number: "09",
    image: "/images/homepage/project-stickers/lightroom-geometric-en-v2.webp",
    imageZh: "/images/homepage/project-stickers/lightroom-geometric-zh-v2.webp",
  },
  "memwave": {
    number: "10",
    image: "/images/homepage/projects/memwave-en.webp",
    imageZh: "/images/homepage/projects/memwave-zh.webp",
  },
  "watermark-remover": {
    number: "11",
    image: "/images/homepage/project-stickers/watermark-remover-woodcut-en-v3.webp",
    imageZh: "/images/homepage/project-stickers/watermark-remover-woodcut-zh-v3.webp",
  },
  "momo": {
    number: "12",
    image: "/images/homepage/project-stickers/momo-v1.webp",
  },
} as const satisfies Record<string, Project>;

export type ProjectSlug = keyof typeof PROJECTS;

export function getProject(slug: string): Project | undefined {
  if (!Object.hasOwn(PROJECTS, slug)) return undefined;
  return PROJECTS[slug as ProjectSlug];
}

export function projectPreview(project: Project, locale: "zh" | "en") {
  const chinese = locale === "zh";
  return {
    image: chinese && project.imageZh ? project.imageZh : project.image,
    title: (chinese ? "示例作品 " : "Sample project ") + project.number,
    description: chinese ? "项目介绍待补充。" : "Project description coming soon.",
  };
}
