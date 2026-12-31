import { lazy, Suspense } from "react";
import PropTypes from "prop-types";
import { Box, Button, HStack, Text, VStack } from "@chakra-ui/react";
import { FiChevronRight } from "react-icons/fi";
import { Activity, Dumbbell } from "lucide-react";
import { LoadingIndicator } from "./loading";
import { IconPill, ProgressRings } from "./landingGraphics";
import { useThemeColors } from "../hooks/useThemeColors";

const ExerciseProgressChart = lazy(() => import("./ExerciseProgressChart"));

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const formatLiftDate = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const weightUnit = (point) => (point.unit === "kg" ? "kg" : "lbs");

const formatMinutes = (minutes) => `${Math.round(minutes * 10) / 10} min`;

const liftHeadline = (point) => {
  if (point.weight > 0) return `${point.weight} ${weightUnit(point)}`;
  if (point.unit === "min") return point.reps > 0 ? formatMinutes(point.reps) : "Cardio";
  return point.reps > 0 ? plural(point.reps, "rep") : "Bodyweight";
};

const liftDetail = (point) => {
  if (point.unit === "min") return "";
  const setReps = (point.setReps || [])
    .map((value, index) => ({ value, label: point.setLabels?.[index] ?? value }))
    .filter(({ value }) => value > 0);
  const reps = setReps.length
    ? `${setReps.map(({ label }) => label).join(", ")} ${setReps.length === 1 && setReps[0].value === 1 ? "rep" : "reps"}`
    : point.reps > 0
      ? plural(point.reps, "rep")
      : "";
  const sets = point.sets > 0 ? plural(point.sets, "set") : "";
  return [reps, sets].filter(Boolean).join(" · ");
};

const LiftRow = ({ point, featured, onOpenPost, opening }) => {
  const colors = useThemeColors();
  const canOpen = Boolean(point.entryId);
  const detail = liftDetail(point);
  const date = formatLiftDate(point.date);

  return (
    <HStack
      as={canOpen ? "button" : "div"}
      type={canOpen ? "button" : undefined}
      w="full"
      justify="space-between"
      align="center"
      spacing={3}
      textAlign="left"
      bg={featured ? colors.bgMuted : colors.bgCard}
      border="1px solid"
      borderColor={colors.borderColor}
      borderRadius="var(--radius-continuous)"
      px={featured ? 5 : 4}
      py={featured ? 5 : 3}
      boxShadow={featured ? "var(--shadow-soft)" : undefined}
      cursor={canOpen ? "pointer" : "default"}
      opacity={opening ? 0.6 : 1}
      transition="opacity 0.15s ease, background 0.15s ease"
      _hover={canOpen ? { bg: colors.bgMuted } : undefined}
      _active={canOpen ? { opacity: 0.55 } : undefined}
      aria-label={
        canOpen
          ? `${liftHeadline(point)}, ${[detail, date].filter(Boolean).join(", ")}. Open post`
          : undefined
      }
      onClick={canOpen ? () => onOpenPost(point.entryId) : undefined}
    >
      <HStack spacing={3} minW={0} flex="1" align="center">
        <IconPill>
          {featured ? (
            <Dumbbell strokeWidth={1.75} />
          ) : (
            <Activity strokeWidth={1.75} />
          )}
        </IconPill>
      <Box minW={0} flex="1">
        <Text
          fontSize={featured ? { base: "2xl", md: "3xl" } : "md"}
          fontWeight="500"
          color={colors.textPrimary}
          lineHeight="1.2"
        >
          {liftHeadline(point)}
        </Text>
        {detail ? (
          <Text
            mt={featured ? 2 : 1}
            fontSize="sm"
            color={featured ? colors.textPrimary : colors.textMuted}
            overflowWrap="anywhere"
          >
            {detail}
          </Text>
        ) : null}
        <Text mt={1} fontSize="sm" color={colors.textMuted} noOfLines={1}>
          {featured ? date : [date, point.title].filter(Boolean).join(" · ")}
        </Text>
      </Box>
      </HStack>
      {canOpen ? (
        <Box color={colors.textMuted} flexShrink={0} aria-hidden>
          {opening ? <LoadingIndicator variant="compact" /> : <FiChevronRight size={18} />}
        </Box>
      ) : null}
    </HStack>
  );
};

