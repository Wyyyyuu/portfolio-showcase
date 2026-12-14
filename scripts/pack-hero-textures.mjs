import { readFile, writeFile } from "node:fs/promises";
import { HERO_PRIMARY_TEXTURES, HERO_TEXTURE_PACK } from "../motion/hero-assets.ts";

const inPublic = (name) => new URL(`../public${name}`, import.meta.url);
const assets = await Promise.all(HERO_PRIMARY_TEXTURES.map(({ src }) => readFile(inPublic(src))));
const header = Buffer.from(JSON.stringify(assets.map((data, index) => [HERO_PRIMARY_TEXTURES[index].src, data.length])));
const length = Buffer.alloc(4);
length.writeUInt32LE(header.length);
const pack = Buffer.concat([length, header, ...assets]);
await writeFile(inPublic(HERO_TEXTURE_PACK), pack);
console.log(`${HERO_TEXTURE_PACK} ${pack.length} bytes`);
