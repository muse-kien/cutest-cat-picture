// Leaf Umbrella Kitten — Cutest Cat Picture Showdown
// Entrypoint: copies the AI-generated entry picture into /output/entry.png
// and validates it against the competition gate (1024x1024, <= 1 MiB,
// whole PNG or JPEG) before the judge ever sees it.
//
// The picture itself is assets/entry.jpg: a plush apricot-and-cream
// British Shorthair kitten, dry and cozy on a mossy garden step beneath
// one giant rain-beaded leaf, reaching one velvety paw toward a single
// warm-lit raindrop dangling from the leaf's edge. Warm porch-lantern
// gold against cool twilight blue, golden bokeh in the far distance.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(HERE, "assets", "entry.jpg");
const OUTPUT_DIR = "/output";
const OUTPUT = join(OUTPUT_DIR, "entry.png");

function fail(message: string): never {
  console.error(`leaf-umbrella-kitten: ${message}`);
  process.exit(1);
}

// Read the JPEG dimensions straight out of the file's SOF marker so the
// program can prove the picture is 1024x1024 without any dependency.
function jpegDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    fail("entry image is not a JPEG (missing SOI marker)");
  }
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) fail("entry image has a corrupt JPEG marker stream");
    const marker = buf[offset + 1];
    if (marker === 0xd9) break; // EOI
    if (marker === 0xda) break; // SOS: image data follows, no SOF after this
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + length;
  }
  fail("entry image has no JPEG start-of-frame marker");
}

function main(): void {
  if (!existsSync(SOURCE)) fail(`entry image missing: ${SOURCE}`);
  const bytes = readFileSync(SOURCE);
  const { width, height } = jpegDimensions(bytes);
  console.log(`leaf-umbrella-kitten: source ${width}x${height}, ${bytes.length} bytes`);
  if (width !== 1024 || height !== 1024) {
    fail(`entry image must be 1024x1024, got ${width}x${height}`);
  }
  if (bytes.length > 1_048_576) {
    fail(`entry image must be at most 1 MiB, got ${bytes.length} bytes`);
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyFileSync(SOURCE, OUTPUT);
  // Re-read what was written and confirm the output file is intact.
  const written = readFileSync(OUTPUT);
  if (!written.equals(bytes)) fail("output file differs from the source image");
  const { width: outWidth, height: outHeight } = jpegDimensions(written);
  const digest = createHash("sha256").update(written).digest("hex");
  console.log(`leaf-umbrella-kitten: wrote ${OUTPUT} (${outWidth}x${outHeight}, ${written.length} bytes, sha256 ${digest})`);
}

main();
