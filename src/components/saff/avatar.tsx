import { cn } from "@/lib/utils";
import { avatarDataUri } from "@/lib/avatar";

const SIZES = { xs: 28, sm: 36, md: 48, lg: 64, xl: 96 } as const;

export interface AvatarProps {
  seed: string;
  /** Used for alt text. Pass "" when a name must not be exposed (e.g. sponsor views). */
  name: string;
  size?: keyof typeof SIZES;
  /** Emerald ring, e.g. for "you" or a checked-in member. */
  ring?: boolean;
  className?: string;
}

export function Avatar({ seed, name, size = "md", ring = false, className }: AvatarProps) {
  const px = SIZES[size];
  return (
    // DiceBear returns an inline SVG data URI; next/image adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={avatarDataUri(seed)}
      alt={name}
      width={px}
      height={px}
      draggable={false}
      className={cn(
        "shrink-0 rounded-full bg-muted select-none",
        ring && "ring-2 ring-emerald ring-offset-2 ring-offset-background",
        className,
      )}
      style={{ width: px, height: px }}
    />
  );
}

/** Overlapping avatars, e.g. "who's going". */
export function AvatarStack({
  people,
  max = 5,
  size = "sm",
  className,
}: {
  people: { seed: string; name: string }[];
  max?: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className={cn("flex items-center -space-x-2.5", className)}>
      {shown.map((p, i) => (
        <Avatar key={`${p.seed}-${i}`} seed={p.seed} name={p.name} size={size} className="ring-2 ring-background" />
      ))}
      {extra > 0 && (
        <span
          className="grid place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground ring-2 ring-background"
          style={{ width: SIZES[size], height: SIZES[size] }}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
