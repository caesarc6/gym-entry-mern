import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { Button } from "./ui/button";
import {
  landingDarkRaised,
  landingHeadingClassName,
} from "../lib/homeLandingDarkTheme";
import { cn } from "../lib/utils";
import { HomeLandingFeatures } from "./HomeLandingFeatures";

export function HomeLandingSections() {
  return (
    <>
      <HomeLandingFeatures />

      <div
        className={cn(
          "relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6",
          "pb-12 pt-2 sm:pb-16 sm:pt-4",
        )}
      >
        <section
          className={cn(
            "eg-glass-panel rounded-continuous border-[color:var(--glass-border-soft)] p-8 text-center sm:p-10 dark:border-[color:var(--glass-border)]",
            landingDarkRaised,
          )}
          aria-labelledby="landing-cta-heading"
        >
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-4">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-continuous bg-muted text-foreground ring-1 ring-border/60"
              aria-hidden
            >
              <UserPlus className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <h2
              id="landing-cta-heading"
              className={cn("text-2xl sm:text-3xl", landingHeadingClassName)}
            >
              Start free
            </h2>
            <p className="text-sm leading-relaxed tracking-eg text-muted-foreground sm:text-base">
              Create an account to log training, explore analytics, and connect
              with people you lift with.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-continuous bg-zinc-900 px-6 font-semibold tracking-eg text-zinc-50 hover:bg-zinc-800 dark:bg-[#d5dde6] dark:text-[#071c2c] dark:hover:bg-[#e8eef4]"
              >
                <Link to="/signup">Sign up free</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 rounded-full px-6 font-medium tracking-eg"
              >
                <Link to="/login">Log in</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
