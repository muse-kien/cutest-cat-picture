// Tests for "Leaf Umbrella Kitten" (Cutest Cat Picture Showdown).
// Runs main.ts (which validates assets/entry.jpg and copies it to
// /output/entry.png) and checks the output exists, is byte-identical to
// the committed image, is 1024x1024, and is <= 1 MiB, with the expected
// sha256. Modeled on cutest-dog-picture/test.mjs; main.ts here always
// writes to /output (no MAKEFUN_OUTPUT_DIR override).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const IMAGE_SHA256 = "3e90eb82c70b834334960ecf2d0e2b0fbce921f936f1e097ded9f7332f3364bf";
const IMAGE_BYTES = 266809;
const MAX_BYTES = 1048576;

let passed = 0;
function check(name, ok, detail = "") {
  if (!ok) throw new Error(`FAIL: ${name} ${detail}`);
  passed++;
  console.log(`PASS: ${name}`);
}

const repo = new URL(".", import.meta.url).pathname;
const src = readFileSync(join(repo, "assets", "entry.jpg"));
check("committed image sha256 matches", createHash("sha256").update(src).digest("hex") === IMAGE_SHA256);
check("committed image byte size", src.length === IMAGE_BYTES, `got ${src.length}`);
// JPEG magic bytes FF D8 FF
check("committed image is a JPEG", src[0] === 0xff && src[1] === 0xd8 && src[2] === 0xff);
// SOF0/SOF2 segment carries width/height: scan markers for 1024x1024.
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const h = buf.readUInt16BE(i + 5);
      const w = buf.readUInt16BE(i + 7);
      return [w, h];
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  return null;
}
const dims = jpegSize(src);
check("committed image is 1024x1024", dims !== null && dims[0] === 1024 && dims[1] === 1024, `got ${dims}`);

function runMain() {
  execFileSync("node", ["main.ts"], { cwd: repo, stdio: "pipe" });
  const outPath = "/output/entry.png";
  if (!existsSync(outPath)) throw new Error("FAIL: /output/entry.png was not written");
  return readFileSync(outPath);
}

const out1 = runMain();
check("/output/entry.png exists after run", existsSync("/output/entry.png"));
check("run 1: output byte-identical to committed image", out1.equals(src));
check("run 1: output is 1024x1024", (() => { const d = jpegSize(out1); return d !== null && d[0] === 1024 && d[1] === 1024; })());
check("run 1: output <= 1 MiB", out1.length <= MAX_BYTES, `got ${out1.length}`);
check("run 1: output sha256 matches", createHash("sha256").update(out1).digest("hex") === IMAGE_SHA256);

const out2 = runMain();
check("run 2: output stable across runs", out2.equals(out1));

console.log(`\n${passed} checks passed`);
