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
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(110% 70% at 50% -5%, color-mix(in srgb, var(--hero-surface-light, #2c3d4c) 34%, transparent), transparent 62%), radial-gradient(90% 55% at 0% 100%, color-mix(in srgb, var(--hero-surface-dark, #071c2c) 22%, transparent), transparent 55%), radial-gradient(70% 45% at 100% 80%, color-mix(in srgb, var(--hero-surface-light, #2c3d4c) 18%, transparent), transparent 50%)",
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
