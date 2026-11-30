// Leaf Umbrella Kitten — "Cutest Cat Picture Showdown" entry
//
// Validates the competition picture (assets/entry.jpg) and copies it to
// /output/entry.png. The picture must be exactly 1024x1024 pixels and no
// larger than 1,048,576 bytes. Dimensions are proven by parsing the JPEG
// Start-of-Frame markers in the file itself, not by trusting a filename
// or an image header the author typed in.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ENTRY_NAME = "Leaf Umbrella Kitten";
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1_048_576;

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "assets", "entry.jpg");
const outputDir = "/output";
const outputPath = join(outputDir, "entry.png");

function fail(message) {
  console.error(`[${ENTRY_NAME}] ERROR: ${message}`);
  process.exit(1);
}

// Scan a JPEG buffer for its SOF0/SOF1/SOF2 marker and return [width, height].
// Walks segment by segment; stops at SOS (start of scan) or EOI so the
// entropy-coded scan data is never mistaken for a marker.
function jpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    fail("input is not a JPEG (missing SOI marker)");
  }
  let offset = 2;
  while (offset + 3 < buf.length) {
    if (buf[offset] !== 0xff) {
      fail(`bad JPEG marker at offset ${offset}`);
    }
    const marker = buf[offset + 1];
    // 0xDA = SOS, 0xD9 = EOI: no more segments after these.
    if (marker === 0xda || marker === 0xd9) {
      fail("no SOF marker found before scan data");
    }
    // Standalone markers have no length field; skip them.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buf.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buf.length) {
      fail(`truncated JPEG segment at offset ${offset}`);
    }
    // SOF0 (baseline), SOF1 (extended), SOF2 (progressive) carry dimensions.
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return [width, height];
    }
    offset += 2 + length;
  }
  fail("no SOF marker found");
}

const sourceBytes = readFileSync(sourcePath);
const sourceSize = statSync(sourcePath).size;
if (sourceSize > MAX_BYTES) {
  fail(`entry.jpg is ${sourceSize} bytes, over the ${MAX_BYTES} byte limit`);
}
if (sourceBytes.length !== sourceSize) {
  fail("could not read the whole input file");
}

const [width, height] = jpegDimensions(sourceBytes);
console.log(`[${ENTRY_NAME}] entry.jpg: ${width}x${height}, ${sourceSize} bytes`);
if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
  fail(`entry.jpg must be ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}, got ${width}x${height}`);
}

if (!existsSync(outputDir)) {
  mkdirSync(outputDir, { recursive: true });
}
copyFileSync(sourcePath, outputPath);

// Re-read the written output and prove it matches the source byte for byte,
// then return its sha256 so the caller can log it. A mismatch means the
// copy on disk is not the picture that was validated.
function validateOutput(path, expected) {
  const written = readFileSync(path);
  if (!written.equals(expected)) {
    fail("written output differs from entry.jpg");
  }
  return createHash("sha256").update(written).digest("hex");
}

const sha256 = validateOutput(outputPath, sourceBytes);
console.log(`[${ENTRY_NAME}] wrote ${outputPath}: ${width}x${height}, ${sourceBytes.length} bytes`);
console.log(`[${ENTRY_NAME}] sha256: ${sha256}`);
console.log(`[${ENTRY_NAME}] OK — ${ENTRY_NAME} is ready for the showdown.`);
