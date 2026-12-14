import { createRequire } from "node:module";
import { copyFile, mkdtemp, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { paperTextureSizes, paperTexturePath } from "../motion/paper-format.ts";

const textureRoot = new URL("../assets/paper/", import.meta.url);

// Three ships the Basis wrapper as CommonJS inside an ESM package.
// Load its original bytes with a .cjs extension, outside the public directory.
async function loadBasis() {
  const require = createRequire(import.meta.url);
  const directory = await mkdtemp(join(tmpdir(), "paper-basis-"));
  const wrapper = join(directory, "basis.cjs");
  try {
    const source = require.resolve("three/examples/jsm/libs/basis/basis_transcoder.js");
    const wasm = require.resolve("three/examples/jsm/libs/basis/basis_transcoder.wasm");
    await copyFile(source, wrapper);
    return await require(wrapper)({ wasmBinary: await readFile(wasm) });
  } finally {
    await unlink(wrapper).catch(error => { if (error.code !== "ENOENT") throw error; });
    await rmdir(directory);
  }
}

const basis = await loadBasis();
basis.initializeBasis();

async function decodeKtx(name) {
  const file = new basis.KTX2File(new Uint8Array(await readFile(new URL(name, textureRoot))));
  try {
    if (!file.startTranscoding()) throw new Error("Could not start transcoding " + name);
    const rgba32 = 13;
    const data = new Uint8Array(file.getImageTranscodedSizeInBytes(0, 0, 0, rgba32));
    if (!file.transcodeImage(data, 0, 0, 0, rgba32, 0, -1, -1)) throw new Error("Could not decode " + name);
    return { data, width: file.getWidth() };
  } finally {
    file.close();
    file.delete();
  }
}

const { bend: bendSize, noise: noiseSize, paper: paperSize } = paperTextureSizes;
const exr = await readFile(new URL("bend-data-new-09.exr", textureRoot));
const bendData = new EXRLoader().parse(exr.buffer.slice(exr.byteOffset, exr.byteOffset + exr.byteLength));
const bendColor = await decodeKtx("bend-color-new-10.ktx2");
const paper = await decodeKtx("paper-02.ktx2");
const { data: noise, info } = await sharp(await readFile(new URL("noise-01.webp", textureRoot)))
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });

// Store only the channels the shader reads. Predict each row independently so gzip
// can exploit the smooth bend coordinates while keeping their original half-float bits.
function pack({ data, width }, size, channels, flipY = false) {
  const bytes = data.BYTES_PER_ELEMENT;
  const result = Buffer.alloc(size * size * channels * bytes);
  for (let channel = 0; channel < channels; channel++) {
    for (let y = 0; y < size; y++) {
      const sourceY = Math.floor((y + 0.5) * width / size);
      const row = (flipY ? width - 1 - sourceY : sourceY) * width;
      let previous = 0;
      for (let x = 0; x < size; x++) {
        const sourceX = Math.floor((x + 0.5) * width / size);
        const value = data[(row + sourceX) * 4 + channel];
        const index = (channel * size + y) * size + x;
        const delta = value - previous;
        if (bytes === 2) {
          result[index] = delta & 255;
          result[index + size * size * channels] = (delta >> 8) & 255;
        } else {
          result[index] = delta & 255;
        }
        previous = value;
      }
    }
  }
  return result;
}

const payload = gzipSync(Buffer.concat([
  pack(bendColor, bendSize, 3),
  pack(bendData, bendSize, 3),
  pack({ data: noise, width: info.width }, noiseSize, 1, true),
  pack(paper, paperSize, 1),
]), { level: 9 });
const output = new URL("../public" + paperTexturePath, import.meta.url);
await writeFile(output, payload);
console.log("Packed section paper texture bytes:", payload.length);