LiftRow.propTypes = {
  point: PropTypes.object.isRequired,
  featured: PropTypes.bool,
  onOpenPost: PropTypes.func.isRequired,
  opening: PropTypes.bool,
};

const SectionLabel = ({ children }) => {
  const colors = useThemeColors();
  return (
    <Text
      fontSize="xs"
      letterSpacing="0.18em"
      textTransform="uppercase"
      color={colors.textMuted}
      mb={3}
    >
      {children}
    </Text>
  );
};

SectionLabel.propTypes = { children: PropTypes.node };

const ExerciseDetail = ({
  progress,
  loading,
  error,
  onRetry,
  onOpenPost,
  openingEntryId,
  periodPhrase,
}) => {
  const colors = useThemeColors();

  if (loading) {
    return (
      <Box color={colors.textPrimary} py={6}>
        <LoadingIndicator variant="inline" />
      </Box>
    );
  }

  if (error) {
    return (
      <VStack align="flex-start" spacing={3} py={4} role="alert">
        <Text fontSize="sm" color={colors.textMuted}>
          Couldn&apos;t load this exercise.
        </Text>
        <Button
          size="sm"
          variant="outline"
          borderRadius="var(--radius-continuous)"
          color={colors.textPrimary}
          borderColor={colors.borderColor}
          fontWeight="500"
          _hover={{ bg: colors.bgHover }}
          onClick={onRetry}
        >
          Try again
        </Button>
      </VStack>
    );
  }

  const strongest = progress?.strongest;
  if (!strongest) {
    return (
      <Text py={3} fontSize="sm" color={colors.textMuted}>
        Nothing for this one yet.
      </Text>
    );
  }

  const recent = progress.recent || [];
  const chartPoints = (progress.dataPoints || []).filter((point) => point.weight > 0);

  return (
    <Box>
      <SectionLabel>{strongest.weight > 0 ? "Strongest lift" : "Best session"}</SectionLabel>
      <LiftRow
        point={strongest}
        featured
        onOpenPost={onOpenPost}
        opening={Boolean(openingEntryId) && openingEntryId === strongest.entryId}
      />

      <Box mt={8}>
        <SectionLabel>Recent workouts</SectionLabel>
        <VStack align="stretch" spacing={2}>
          {recent.map((point, index) => (
            <LiftRow
              key={`${point.workoutId}-${index}`}
              point={point}
              onOpenPost={onOpenPost}
              opening={Boolean(openingEntryId) && openingEntryId === point.entryId}
            />
          ))}
        </VStack>
      </Box>

      {chartPoints.length > 1 ? (
        <Box
          mt={8}
          position="relative"
          overflow="hidden"
          borderRadius="var(--radius-continuous)"
          border="1px solid"
          borderColor={colors.borderColor}
          bg={colors.bgCard}
          boxShadow="var(--shadow-soft)"
          px={{ base: 4, md: 5 }}
          py={{ base: 4, md: 5 }}
        >
          <Box
            position="absolute"
            inset={0}
            opacity={0.35}
            pointerEvents="none"
            aria-hidden
          >
            <ProgressRings className="absolute inset-x-0 top-10 h-36" />
          </Box>
          <Box position="relative">
            <SectionLabel>Trend {periodPhrase}</SectionLabel>
            <Suspense
              fallback={
                <Box color={colors.textPrimary} py={4}>
                  <LoadingIndicator variant="inline" />
                </Box>
              }
            >
              <ExerciseProgressChart
                exerciseProgress={{ ...progress, dataPoints: chartPoints }}
              />
            </Suspense>
          </Box>
        </Box>
      ) : null}
    </Box>
  );
};

ExerciseDetail.propTypes = {
  progress: PropTypes.object,
  loading: PropTypes.bool,
  error: PropTypes.bool,
  onRetry: PropTypes.func.isRequired,
  onOpenPost: PropTypes.func.isRequired,
  openingEntryId: PropTypes.string,
  periodPhrase: PropTypes.string,
};

export default ExerciseDetail;
