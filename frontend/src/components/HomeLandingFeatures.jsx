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
import {
  landingDarkPill,
  landingEyebrowClassName,
  landingHeadingClassName,
} from "../lib/homeLandingDarkTheme";
import { cn } from "../lib/utils";

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0 },
};

const pillClass = cn(
  "relative flex h-8 items-center rounded-full border border-border bg-muted px-3 shadow-soft ring-0",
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
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.9,
        ease: [0.22, 1, 0.36, 1],
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

const featureCardClass =
  "flex h-full min-h-[320px] flex-col justify-between gap-6 overflow-hidden p-6 md:min-h-[340px] md:p-8";

export function HomeLandingFeatures() {
  return (
    <section
      className="w-full bg-transparent py-10 sm:py-12"
      aria-labelledby="landing-features-heading"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center sm:text-left">
          <p className={landingEyebrowClassName}>
            What you get
          </p>
          <h2
            id="landing-features-heading"
            className={cn(
              "mt-3 text-balance text-2xl sm:text-3xl",
              landingHeadingClassName,
            )}
          >
            Built for how you actually train
          </h2>
          <p className="mt-3 text-balance text-sm leading-relaxed tracking-eg text-muted-foreground sm:text-base">
            Workout logging, trends, and a social feed—without app overload.
          </p>
        </Reveal>

        <div className="mt-12 grid auto-rows-fr grid-cols-1 items-stretch gap-3 md:grid-cols-3">
          <Reveal className="h-full" delay={0.08}>
            <Card variant="mixed" className={featureCardClass}>
              <div className="space-y-2">
                <h3 className="font-medium tracking-eg text-foreground">
                  One flow for training
                </h3>
                <p className="text-sm leading-relaxed tracking-eg text-muted-foreground">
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

          <Reveal className="h-full" delay={0.18}>
            <Card variant="mixed" className={featureCardClass}>
              <div className="space-y-2">
                <h3 className="font-medium tracking-eg text-foreground">
                  Progress you can feel
                </h3>
                <p className="text-sm leading-relaxed tracking-eg text-muted-foreground">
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

          <Reveal className="h-full" delay={0.28}>
            <Card variant="mixed" className={featureCardClass}>
              <div className="space-y-2">
                <h3 className="font-medium tracking-eg text-foreground">Simple by design</h3>
                <p className="text-sm leading-relaxed tracking-eg text-muted-foreground">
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
