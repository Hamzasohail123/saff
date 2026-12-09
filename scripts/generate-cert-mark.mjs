// Renders the Amiri "صف" mark for the Eid certificate once, with real Arabic shaping
// (sharp uses Pango + HarfBuzz). Satori, behind next/og, can't read Amiri's GSUB tables.
// Run: node scripts/generate-cert-mark.mjs
import sharp from "sharp";

const out = "assets/cert-mark.png";
await sharp({
  text: {
    text: '<span foreground="#FACC15">صف</span>',
    font: "Amiri Bold 200",
    fontfile: "assets/fonts/Amiri-Bold.ttf",
    rgba: true,
    dpi: 144,
  },
})
  .png()
  .toFile(out);
const meta = await sharp(out).metadata();
console.log(`${out}: ${meta.width}x${meta.height}`);
