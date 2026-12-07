// news-image-20261206 — final full-day edition.
//
// The finished broadsheet is stored in this repo as entry.png. All this
// program does is hand that file to the grading sandbox, unchanged, at
// the place the contest expects it — $MAKEFUN_OUTPUT_DIR/entry.png, or
// /output/entry.png when the variable is absent — after proving the file
// still satisfies the contest's own limits. Nothing is drawn here and
// nothing is random, so two runs always produce the same bytes.
//
//   node main.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Contest limits, from the bounty rules: at most one mebibyte, and no
// side longer than 1024 pixels.
const BYTE_LIMIT = 1024 * 1024;
const SIDE_LIMIT = 1024;

// A PNG starts with these eight bytes; anything else is not a PNG.
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const here = dirname(fileURLToPath(import.meta.url));
const picture = readFileSync(join(here, "entry.png"));

function fail(message) {
  throw new Error(`entry.png rejected: ${message}`);
}

// The shortest possible valid PNG is the 8-byte signature, a 25-byte
// IHDR chunk and a 12-byte IEND chunk. Anything shorter is truncated,
// and reading its header offsets would fail with a confusing error.
if (picture.length < 45) {
  fail(`file is only ${picture.length} bytes, too short to be a whole PNG`);
}

if (picture.length > BYTE_LIMIT) {
  fail(`file is ${picture.length} bytes, over the ${BYTE_LIMIT} limit`);
}

if (!picture.subarray(0, 8).equals(PNG_SIGNATURE)) {
  fail("file does not start with the PNG signature");
}

// The first chunk of a PNG is IHDR: 4 bytes of length, the letters
// "IHDR", then 13 bytes of header data, starting with the width and
// height as big-endian 32-bit numbers at offsets 16 and 20.
const firstChunkLength = picture.readUInt32BE(8);
const firstChunkType = picture.subarray(12, 16).toString("ascii");
if (firstChunkType !== "IHDR" || firstChunkLength !== 13) {
  fail(`first chunk is ${firstChunkType} (${firstChunkLength} bytes), not a 13-byte IHDR`);
}
const width = picture.readUInt32BE(16);
const height = picture.readUInt32BE(20);
if (width > SIDE_LIMIT || height > SIDE_LIMIT) {
  fail(`picture is ${width}x${height}, over the ${SIDE_LIMIT}x${SIDE_LIMIT} limit`);
}

// A well-formed PNG ends with the IEND chunk: a zero length, the
// letters IEND, and a CRC — twelve bytes in all.
const tail = picture.subarray(picture.length - 12);
if (tail.readUInt32BE(0) !== 0 || tail.subarray(4, 8).toString("ascii") !== "IEND") {
  fail("file does not end with a proper IEND chunk");
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const destination = join(outDir, "entry.png");
writeFileSync(destination, picture);

const sha = createHash("sha256").update(picture).digest("hex");
console.log(`wrote ${destination}: ${picture.length} bytes, ${width}x${height}, sha256 ${sha}`);
