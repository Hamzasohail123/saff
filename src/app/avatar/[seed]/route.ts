import { avatarSvg } from "@/lib/avatar";

/**
 * DiceBear avatars as cacheable SVGs (`/avatar/<seed>.svg`), so the avatar library
 * never ships to the browser. A seed always draws the same face, so it caches forever.
 */
export async function GET(_req: Request, ctx: RouteContext<"/avatar/[seed]">) {
  const { seed } = await ctx.params;
  const clean = decodeURIComponent(seed).replace(/\.svg$/, "").slice(0, 64);
  return new Response(avatarSvg(clean), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
