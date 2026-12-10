import { cn } from "@/lib/utils";

export interface NiyyahLineProps {
  arabic?: string;
  english: string;
  source?: { label: string; href?: string };
  className?: string;
}

/** A short intention reminder: Arabic in Amiri, English below, with its source. */
export function NiyyahLine({ arabic, english, source, className }: NiyyahLineProps) {
  return (
    <figure className={cn("space-y-2 text-center", className)}>
      {arabic && (
        <p lang="ar" dir="rtl" className="font-arabic text-2xl leading-relaxed text-gold">
          {arabic}
        </p>
      )}
      <blockquote className="text-sm leading-relaxed text-foreground">“{english}”</blockquote>
      {source && (
        <figcaption className="text-xs text-muted-foreground">
          {source.href ? (
            <a href={source.href} target="_blank" rel="noopener noreferrer" data-tap-exempt className="underline underline-offset-2 hover:text-foreground">
              {source.label}
            </a>
          ) : (
            source.label
          )}
        </figcaption>
      )}
    </figure>
  );
}
