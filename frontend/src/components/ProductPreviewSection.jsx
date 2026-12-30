import { motion, useReducedMotion } from "framer-motion";
import { Activity, BarChart3, Users } from "lucide-react";

import {
  landingDarkRaised,
  landingEyebrowClassName,
  landingHeadingClassName,
} from "../lib/homeLandingDarkTheme";
import { cn } from "../lib/utils";
import { Card } from "./ui/card";

const previewTile = cn(
  "flex items-center gap-3 rounded-continuous border border-border/80 bg-card p-4 shadow-soft",
  landingDarkRaised,
);

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.14, delayChildren: 0.12 },
  },
};

const easeOut = [0.22, 1, 0.36, 1];
const slowFade = { duration: 0.9, ease: easeOut };

export default function ProductPreviewSection() {
  const reduceMotion = useReducedMotion();
  const motionProps = reduceMotion
    ? {}
    : {
        initial: "hidden",
        whileInView: "visible",
        viewport: { once: true, amount: 0.28, margin: "0px 0px -8% 0px" },
      };

  return (
    <section className="w-full bg-transparent py-10 sm:py-12">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <motion.div
            className="space-y-4"
            variants={stagger}
            {...motionProps}
          >
            <motion.p
              variants={fadeUp}
              transition={slowFade}
              className={landingEyebrowClassName}
            >
              Product preview
            </motion.p>
            <motion.h2
              variants={fadeUp}
              transition={slowFade}
              className={cn(
                "text-balance text-2xl sm:text-3xl",
                landingHeadingClassName,
              )}
            >
              Train smarter, see real progress
            </motion.h2>
            <motion.p
              variants={fadeUp}
              transition={slowFade}
              className="text-balance text-sm leading-relaxed tracking-eg text-muted-foreground sm:text-base"
            >
              Quick logging, clear trends, and a social feed that keeps you
              consistent—without the clutter.
            </motion.p>

            <motion.div className="mt-6 grid gap-3" variants={stagger}>
              <motion.div
                className={previewTile}
                variants={fadeUp}
                transition={slowFade}
              >
                <Activity className="h-5 w-5 text-primary" strokeWidth={1.75} />
                <div>
                  <div className="font-medium tracking-eg text-foreground">
                    Log workouts fast
                  </div>
                  <div className="text-sm leading-relaxed tracking-eg text-muted-foreground">
                    Track sets, reps, and weight without slowing down.
                  </div>
                </div>
              </motion.div>
              <motion.div
                className={previewTile}
                variants={fadeUp}
                transition={slowFade}
              >
                <BarChart3 className="h-5 w-5 text-primary" strokeWidth={1.75} />
                <div>
                  <div className="font-medium tracking-eg text-foreground">
                    Analytics that help
                  </div>
                  <div className="text-sm leading-relaxed tracking-eg text-muted-foreground">
                    See volume and strength trends over time.
                  </div>
                </div>
              </motion.div>
              <motion.div
                className={previewTile}
                variants={fadeUp}
                transition={slowFade}
              >
                <Users className="h-5 w-5 text-primary" strokeWidth={1.75} />
                <div>
                  <div className="font-medium tracking-eg text-foreground">
                    Share with your crew
                  </div>
                  <div className="text-sm leading-relaxed tracking-eg text-muted-foreground">
                    Stay accountable with a social training feed.
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>

          <motion.div
            {...motionProps}
            variants={fadeUp}
            transition={{
              ...slowFade,
              delay: reduceMotion ? 0 : 0.2,
            }}
          >
            <Card
              className={cn(
                "relative overflow-hidden rounded-continuous border border-border bg-card p-5 shadow-soft sm:p-6",
                landingDarkRaised,
              )}
              aria-label="App preview placeholder"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-continuous border border-border bg-background p-4 shadow-soft">
                  <div className="text-sm font-medium text-foreground">
                    Jake — Push Day
                  </div>
                  <div className="mt-2 text-sm text-muted-foreground">
                    Bench Press
                  </div>
                  <div className="text-lg font-semibold text-foreground">
                    225 × 5
                  </div>
                  <div className="mt-3 text-xs text-muted-foreground">
                    Volume up 12% this month
                  </div>
                </div>
                <div className="rounded-continuous border border-border bg-background p-4 shadow-soft">
                  <div className="text-sm font-medium text-foreground">
                    Bench Press Trend
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Strength +10.8%
                  </div>
                  <motion.div
                    aria-hidden
                    className="mt-4 h-20 origin-bottom rounded-xl bg-gradient-to-r from-muted via-secondary to-muted"
                    initial={reduceMotion ? false : { scaleY: 0.72, opacity: 0.55 }}
                    whileInView={
                      reduceMotion ? undefined : { scaleY: 1, opacity: 1 }
                    }
                    viewport={{ once: true, amount: 0.6 }}
                    transition={{
                      duration: 1.05,
                      ease: easeOut,
                      delay: 0.28,
                    }}
                  />
                  <div className="mt-3 text-xs text-muted-foreground">
                    4 weeks
                  </div>
                </div>
                <div className="sm:col-span-2 rounded-continuous border border-border bg-background p-4 shadow-soft">
                  <div className="text-sm font-medium text-foreground">
                    Today’s focus
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-muted px-2 py-2 text-muted-foreground">
                      Squat
                      <div className="text-foreground">5×5</div>
                    </div>
                    <div className="rounded-lg bg-muted px-2 py-2 text-muted-foreground">
                      Row
                      <div className="text-foreground">4×10</div>
                    </div>
                    <div className="rounded-lg bg-muted px-2 py-2 text-muted-foreground">
                      Core
                      <div className="text-foreground">10 min</div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
