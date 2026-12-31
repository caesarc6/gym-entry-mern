import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  fluidModalContentMotion,
  fluidModalOverlayMotion,
} from "../utils/fluidMotion.js";

function readIsMobileSheet() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(max-width: 767px)")?.matches)
  );
}

function useIsMobileSheet() {
  const [sheet, setSheet] = useState(readIsMobileSheet);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setSheet(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return sheet;
}

/** Spring materialize for Chakra ModalOverlay / ModalContent. */
export function useFluidModalMotion({ sheetOnMobile = true } = {}) {
  const reduced = Boolean(useReducedMotion());
  const mobileSheet = useIsMobileSheet();
  const sheet = sheetOnMobile && mobileSheet && !reduced;
  return {
    reduced,
    sheet,
    overlayMotion: fluidModalOverlayMotion(reduced),
    contentMotion: fluidModalContentMotion(reduced, { sheet }),
  };
}
