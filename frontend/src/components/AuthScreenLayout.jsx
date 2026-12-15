import { isCapacitorNative as getIsCapacitorNative } from "../utils/isNativePlatform";
import { cn } from "../lib/utils";

const isNative = getIsCapacitorNative();

/**
 * Shared Login / Sign up shell: centered card column, safe areas, no dock
 * reservation (auth screens are signed-out; glass dock is hidden for guests).
 */
export default function AuthScreenLayout({ children, className }) {
  return (
    <div className="relative isolate min-h-[100dvh] overflow-hidden bg-background">
      {/* Soft depth plane so frosted auth glass has something to refract. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-100 dark:opacity-90"
        style={{
          background:
            "radial-gradient(120% 80% at 50% -10%, color-mix(in srgb, var(--hero-surface-dark, #071c2c) 14%, transparent), transparent 58%), radial-gradient(85% 55% at 100% 110%, color-mix(in srgb, var(--hero-surface-light, #2c3d4c) 16%, transparent), transparent 52%)",
        }}
      />
      <div
        className={cn(
          "mx-auto flex w-full min-w-0 max-w-md flex-col items-center justify-center px-5",
          "min-h-[100dvh]",
          isNative
            ? "pb-[max(2rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top,0px)+4.5rem)]"
            : "pb-20 pt-[calc(6rem+env(safe-area-inset-top,0px))] md:pt-28",
          className,
        )}
      >
        <div className="flex w-full flex-col items-center">{children}</div>
      </div>
    </div>
  );
}
