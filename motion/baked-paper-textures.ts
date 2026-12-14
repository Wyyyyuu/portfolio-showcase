import { paperTexturePath, paperTextureSizes } from "./paper-format";

function unpackTextures(buffer: ArrayBuffer) {
  const { bend, noise, paper } = paperTextureSizes;
  // RGB bend color + three 16-bit bend channels, then two single-channel maps.
  const expected = bend * bend * 9 + noise * noise + paper * paper;
  if (buffer.byteLength !== expected) throw new Error("Invalid section paper texture size");
  const packed = new Uint8Array(buffer);
  let offset = 0;

  function unpack(size: number, channels: number, halfFloat: boolean) {
    const pixels = size * size;
    const data = halfFloat ? new Uint16Array(pixels * 4) : new Uint8Array(pixels * (channels === 1 ? 1 : 4));
    const stride = data.length / pixels;
    if (stride === 4) data.fill(halfFloat ? 0x3c00 : 255);

    for (let channel = 0; channel < channels; channel++) {
      let index = offset + channel * pixels;
      for (let y = 0; y < size; y++) {
        let value = 0;
        for (let x = 0; x < size; x++, index++) {
          const delta = packed[index] + (halfFloat ? packed[index + pixels * channels] * 256 : 0);
          value = (value + delta) & (halfFloat ? 65535 : 255);
          data[(y * size + x) * stride + channel] = value;
        }
      }
    }
    offset += pixels * channels * (halfFloat ? 2 : 1);
    return data;
  }

  return {
    bendColor: unpack(bend, 3, false) as Uint8Array,
    bendData: unpack(bend, 3, true) as Uint16Array,
    noise: unpack(noise, 1, false) as Uint8Array,
    paper: unpack(paper, 1, false) as Uint8Array,
  };
}

async function fetchTextures() {
  const response = await fetch(paperTexturePath);
  if (!response.ok || !response.body) throw new Error("Unable to load section paper textures");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return unpackTextures(await new Response(stream).arrayBuffer());
}

let decodedTextures: ReturnType<typeof fetchTextures> | undefined;

export function prepareBakedPaperTextures() {
  decodedTextures ??= fetchTextures().catch(error => {
    decodedTextures = undefined;
    throw error;
  });
  return decodedTextures;
}
