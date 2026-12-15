import {
  Activity,
  BarChart3,
  Dumbbell,
  Rss,
  Share2,
  Users,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { Card } from "./ui/card";
import { landingDarkPill } from "../lib/homeLandingDarkTheme";
import { cn } from "../lib/utils";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

const pillClass = cn(
  "relative flex h-8 items-center rounded-full border border-slate-400/60 bg-gradient-to-b from-slate-100 to-slate-300/95 px-3 shadow-md shadow-slate-900/10 ring-0 dark:shadow-black/30",
  landingDarkPill,
);

function IconPill({ children, className }) {
  return (
    <div className={cn(pillClass, className)}>
      <span className="text-foreground [&_svg]:size-3.5">{children}</span>
    </div>
  );
}

function Reveal({ children, className, delay = 0 }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.22 }}
      transition={{
        duration: 0.5,
        ease: [0.22, 1, 0.36, 1],
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

export function HomeLandingFeatures() {
  return (
    <section
      className="w-full bg-transparent py-16 sm:py-20"
      aria-labelledby="landing-features-heading"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center sm:text-left">
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            What you get
          </p>
          <h2
            id="landing-features-heading"
            className="mt-3 text-balance font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl"
          >
            Built for how you actually train
          </h2>
          <p className="mt-4 text-balance text-muted-foreground">
            Workout logging, trends, and a social feed—without app overload.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Reveal className="h-full p-6 md:p-8" delay={0.04}>
            <Card
              variant="mixed"
              className="flex h-full min-h-[280px] flex-col justify-between gap-6 md:min-h-[340px]"
            >
              <div className="space-y-2">
                <h3 className="font-medium text-foreground">
                  One flow for training
                </h3>
                <p className="text-sm text-muted-foreground">
                  Workouts, feed, and plans stay connected in one flow.
                </p>
              </div>
              <div
                aria-hidden
                className="flex h-44 flex-col justify-between pt-4 text-foreground"
              >
                <div className="relative flex h-10 items-center gap-12 px-6">
                  <div className="bg-border absolute inset-x-0 my-auto h-px" />
                  <IconPill>
                    <Dumbbell strokeWidth={1.75} />
                  </IconPill>
                  <IconPill>
                    <Rss strokeWidth={1.75} />
                  </IconPill>
                </div>
                <div className="relative flex h-10 items-center justify-between gap-12 pl-16 pr-6">
                  <div className="bg-border absolute inset-x-0 my-auto h-px" />
                  <IconPill>
                    <Users strokeWidth={1.75} />
                  </IconPill>
                  <IconPill>
                    <Activity strokeWidth={1.75} />
                  </IconPill>
                </div>
                <div className="relative flex h-10 items-center gap-20 px-8">
                  <div className="bg-border absolute inset-x-0 my-auto h-px" />
                  <IconPill>
                    <BarChart3 strokeWidth={1.75} />
                  </IconPill>
                  <IconPill>
                    <Share2 strokeWidth={1.75} />
                  </IconPill>
                </div>
              </div>
            </Card>
          </Reveal>

          <Reveal className="h-full p-6 md:p-8" delay={0.1}>
            <Card
              variant="mixed"
              className="flex h-full min-h-[280px] flex-col justify-between overflow-hidden md:min-h-[340px]"
            >
              <div className="space-y-2">
                <h3 className="font-medium text-foreground">
                  Progress you can feel
                </h3>
                <p className="text-sm text-muted-foreground">
                  Trends and volume come together as you log.
                </p>
              </div>
              <div aria-hidden className="relative h-44 translate-y-6">
                <div className="bg-foreground/15 absolute inset-0 mx-auto w-px" />
                <div className="border-border/70 absolute -inset-x-16 top-6 aspect-square rounded-full border" />
                <div className="border-primary/50 absolute -inset-x-16 top-6 aspect-square rounded-full border bg-primary/5" />
                <div className="border-border/70 absolute -inset-x-8 top-24 aspect-square rounded-full border" />
                <div className="absolute -inset-x-8 top-24 aspect-square rounded-full border border-lime-500/60" />
              </div>
            </Card>
          </Reveal>

          {/* On 2-col layouts (sm–lg), the third card sits alone on row 2 — center it */}
          <Reveal
            className="sm:col-span-2 lg:col-span-1 flex justify-center px-2 sm:px-4 lg:px-0"
            delay={0.16}
          >
            <Card
              variant="mixed"
              className={cn(
                "p-6 md:p-8",
                "flex min-h-[280px] w-full flex-col justify-between overflow-hidden md:min-h-[340px]",
                "sm:max-w-[min(100%,calc((100%-0.75rem)*0.58))] lg:max-w-none",
              )}
            >
              <div className="space-y-2">
                <h3 className="font-medium text-foreground">Simple by design</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Fewer menus, faster logging—built for the gym floor.
                </p>
              </div>
              <div
                aria-hidden
                className="flex h-44 justify-between pb-6 pt-12"
              >
                {Array.from({ length: 28 }, (_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "h-full w-px shrink-0",
                      [4, 9, 14, 19, 24].includes(i)
                        ? "!bg-primary"
                        : "bg-foreground/15",
                    )}
                  />
                ))}
              </div>
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
