// Render PWA icons from public/icons/icon.svg. Run once: `npm run icons`; the PNGs are committed.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const dir = fileURLToPath(new URL("../public/icons/", import.meta.url));
const svg = await readFile(`${dir}icon.svg`);
const MIDNIGHT = "#0B1120";

const render = (size) => sharp(svg, { density: Math.ceil((72 * size) / 512) * 2 }).resize(size, size);

// "any" purpose icons
await render(192).png().toFile(`${dir}icon-192.png`);
await render(512).png().toFile(`${dir}icon-512.png`);
await render(180).png().toFile(`${dir}apple-touch-icon.png`);

// Maskable: artwork shrunk to the 80% safe zone on a full-bleed midnight square
// (the backdrop repeats the icon's own sky gradient, so no seam shows at the edge)
const inner = await render(410).png().toBuffer();
const backdrop = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#020617"/><stop offset="0.6" stop-color="${MIDNIGHT}"/><stop offset="1" stop-color="#1E3A8A"/>` +
    `</linearGradient></defs><rect width="512" height="512" fill="url(#g)"/></svg>`,
);
await sharp(backdrop)
  .composite([{ input: inner, gravity: "centre" }])
  .png()
  .toFile(`${dir}maskable-512.png`);

console.log("Icons written to public/icons/");
