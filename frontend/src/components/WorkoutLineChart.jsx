import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Text } from "@chakra-ui/react";
import { useThemeColors } from "../hooks/useThemeColors";
import ChartPopup from "./ChartPopup";
import {
  formatPointDate,
  formatWorkoutPointPopup,
  sortWorkoutPoints,
} from "../utils/workoutSearchProgress.js";

const CHART_HEIGHT = 132;
const PAD_X = 10;
const PAD_Y = 16;
const SCRUB_MOVE_THRESHOLD_PX = 6;
const POPUP_EDGE_PAD = 10;

const WorkoutLineChart = ({ points, onOpenPost }) => {
  const colors = useThemeColors();
  const series = sortWorkoutPoints(points).filter((point) => point?.entryId);
  const chartRef = useRef(null);
  const popupRef = useRef(null);
  const pointerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(null);
  const [popupLeftPx, setPopupLeftPx] = useState(null);
  const [chartWidth, setChartWidth] = useState(280);

  const values = series.map((point) => Number(point.value) || 0);
  const minValue = values.length ? Math.min(...values) : 0;
  const maxValue = values.length ? Math.max(...values) : 1;
  const span = Math.max(1, maxValue - minValue);

  useLayoutEffect(() => {
    const node = chartRef.current;
    if (!node) return undefined;
    const update = () => setChartWidth(node.clientWidth || 280);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [series.length]);

  const pointAt = (index) => {
    const width = chartWidth;
    const innerW = Math.max(1, width - PAD_X * 2);
    const innerH = CHART_HEIGHT - PAD_Y * 2;
    const x =
      series.length <= 1
        ? width / 2
        : PAD_X + (index / (series.length - 1)) * innerW;
    const ratio = ((Number(series[index]?.value) || 0) - minValue) / span;
    const y = PAD_Y + (1 - ratio) * innerH;
    return { x, y };
  };

  const indexFromClientX = (clientX) => {
    const rect = chartRef.current.getBoundingClientRect();
    if (series.length <= 1) return 0;
    const ratio = (clientX - rect.left - PAD_X) / Math.max(1, rect.width - PAD_X * 2);
    return Math.min(
      series.length - 1,
      Math.max(0, Math.round(ratio * (series.length - 1))),
    );
  };

  const dismiss = useCallback(() => setActiveIndex(null), []);

  useEffect(() => {
    if (activeIndex == null) return undefined;
    const onPointerDown = (event) => {
      if (chartRef.current?.contains(event.target)) return;
      dismiss();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [activeIndex, dismiss]);

  useLayoutEffect(() => {
    if (activeIndex == null) {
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
      const anchorX = pointAt(activeIndex).x;
      setPopupLeftPx(
        maxAnchor >= minAnchor
          ? Math.min(Math.max(anchorX, minAnchor), maxAnchor)
          : anchorX,
      );
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeIndex, series.length]);

  if (series.length === 0) {
    return (
      <Text mt={3} fontSize="sm" color={colors.textMuted}>
        No sessions to chart yet.
      </Text>
    );
  }

  const coords = series.map((_, index) => pointAt(index));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const active = activeIndex == null ? null : series[activeIndex];
  const popup = formatWorkoutPointPopup(active);
  const activeCoord = activeIndex == null ? null : coords[activeIndex];

  return (
    <Box
      ref={chartRef}
      className="progress-line-chart"
      position="relative"
      mt={3}
      h={`${CHART_HEIGHT}px`}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        pointerRef.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          scrubbed: false,
        };
        setActiveIndex(indexFromClientX(event.clientX));
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerMove={(event) => {
        const pointer = pointerRef.current;
        if (!pointer) {
          if (event.pointerType === "mouse") {
            setActiveIndex(indexFromClientX(event.clientX));
          }
          return;
        }
        if (pointer.id !== event.pointerId) return;
        const distance = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
        if (distance > SCRUB_MOVE_THRESHOLD_PX) pointer.scrubbed = true;
        setActiveIndex(indexFromClientX(event.clientX));
      }}
      onPointerUp={(event) => {
        const pointer = pointerRef.current;
        if (!pointer || pointer.id !== event.pointerId) return;
        pointerRef.current = null;
        setActiveIndex(indexFromClientX(event.clientX));
      }}
      onPointerCancel={() => {
        pointerRef.current = null;
      }}
      onPointerLeave={(event) => {
        if (pointerRef.current) return;
        if (event.pointerType === "mouse") setActiveIndex(null);
      }}
    >
      <svg
        width="100%"
        height={CHART_HEIGHT}
        role="img"
        aria-label="Workout progress over time"
      >
        <path
          d={line}
          fill="none"
          stroke={colors.textPrimary}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((coord, index) => (
          <circle
            key={series[index].entryId + series[index].date}
            cx={coord.x}
            cy={coord.y}
            r={index === activeIndex ? 5 : 3.5}
            fill={index === activeIndex ? colors.textPrimary : colors.bgCard}
            stroke={colors.textPrimary}
            strokeWidth="2"
          />
        ))}
      </svg>
      <Box display="flex" justifyContent="space-between" mt={1} px="2px">
        <Text fontSize="10px" color={colors.textMuted}>
          {formatPointDate(series[0].date)}
        </Text>
        <Text fontSize="10px" color={colors.textMuted}>
          {formatPointDate(series[series.length - 1].date)}
        </Text>
      </Box>
      {active && activeCoord ? (
        <ChartPopup
          ref={popupRef}
          data-testid="workout-line-popup"
          left={popupLeftPx == null ? `${activeCoord.x}px` : `${popupLeftPx}px`}
          top={`${Math.max(8, activeCoord.y)}px`}
          title={popup.title}
          subtitle={popup.subtitle}
          pointerEvents="auto"
          cursor={active.entryId ? "pointer" : "default"}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            if (active.entryId) onOpenPost?.(active.entryId);
          }}
        />
      ) : null}
    </Box>
  );
};

export default WorkoutLineChart;
