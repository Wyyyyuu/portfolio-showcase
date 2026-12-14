import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PROJECTS } from "../content/projects.ts";
import { CONTACT_DETAILS } from "../content/contact.ts";
import { BOARD_LAYOUT } from "../content/project-board-layout.ts";
import { HERO_PRIMARY_TEXTURES, HERO_TEXTURE_PACK } from "../motion/hero-assets.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const problems = [];
const checks = [
  ["contact address", /[\w.+-]+@(?!example\.invalid\b)[\w.-]+\.[a-z]{2,}/i],
  ["phone number", /(?<!\d)1[3-9]\d{9}(?!\d)/],
  ["local path", /[a-z]:[\\/](?:users|codex)[\\/]|\/(?:Users|home)\/[\w.-]+\//i],
  ["contact link or share token", /(?:mailto|tel):|xsec_token=|github\.com\/|xiaohongshu\.com\//i],
  ["credential", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-)[a-z0-9_-]{24,}/i],
];

for (const directory of ["app", "components", "content", "motion", "public", "assets"]) {
  const base = join(root, directory);
  for (const entry of await readdir(base, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    const name = relative(root, path);
    if (entry.isSymbolicLink() || /^(?:\.|resume|wechat-original)|\.(?:pdf|docx?|pem|key|log|zip)$/i.test(entry.name)) {
      problems.push(name + " (review file before publishing)");
      continue;
    }
    if (!entry.isFile() || !/\.(?:tsx?|mjs|css|json|svg)$/i.test(name)) continue;
    const source = await readFile(path, "utf8");
    const text = entry.name === "navigation-query.test.mjs" ? source.replaceAll("mailto:hello@example.com", "") : source;
    for (const [label, pattern] of checks) {
      if (pattern.test(text)) problems.push(name + " (" + label + ")");
    }
  }
}

if (CONTACT_DETAILS.email !== "hello@example.invalid" ||
    CONTACT_DETAILS.wechat !== "demo-handle" ||
    CONTACT_DETAILS.github !== "example-profile" ||
    CONTACT_DETAILS.wechatQr !== "/images/contact/demo-qr.webp") {
  problems.push("Review the contact placeholders in content/contact.ts");
}

for (const [slug, project] of Object.entries(PROJECTS)) {
  if (Object.keys(project).some(key => !["image", "imageZh", "number"].includes(key))) {
    problems.push("Unexpected project metadata in " + slug);
  }
}
for (const { slug } of BOARD_LAYOUT) {
  assert.ok(Object.hasOwn(PROJECTS, slug), "Unknown board entry: " + slug);
}

// A stale pack may otherwise ship a previous portrait even after replacing the source files.
const pack = await readFile(join(root, "public", HERO_TEXTURE_PACK));
const headerEnd = 4 + pack.readUInt32LE(0);
const entries = JSON.parse(pack.toString("utf8", 4, headerEnd));
assert.equal(entries.length, HERO_PRIMARY_TEXTURES.length);
let offset = headerEnd;
for (const [index, { src }] of HERO_PRIMARY_TEXTURES.entries()) {
  const image = await readFile(join(root, "public", src));
  const [name, length] = entries[index];
  if (name !== src || !image.equals(pack.subarray(offset, offset + length))) {
    problems.push("Outdated hero image pack. Run npm run pack:hero.");
    break;
  }
  offset += length;
}
if (offset !== pack.length) problems.push("Unexpected texture pack content.");

if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Public demo checks passed. Review visible artwork and metadata separately.");
}
