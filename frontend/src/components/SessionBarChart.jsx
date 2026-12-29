import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Flex, Text } from "@chakra-ui/react";
import { useThemeColors } from "../hooks/useThemeColors";
import { formatWorkoutCount } from "../utils/sessionBuckets.js";
import ChartPopup from "./ChartPopup";

const MAX_BAR_HEIGHT = 104;
const SCRUB_MOVE_THRESHOLD_PX = 6;
const POPUP_EDGE_PAD = 10;

const keyOf = (bucket) => bucket.start.toISOString();

const SessionBarChart = ({ buckets, selectedKey, onSelect }) => {
  const colors = useThemeColors();
  const [hoveredKey, setHoveredKey] = useState(null);
  const [popupLeftPx, setPopupLeftPx] = useState(null);
  const chartRef = useRef(null);
  const popupRef = useRef(null);
  const pointerRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const busiest = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const heightOf = (bucket) =>
    bucket.count === 0
      ? 6
      : Math.max(18, Math.round((bucket.count / busiest) * MAX_BAR_HEIGHT));

  const activeKey = hoveredKey || selectedKey;
  const activeIndex = buckets.findIndex((bucket) => keyOf(bucket) === activeKey);
  const active = activeIndex >= 0 ? buckets[activeIndex] : null;
  const popupTitle = active ? formatWorkoutCount(active.count) : "";
  const popupSubtitle = active?.period || "";

  const dismissPopup = useCallback(() => {
    setHoveredKey(null);
    onSelectRef.current(null);
  }, []);

  const isOpen = Boolean(active);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (event) => {
      if (chartRef.current?.contains(event.target)) return;
      dismissPopup();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") dismissPopup();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [dismissPopup, isOpen]);

  useLayoutEffect(() => {
    if (activeIndex < 0) {
      setPopupLeftPx(null);
      return undefined;
    }
    const place = () => {
      const chartEl = chartRef.current;
      const popupEl = popupRef.current;
      if (!chartEl || !popupEl) return;
      const rect = chartEl.getBoundingClientRect();
      const half = popupEl.offsetWidth / 2;
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const minAnchor = POPUP_EDGE_PAD - rect.left + half;
      const maxAnchor = viewportWidth - POPUP_EDGE_PAD - rect.left - half;
      const anchorX = ((activeIndex + 0.5) / buckets.length) * rect.width;
      setPopupLeftPx(
        maxAnchor >= minAnchor
          ? Math.min(Math.max(anchorX, minAnchor), maxAnchor)
          : anchorX,
      );
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeIndex, buckets.length, popupTitle, popupSubtitle]);

  const keyFromClientX = (clientX) => {
    const rect = chartRef.current.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    const index = Math.min(
      buckets.length - 1,
      Math.max(0, Math.floor(ratio * buckets.length)),
    );
    return keyOf(buckets[index]);
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    pointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrubbed: false,
    };
    setHoveredKey(keyFromClientX(event.clientX));
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  };

  const onPointerMove = (event) => {
    const pointer = pointerRef.current;
    if (!pointer) {
      if (event.pointerType === "mouse") setHoveredKey(keyFromClientX(event.clientX));
      return;
    }
    if (pointer.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
    if (distance > SCRUB_MOVE_THRESHOLD_PX) pointer.scrubbed = true;
    setHoveredKey(keyFromClientX(event.clientX));
  };

  const endPointer = (event, pin) => {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointerRef.current = null;
    const key = keyFromClientX(event.clientX);
    if (pin) {
      onSelect(!pointer.scrubbed && key === selectedKey ? null : key);
    }
    setHoveredKey(pin && event.pointerType === "mouse" ? key : null);
  };

  return (
    <Box
      ref={chartRef}
      className="progress-bar-chart"
      position="relative"
      mt={12}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endPointer(event, true)}
      onPointerCancel={(event) => endPointer(event, false)}
      onPointerLeave={(event) => {
        if (pointerRef.current) return;
        if (event.pointerType === "mouse") setHoveredKey(null);
      }}
    >
      <Flex align="stretch" role="group" aria-label="Workouts over time">
        {buckets.map((bucket, index) => {
          const key = keyOf(bucket);
          const isActive = key === activeKey;
          const isPinned = key === selectedKey;
          const barColor =
            bucket.count > 0
              ? colors.primary
              : isActive
                ? colors.textMuted
                : colors.bgMuted;

          return (
            <Flex
              key={key}
              as="button"
              type="button"
              className="progress-bar-button"
              direction="column"
              align="center"
              justify="flex-end"
              flex="1"
              minW={0}
              px="2px"
              pb={1}
              bg="transparent"
              border="none"
              borderRadius="md"
              cursor="pointer"
              aria-pressed={isPinned}
              aria-label={`${formatWorkoutCount(bucket.count)}, ${bucket.period}`}
              _focusVisible={{
                outline: "2px solid",
                outlineColor: colors.textMuted,
                outlineOffset: "-2px",
              }}
              onClick={(event) => {
                // Pointer input is handled by the chart; this covers keyboard activation.
                if (event.detail === 0) onSelect(isPinned ? null : key);
              }}
            >
              <Flex
                as="span"
                w="full"
                h={`${MAX_BAR_HEIGHT}px`}
                align="flex-end"
                justify="center"
                pointerEvents="none"
              >
                <Box
                  as="span"
                  className="progress-bar"
                  display="block"
                  w="full"
                  maxW="22px"
                  h={`${heightOf(bucket)}px`}
                  borderRadius="full"
                  bg={barColor}
                  opacity={active && !isActive ? 0.3 : 1}
                  transition="opacity 0.15s ease, background 0.15s ease"
                  style={{ animationDelay: `${index * 35}ms` }}
                />
              </Flex>
              <Text
                as="span"
                mt={2}
                maxW="full"
                fontSize="10px"
                fontWeight={isActive ? "700" : "400"}
                color={isActive ? colors.textPrimary : colors.textMuted}
                lineHeight="1"
                noOfLines={1}
                pointerEvents="none"
                aria-hidden
              >
                {bucket.label}
              </Text>
            </Flex>
          );
        })}
      </Flex>
      <Box role="status" aria-live="polite">
        {active ? (
          <ChartPopup
            ref={popupRef}
            data-testid="session-bar-popup"
            left={
              popupLeftPx == null
                ? `${((activeIndex + 0.5) / buckets.length) * 100}%`
                : `${popupLeftPx}px`
            }
            top={`${MAX_BAR_HEIGHT - heightOf(active)}px`}
            title={popupTitle}
            subtitle={popupSubtitle}
          />
        ) : null}
      </Box>
    </Box>
  );
};

export default SessionBarChart;
