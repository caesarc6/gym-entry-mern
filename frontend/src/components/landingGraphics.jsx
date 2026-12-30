import { landingDarkPill } from "../lib/homeLandingDarkTheme";
import { cn } from "../lib/utils";

const pillClass = cn(
  "relative flex h-8 items-center rounded-full border border-border bg-muted px-3 shadow-soft ring-0",
  landingDarkPill,
);

/** Homepage icon chip used on feature cards and signed-in lists. */
export function IconPill({ children, className }) {
  return (
    <div className={cn(pillClass, className)}>
      <span className="text-foreground [&_svg]:size-3.5">{children}</span>
    </div>
  );
}

/** Concentric rings from the homepage “Progress you can feel” card. */
export function ProgressRings({ className }) {
  return (
    <div aria-hidden className={cn("relative h-44", className)}>
      <div className="bg-foreground/15 absolute inset-0 mx-auto w-px" />
      <div className="border-border/70 absolute -inset-x-16 top-6 aspect-square rounded-full border" />
      <div className="border-primary/50 absolute -inset-x-16 top-6 aspect-square rounded-full border bg-primary/5" />
      <div className="border-border/70 absolute -inset-x-8 top-24 aspect-square rounded-full border" />
      <div className="absolute -inset-x-8 top-24 aspect-square rounded-full border border-lime-500/60" />
    </div>
  );
}

/** Hairline tick graph from the homepage “Simple by design” card. */
export function TickBars({ className, count = 28 }) {
  return (
    <div aria-hidden className={cn("flex h-44 justify-between pb-6 pt-12", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={cn(
            "h-full w-px shrink-0",
            [4, 9, 14, 19, 24].includes(i) ? "!bg-primary" : "bg-foreground/15",
          )}
        />
      ))}
    </div>
  );
}

/** Homepage product-preview tile: icon, title, supporting line. */
export function PreviewTile({ icon, title, detail, className }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-continuous border border-border/80 bg-card p-4 shadow-soft",
        className,
      )}
    >
      {icon}
      <div className="min-w-0">
        <div className="font-medium text-foreground">{title}</div>
        {detail ? (
          <div className="text-sm text-muted-foreground">{detail}</div>
        ) : null}
      </div>
    </div>
  );
}
