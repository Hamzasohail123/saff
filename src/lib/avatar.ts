import { createAvatar } from "@dicebear/core";
import { notionists } from "@dicebear/collection";

/** Soft backgrounds that read well on midnight and on white. */
const BACKGROUNDS = ["c7f9e5", "fde68a", "bae6fd", "fbcfe8", "ddd6fe", "fed7aa"];

const cache = new Map<string, string>();

/** DiceBear "notionists" avatar for a seed, as SVG markup (server only). No photos of minors, ever. */
export function avatarSvg(seed: string): string {
  const key = seed || "saff";
  const hit = cache.get(key);
  if (hit) return hit;
  const svg = createAvatar(notionists, {
    seed: key,
    backgroundColor: BACKGROUNDS,
    backgroundType: ["solid"],
    radius: 50,
  }).toString();
  if (cache.size > 500) cache.clear();
  cache.set(key, svg);
  return svg;
}

/** A fresh random seed for the "reroll" button. */
export function randomAvatarSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}
