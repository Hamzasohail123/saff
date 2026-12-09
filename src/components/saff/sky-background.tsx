import { cn } from "@/lib/utils";

/**
 * The "Night to Dawn" sky: gradient for the current prayer (body[data-prayer])
 * fading into the page background, plus a star layer that shows at Isha.
 * Sits behind the top of the page and scrolls with it, so text below the
 * horizon is always on the plain background.
 */
export function SkyBackground({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] overflow-hidden", className)}>
      <div className="bg-sky absolute inset-0 transition-[background] duration-1000" />
      <div className="sky-stars absolute inset-0 animate-twinkle" />
      <div className="sky-stars absolute inset-0 scale-x-[-1] translate-y-6 animate-twinkle [animation-delay:1.6s]" />
      {/* Soft glow from the accent colour, like light on the horizon */}
      <div
        className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-30 blur-3xl"
        style={{ background: "var(--sky-accent)" }}
      />
      {/* Midnight scrim over the gradient and the glow, so text on bright skies passes AA */}
      <div className="sky-scrim absolute inset-0" />
    </div>
  );
}
