import { forwardRef, useCallback, useRef } from "react";
import {
  ModalContent as ChakraModalContent,
  ModalOverlay as ChakraModalOverlay,
} from "@chakra-ui/react";
import { useFluidModalMotion } from "../../hooks/useFluidModalMotion";
import { projectMomentum, rubberband } from "../../utils/fluidMotion.js";

const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY = 700;

export const FluidModalOverlay = forwardRef(function FluidModalOverlay(props, ref) {
  const { overlayMotion } = useFluidModalMotion();
  return <ChakraModalOverlay ref={ref} motionProps={overlayMotion} {...props} />;
});

export const FluidModalContent = forwardRef(function FluidModalContent(
  { sheetOnMobile = true, onSheetDismiss, children, ...props },
  ref,
) {
  const { contentMotion, sheet, reduced } = useFluidModalMotion({ sheetOnMobile });
  const nodeRef = useRef(null);
  const dragRef = useRef(null);

  const setRefs = useCallback(
    (node) => {
      nodeRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const onGrabberPointerDown = (event) => {
    if (!sheet || reduced || !onSheetDismiss) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const node = nodeRef.current;
    if (!node) return;
    event.preventDefault();
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: performance.now(),
      velocity: 0,
      offset: 0,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  };

  const onGrabberPointerMove = (event) => {
    const drag = dragRef.current;
    const node = nodeRef.current;
    if (!drag || !node || drag.pointerId !== event.pointerId) return;
    const raw = event.clientY - drag.startY;
    const offset = raw < 0 ? rubberband(raw, 180) : raw;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    drag.velocity = ((event.clientY - drag.lastY) / dt) * 1000;
    drag.lastY = event.clientY;
    drag.lastT = now;
    drag.offset = offset;
    // `translate` composes with Framer's enter/exit transform.
    node.style.translate = `0 ${offset}px`;
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    const node = nodeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (!node) return;
    const projected = drag.offset + projectMomentum(drag.velocity);
    const shouldDismiss =
      projected > DISMISS_DISTANCE_PX || drag.velocity > DISMISS_VELOCITY;
    node.style.translate = "";
    if (shouldDismiss) onSheetDismiss();
  };

  return (
    <ChakraModalContent
      ref={setRefs}
      motionProps={contentMotion}
      {...props}
    >
      {sheet && onSheetDismiss ? (
        <div
          data-sheet-grabber=""
          aria-hidden
          className="mx-auto mt-1 mb-1 flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
          onPointerDown={onGrabberPointerDown}
          onPointerMove={onGrabberPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span
            className="h-1.5 w-10 rounded-full"
            style={{ backgroundColor: "hsl(var(--foreground) / 0.28)" }}
          />
        </div>
      ) : null}
      {children}
    </ChakraModalContent>
  );
});
