import type { ProjectSlug } from "./projects";

export const BOARD_SIZE = { width: 1322, height: 1148 } as const;
export const BOARD_MOBILE_SIZE = { width: 400, height: 1086 } as const;
type Placement = { x: number; y: number; w: number };

type BoardItem = Placement & {
  slug: ProjectSlug;
  r: number;
  z: number;
  pin: readonly [number, number];
  mobile: Placement;
} & (
    | { asset: string; assetZh?: string; dimensions: readonly [number, number] }
    | { shape: keyof typeof STICKER_PATHS; image: string; imageZh: string }
  );

export const BOARD_LAYOUT = [
  {
    slug: "self-evolving-code-review",
    x: 130,
    y: 21,
    w: 370,
    r: -4,
    z: 5,
    pin: [73, 9],
    mobile: { x: 22, y: 24, w: 210 },
    asset: "/images/homepage/project-stickers/revo-rounded-v3.webp",
    dimensions: [715, 599],
  },
  {
    slug: "project-dock",
    x: 625,
    y: 54,
    w: 310,
    r: 7,
    z: 3,
    pin: [75, 11],
    mobile: { x: 245, y: 38, w: 132 },
    asset: "/images/homepage/project-stickers/project-dock-v6.webp",
    dimensions: [1200, 728],
  },
  {
    slug: "finsight-ai",
    x: 940,
    y: 137,
    w: 305,
    r: 5,
    z: 3,
    pin: [72, 9],
    mobile: { x: 226, y: 156, w: 148 },
    asset: "/images/homepage/project-stickers/finsight-rounded-v3.webp",
    dimensions: [751, 648],
  },
  {
    slug: "watchcat",
    x: 55,
    y: 341,
    w: 270,
    r: -6,
    z: 4,
    pin: [55, 18],
    mobile: { x: 19, y: 228, w: 137 },
    asset: "/images/homepage/project-stickers/watchcat-en-v1.webp",
    assetZh: "/images/homepage/project-stickers/watchcat-v6.webp",
    dimensions: [1200, 800],
  },
  {
    slug: "humanity-game",
    x: 345,
    y: 365,
    w: 540,
    r: -3,
    z: 6,
    pin: [60, 4],
    mobile: { x: 101, y: 330, w: 262 },
    shape: "faces",
    image: "/images/homepage/projects/humanity-game-en-board-v1.webp",
    imageZh: "/images/homepage/projects/humanity-game-zh-board-v1.webp",
  },
  {
    slug: "offerlens",
    x: 942,
    y: 427,
    w: 302,
    r: 6,
    z: 4,
    pin: [37, 8],
    mobile: { x: 223, y: 522, w: 151 },
    asset: "/images/homepage/project-stickers/offerlens-artistic-en-v2.webp",
    assetZh: "/images/homepage/project-stickers/offerlens-artistic-zh-v2.webp",
    dimensions: [1100, 733],
  },
  {
    slug: "ex-libris-atelier",
    x: 50,
    y: 600,
    w: 350,
    r: 4,
    z: 3,
    pin: [62, 13],
    mobile: { x: 22, y: 599, w: 185 },
    asset: "/images/homepage/project-stickers/ex-libris-v6.webp",
    dimensions: [1200, 800],
  },
  {
    slug: "chat-archify",
    x: 921,
    y: 657,
    w: 330,
    r: -4,
    z: 4,
    pin: [61, 6],
    mobile: { x: 221, y: 704, w: 151 },
    asset: "/images/homepage/project-stickers/chat-archify-oval-en-v3.webp",
    assetZh: "/images/homepage/project-stickers/chat-archify-oval-zh-v3.webp",
    dimensions: [1100, 710],
  },
  {
    slug: "lightroom-style",
    x: 460,
    y: 740,
    w: 415,
    r: 4,
    z: 3,
    pin: [54, 12],
    mobile: { x: 22, y: 787, w: 181 },
    asset: "/images/homepage/project-stickers/lightroom-geometric-en-v2.webp",
    assetZh: "/images/homepage/project-stickers/lightroom-geometric-zh-v2.webp",
    dimensions: [1100, 666],
  },
  {
    slug: "memwave",
    x: 108,
    y: 880,
    w: 350,
    r: -3,
    z: 4,
    pin: [67, 11],
    mobile: { x: 22, y: 937, w: 183 },
    asset: "/images/homepage/project-stickers/memwave-v6.webp",
    dimensions: [1200, 728],
  },
  {
    slug: "watermark-remover",
    x: 884,
    y: 890,
    w: 358,
    r: -4,
    z: 3,
    pin: [65, 7],
    mobile: { x: 217, y: 928, w: 151 },
    asset: "/images/homepage/project-stickers/watermark-remover-woodcut-en-v3.webp",
    assetZh: "/images/homepage/project-stickers/watermark-remover-woodcut-zh-v3.webp",
    dimensions: [1100, 733],
  },
] as const satisfies readonly BoardItem[];

export const STICKER_PATHS = {
  faces:
    "M42 204H476C551 204 572 167 608 124C655 67 713 16 806 12H1092Q1130 12 1161 39L1236 102Q1270 128 1312 100L1423 29Q1447 12 1480 12H1543Q1588 12 1588 61V832Q1588 882 1538 882H1228Q1200 882 1177 867L1148 846Q1130 834 1111 850L1080 876Q1069 886 1047 886H528Q490 886 470 861Q458 844 431 844H52Q12 844 12 803V247Q12 211 42 204Z",
  folder:
    "M63 47H655Q695 47 726 28Q751 12 788 12H1539Q1588 12 1588 64V816Q1588 885 1520 885H243Q207 885 182 862L54 747Q12 709 12 661V110Q12 47 63 47Z",
  balloon:
    "M85 12H1515Q1588 12 1588 86V761Q1588 830 1516 830H590L501 879Q485 887 489 865L497 830H91Q12 830 12 747V93Q12 12 85 12Z",
  print:
    "M56 12H1447Q1480 12 1502 34L1566 98Q1588 120 1588 155V828Q1588 888 1529 888H64Q12 888 12 834V62Q12 12 56 12Z",
  strip:
    "M60 12H1221Q1250 12 1271 35L1301 67Q1320 85 1347 85H1539Q1588 85 1588 139V808Q1588 883 1517 883H222Q185 883 159 859L35 741Q12 719 12 690V64Q12 12 60 12Z",
} as const;

export const BOARD_DECORATIONS = [
  {
    name: "cursor",
    view: "110 45 425 580",
    x: 572,
    y: 252,
    size: 62,
    angle: 9,
  },
  {
    name: "code",
    view: "615 120 600 440",
    x: 146,
    y: 540,
    size: 80,
    angle: -9,
  },
  {
    name: "seal",
    view: "625 635 590 575",
    x: 1165,
    y: 625,
    size: 48,
    angle: 10,
  },
  {
    name: "film",
    view: "55 640 520 575",
    x: 815,
    y: 1040,
    size: 66,
    angle: -8,
  },
] as const;
