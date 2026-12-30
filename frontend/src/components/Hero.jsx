import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "./ui/button";
import { Activity, BarChart3, Rss } from "lucide-react";
import { LiquidBlob } from "@/components/ui/liquid-blob";
import { HERO_OUTLINE_CTA_BUTTON_CLASSNAME } from "../lib/heroCtaButtonClasses";
import { cn } from "../lib/utils";
import { useTheme } from "../contexts/ThemeContext";

/** Blobs stay in the workflow slate family (near card/hero tokens), not a loud blue. */
const HERO_BLOB_LIGHT = { primary: "#2a3440", secondary: "#8b9aab", opacity: 0.4, blur: 88 };
const HERO_BLOB_DARK = { primary: "#0e131c", secondary: "#1a2433", opacity: 0.35, blur: 72 };

const GUEST_PREVIEW = [
  {
    Icon: Activity,
    label: "Log",
    detail: "Capture sets the moment you finish them.",
  },
  {
    Icon: BarChart3,
    label: "Progress",
    detail: "Trends that stay readable week to week.",
  },
  {
    Icon: Rss,
    label: "Feed",
    detail: "Your crew’s sessions in one quiet stream.",
  },
];

const HERO_PRIMARY_CTA =
  "eg-pressable h-12 rounded-continuous bg-zinc-900 px-6 text-sm font-semibold tracking-eg text-zinc-50 shadow-soft hover:bg-zinc-800 dark:bg-[#d5dde6] dark:text-[#071c2c] dark:hover:bg-[#e8eef4]";

export const Hero = ({ appGuestMarketing = false }) => {
  const [blobSize, setBlobSize] = useState(420);
  const { isDark } = useTheme();
  const blob = isDark ? HERO_BLOB_DARK : HERO_BLOB_LIGHT;

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      setBlobSize(w < 640 ? 320 : w < 1024 ? 400 : 480);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <section className="landing-page w-full min-w-0 bg-background">
      <div
        className={cn(
          "mx-auto w-full max-w-6xl",
          appGuestMarketing
            ? "px-4 pb-4 pt-3 sm:px-6"
            : "px-4 pb-2 pt-[5.75rem] sm:px-6 md:pt-28",
        )}
      >
        <div
          className={cn(
            "relative isolate overflow-hidden rounded-continuous bg-[var(--hero-surface-light,#3a4552)] shadow-raised dark:bg-[var(--hero-surface-dark,#121721)]",
            appGuestMarketing
              ? "min-h-[calc(100dvh-7.25rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))]"
              : "min-h-[28rem] sm:min-h-[32rem]",
          )}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          >
            <div className="absolute inset-0 bg-[var(--hero-surface-light,#3a4552)] dark:bg-[var(--hero-surface-dark,#121721)]">
              <LiquidBlob
                className="pointer-events-none"
                interactive={false}
                color={blob.primary}
                secondaryColor={blob.secondary}
                size={blobSize}
                blur={blob.blur}
                opacity={blob.opacity}
                speed={10}
              />
            </div>
          </div>

          <div
            className={cn(
              "relative z-10 flex flex-col justify-center",
              appGuestMarketing
                ? "min-h-[calc(100dvh-7.25rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] px-6 py-10"
                : "min-h-[28rem] px-6 py-14 sm:min-h-[32rem] sm:px-10 sm:py-16",
            )}
          >
            <div
              className={cn(
                "mx-auto text-center",
                appGuestMarketing ? "max-w-lg" : "max-w-xl",
              )}
            >
              {appGuestMarketing ? (
                <p className="font-sans text-2xl font-semibold tracking-display text-white sm:text-3xl">
                  Ethereal Gains
                </p>
              ) : null}
              <h1
                className={cn(
                  "text-balance font-sans font-medium tracking-display text-white",
                  appGuestMarketing
                    ? "mt-4 text-2xl sm:text-3xl"
                    : "text-[1.85rem] leading-tight sm:text-4xl",
                )}
              >
                {appGuestMarketing
                  ? "Training, progress, and your crew — after you join."
                  : "Train with clarity. Progress with purpose."}
              </h1>
              <p className="mt-4 text-balance text-sm leading-relaxed tracking-eg text-zinc-200/95 sm:text-base">
                {appGuestMarketing
                  ? "Create an account to log sessions, read honest trends, and follow people you lift with."
                  : "Log workouts, dig into analytics, and stay connected with your crew. Built for momentum without the noise."}
              </p>

              {appGuestMarketing ? (
                <ul
                  className="mx-auto mt-8 max-w-sm space-y-3 text-left"
                  aria-label="What you get after creating an account"
                >
                  {GUEST_PREVIEW.map(({ Icon, label, detail }) => (
                    <li
                      key={label}
                      className="eg-glass-panel flex items-start gap-3 border-[color:var(--glass-border)] px-4 py-3"
                    >
                      <Icon
                        className="mt-0.5 h-4 w-4 shrink-0 text-zinc-100"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      <span>
                        <span className="block text-sm font-semibold tracking-eg text-white">
                          {label}
                        </span>
                        <span className="mt-0.5 block text-sm leading-relaxed text-zinc-300/95">
                          {detail}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div
                className={cn(
                  "mt-8 flex flex-wrap items-center justify-center gap-3",
                  appGuestMarketing && "flex-col gap-4",
                )}
              >
                <Button asChild className={HERO_PRIMARY_CTA}>
                  <Link to="/signup">
                    <span className="text-nowrap">
                      {appGuestMarketing
                        ? "Create account"
                        : "Start Training Free"}
                    </span>
                  </Link>
                </Button>
                {appGuestMarketing ? (
                  <Link
                    to="/login"
                    className="text-sm font-medium tracking-eg text-zinc-300/90 underline-offset-4 transition-colors hover:text-white hover:underline"
                  >
                    Log in
                  </Link>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    className={cn(
                      "h-12 rounded-full px-6 text-sm font-medium tracking-eg",
                      HERO_OUTLINE_CTA_BUTTON_CLASSNAME,
                    )}
                  >
                    <Link to="/login">
                      <span className="text-nowrap">Log In</span>
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
