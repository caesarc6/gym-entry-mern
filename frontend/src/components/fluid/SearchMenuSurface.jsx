import { forwardRef } from "react";
import { VStack } from "@chakra-ui/react";
import { motion, useReducedMotion } from "framer-motion";
import { fluidMenuMotion } from "../../utils/fluidMotion.js";

const MotionVStack = motion.create(VStack);

export const SearchMenuSurface = forwardRef(function SearchMenuSurface(
  { children, ...props },
  ref,
) {
  const reduced = Boolean(useReducedMotion());
  const menu = fluidMenuMotion(reduced);
  return (
    <MotionVStack
      ref={ref}
      initial={menu.initial}
      animate={menu.animate}
      exit={menu.exit}
      style={{ transformOrigin: "top left" }}
      {...props}
    >
      {children}
    </MotionVStack>
  );
});
