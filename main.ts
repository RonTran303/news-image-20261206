// Entry program for the make.fun news-image-20261206 bounty.
//
// The broadsheet picture itself lives in this repository as entry.png.
// This program only carries that picture to the output folder, after
// checking it against the contest limits, so every run produces the
// exact same bytes.
//
// Run with:  node main.ts
// The picture lands at $MAKEFUN_OUTPUT_DIR/entry.png, or at
// /output/entry.png when that variable is not set.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

const repoDir = dirname(fileURLToPath(import.meta.url));
const source = join(repoDir, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

const bytes = readFileSync(source);

if (bytes.length > MAX_BYTES) {
  throw new Error(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} limit`);
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) {
  throw new Error("entry.png does not start with the PNG magic bytes");
}

// The IHDR chunk follows the magic: 4 bytes length, 4 bytes "IHDR",
// then width and height as big-endian 32-bit numbers.
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width > MAX_SIDE || height > MAX_SIDE) {
  throw new Error(`entry.png is ${width}x${height}, over the ${MAX_SIDE}x${MAX_SIDE} limit`);
}

// The file must end with the IEND chunk, so the picture is whole:
// the last 12 bytes are its length (0), the letters IEND, and its CRC.
const tail = bytes.subarray(bytes.length - 12);
if (tail.readUInt32BE(0) !== 0 || tail.subarray(4, 8).toString("ascii") !== "IEND") {
  throw new Error("entry.png does not end with a proper IEND chunk");
}

mkdirSync(outDir, { recursive: true });
writeFileSync(target, bytes);

const digest = createHash("sha256").update(bytes).digest("hex");
console.log(`wrote ${target}: ${bytes.length} bytes, ${width}x${height}, sha256 ${digest}`);
