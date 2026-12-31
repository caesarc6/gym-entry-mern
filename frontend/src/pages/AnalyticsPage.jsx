import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Container,
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Button,
  Center,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
} from "@chakra-ui/react";
import { FiArrowLeft, FiSearch, FiX } from "react-icons/fi";
import { Activity, BarChart3, Dumbbell, TrendingUp } from "lucide-react";
import { IconPill, ProgressRings } from "../components/landingGraphics";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { isCapacitorNative } from "../utils/isNativePlatform";
import { LoadingIndicator } from "../components/loading";
import { supabase } from "../supabase/supabase";
import { API_ENDPOINTS, apiClient } from "../config/api";
import { useCustomToast } from "../hooks/useCustomToast";
import {
  exerciseMatchesQuery,
  stripGymOrLocationTagsFromLine,
} from "../utils/workoutParser.js";
import { getCurrentAuthUser } from "../utils/auth";
import { useProductStore } from "../store/product";
import SignedOutTabPrompt from "../components/SignedOutTabPrompt";
import ExerciseDetail from "../components/ExerciseDetail";
import SessionBarChart from "../components/SessionBarChart";
import WorkoutLineChart from "../components/WorkoutLineChart";
import { workoutSessionPoint } from "../utils/workoutSearchProgress.js";
import { useThemeColors } from "../hooks/useThemeColors";
import { gainsForBuckets } from "../utils/liftProgress.js";
import { buildSessionBuckets, collectSessions } from "../utils/sessionBuckets.js";

const WorkoutCard = lazy(() => import("../components/WorkoutCard"));

const TIMEFRAMES = [
  { value: "7d", label: "Week", phrase: "in the last 7 days" },
  // Rolling windows (not calendar months/years) — labels match the API cutoff.
  { value: "30d", label: "Month", phrase: "in the last 30 days" },
  { value: "90d", label: "3 months", phrase: "in the last 90 days" },
  { value: "1y", label: "Year", phrase: "in the last year" },
];

const BEST_LIFTS_PREVIEW = 3;
const SEARCH_RESULT_LIMIT = 20;
const FRESH_REQUEST = { headers: { "Cache-Control": "no-cache" } };

const displayName = (name) => stripGymOrLocationTagsFromLine(name) || name;
const nameKeyOf = (name) => displayName(String(name || "")).trim().toLowerCase();

const lightTick = () => {
  if (!isCapacitorNative()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
};

const emptyLift = (name, sourceName) => ({
  name,
  sourceName,
  unit: "lbs",
  strongest: 0,
  latest: 0,
  latestReps: 0,
  latestDate: 0,
  bestReps: 0,
});

const rememberLift = (byName, rawName) => {
  const key = nameKeyOf(rawName);
  if (!byName.has(key)) byName.set(key, emptyLift(displayName(rawName), rawName));
  return byName.get(key);
};

const noteLatest = (row, date, weight, reps) => {
  const time = new Date(date).getTime();
  if (Number.isNaN(time) || time < row.latestDate) return;
  row.latestDate = time;
  row.latest = Number(weight) || 0;
  row.latestReps = Number(reps) || 0;
};

const buildLiftLookup = (personalRecords, exercises) => {
  const byName = new Map();

  Object.entries(exercises || {}).forEach(([rawName, stats]) => {
    const row = rememberLift(byName, rawName);
    row.strongest = Math.max(row.strongest, Number(stats?.maxWeight) || 0);
    row.bestReps = Math.max(row.bestReps, Number(stats?.maxReps) || 0);
    if (stats?.unit) row.unit = stats.unit;
    (stats?.history || []).forEach((point) => {
      noteLatest(row, point.date, point.weight, point.reps);
    });
  });

  Object.entries(personalRecords || {}).forEach(([rawName, prs]) => {
    const row = rememberLift(byName, rawName);
    row.strongest = Math.max(row.strongest, Number(prs?.maxWeight?.value) || 0);
    row.bestReps = Math.max(row.bestReps, Number(prs?.maxReps?.value) || 0);
    if (prs?.latest?.unit) row.unit = prs.latest.unit;
    if (prs?.latest?.date) {
      noteLatest(row, prs.latest.date, prs.latest.value, prs.latest.reps);
    }
  });

  return [...byName.values()];
};

const buildWorkoutLookup = (workouts) => {
  const byTitle = new Map();
  (workouts || []).forEach((workout) => {
    const title = String(workout?.title || "").trim();
    const entryId = workout?.entryId ? String(workout.entryId) : "";
    if (!title || !entryId) return;
    const name = displayName(title);
    const key = name.toLowerCase();
    const time = new Date(workout.workoutDate).getTime() || 0;
    const current = byTitle.get(key);
    const point = workoutSessionPoint(workout);
    if (!current) {
      byTitle.set(key, {
        key,
        name,
        title,
        entryId,
        latestDate: time,
        count: 1,
        points: point.entryId ? [point] : [],
      });
      return;
    }
    current.count += 1;
    if (point.entryId) current.points.push(point);
    if (time > current.latestDate) {
      Object.assign(current, { title, entryId, latestDate: time });
    }
  });
  return [...byTitle.values()];
};

const workoutMatchesQuery = (workout, query) => {
  const haystack = `${workout.name} ${workout.title}`.toLowerCase();
  return query.split(/\s+/).every((token) => haystack.includes(token));
};

const formatRecentDate = (time) => {
  if (!time) return "";
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const formatLiftSummary = (lift) => {
  const recent = formatRecentDate(lift.latestDate);
  if (lift.strongest > 0) {
    const unit = lift.unit === "kg" ? "kg" : "lbs";
    return [
      lift.latest > 0 ? `Latest ${lift.latest} ${unit}` : "",
      recent,
      `Strongest ${lift.strongest} ${unit}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const unit = lift.unit === "min" ? "min" : "reps";
  return [
    lift.latestReps > 0 ? `Latest ${lift.latestReps} ${unit}` : "",
    recent,
    lift.bestReps > lift.latestReps ? `Best ${lift.bestReps} ${unit}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

const AnalyticsPage = () => {
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState(false);
  const [personalRecords, setPersonalRecords] = useState(null);
  const [workouts, setWorkouts] = useState(null);
  const [workoutsLoading, setWorkoutsLoading] = useState(false);
  const [liftQuery, setLiftQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState("30d");
  const [selectedBar, setSelectedBar] = useState(null);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [exerciseProgress, setExerciseProgress] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [showAllBests, setShowAllBests] = useState(false);
  const [detailEntry, setDetailEntry] = useState(null);
  const [openingEntryId, setOpeningEntryId] = useState("");
  const activeUidRef = useRef(null);
  const analyticsRequestRef = useRef(0);
  const progressRequestRef = useRef(0);
  const workoutsRequestRef = useRef(null);
  const openingRef = useRef("");
  const overviewScrollRef = useRef(0);

  const { showToast } = useCustomToast();
  const colors = useThemeColors();
  const cardText = colors.textPrimary;
  const mutedText = colors.textMuted;
  const { setAnalyticsTabCache, clearAnalyticsTabCache } = useProductStore();

  const setMergedAnalyticsCache = (patch) => {
    const prev = useProductStore.getState().analyticsTabCache;
    const base = prev && prev.uid === patch.uid ? prev : {};
    setAnalyticsTabCache({ ...base, ...patch, cachedAt: Date.now() });
  };

  const closeExercise = () => {
    progressRequestRef.current += 1;
    setSelectedExercise(null);
    setExerciseProgress(null);
    setProgressLoading(false);
    setProgressError(false);
  };

  const clearProgressView = () => {
    analyticsRequestRef.current += 1;
    workoutsRequestRef.current = null;
    setTimeframe("30d");
    setSelectedBar(null);
    setAnalytics(null);
    setAnalyticsError(false);
    setPersonalRecords(null);
    setWorkouts(null);
    setWorkoutsLoading(false);
    setLiftQuery("");
    setDetailEntry(null);
    closeExercise();
    setShowAllBests(false);
  };

  const fetchAnalytics = async (uid, tf, { fresh = false } = {}) => {
    const requestId = ++analyticsRequestRef.current;
    const isCurrent = () =>
      requestId === analyticsRequestRef.current && activeUidRef.current === uid;
    try {
      const response = await apiClient.get(
        API_ENDPOINTS.WORKOUT_ANALYTICS(tf),
        fresh ? FRESH_REQUEST : undefined,
      );
      const data = response.data?.data;
      if (!data || typeof data !== "object") {
        throw new Error("Unexpected progress response");
      }
      if (!isCurrent()) return;
      const next = { ...data, exercises: data.exercises || {} };
      setAnalytics(next);
      setAnalyticsError(false);
      setMergedAnalyticsCache({ uid, timeframe: tf, analytics: next });
    } catch (error) {
      if (!isCurrent()) return;
      setAnalyticsError(true);
      if (error.response?.status === 403) {
        showToast({
          title: "Please sign in",
          description: "Sign in to see how your training is going.",
          status: "warning",
        });
      }
    }
  };

  const fetchPersonalRecords = async (uid, { fresh = false } = {}) => {
    try {
      const response = await apiClient.get(
        API_ENDPOINTS.PERSONAL_RECORDS,
        fresh ? FRESH_REQUEST : undefined,
      );
      if (activeUidRef.current !== uid) return;
      const data = response.data?.data || {};
      setPersonalRecords(data);
      setMergedAnalyticsCache({ uid, personalRecords: data });
    } catch {
      // Personal records are supplemental; keep analytics usable if unavailable.
    }
  };

  const fetchWorkouts = async (uid, { fresh = false } = {}) => {
    if (!uid) return;
    if (workoutsRequestRef.current && !fresh) return;
    const token = {};
    workoutsRequestRef.current = token;
    setWorkoutsLoading(true);
    try {
      const response = await apiClient.get(
        API_ENDPOINTS.GET_WORKOUTS,
        fresh ? FRESH_REQUEST : undefined,
      );
      if (workoutsRequestRef.current !== token || activeUidRef.current !== uid) {
        return;
      }
      const data = Array.isArray(response.data) ? response.data : [];
      setWorkouts(data);
      setMergedAnalyticsCache({ uid, workouts: data });
    } catch {
      if (workoutsRequestRef.current === token) workoutsRequestRef.current = null;
    } finally {
      if (!workoutsRequestRef.current || workoutsRequestRef.current === token) {
        setWorkoutsLoading(false);
      }
    }
  };

  const fetchExerciseProgress = async (exercise, tf, { fresh = false } = {}) => {
    const uid = activeUidRef.current;
    if (!exercise || !uid) return;
    const requestId = ++progressRequestRef.current;
    const isCurrent = () =>
      requestId === progressRequestRef.current && activeUidRef.current === uid;

    setProgressError(false);
    if (!fresh) setProgressLoading(true);
    try {
      const response = await apiClient.get(
        API_ENDPOINTS.EXERCISE_PROGRESS(exercise.sourceName, tf),
        fresh ? FRESH_REQUEST : undefined,
      );
      const data = response.data?.data;
      if (!data || typeof data !== "object") {
        throw new Error("Unexpected exercise response");
      }
      if (!isCurrent()) return;
      setExerciseProgress(data);
    } catch {
      if (!isCurrent()) return;
      setExerciseProgress(null);
      setProgressError(true);
    } finally {
      if (isCurrent()) setProgressLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadProgress = async (user) => {
      if (!user) {
        activeUidRef.current = null;
        setIsAuthenticated(false);
        clearAnalyticsTabCache();
        clearProgressView();
        setLoading(false);
        return;
      }

      const switchedAccount =
        activeUidRef.current && activeUidRef.current !== user.uid;
      activeUidRef.current = user.uid;
      setIsAuthenticated(true);

      if (switchedAccount) {
        clearProgressView();
        clearAnalyticsTabCache();
      }

      const cache = useProductStore.getState().analyticsTabCache;
      const cacheFresh =
        !switchedAccount &&
        cache &&
        cache.uid === user.uid &&
        cache.analytics &&
        Date.now() - cache.cachedAt < 60_000;

      if (cacheFresh) {
        setTimeframe(cache.timeframe || "30d");
        setAnalytics(cache.analytics);
        setPersonalRecords(cache.personalRecords || null);
        if (cache.workouts) {
          setWorkouts(cache.workouts);
          workoutsRequestRef.current = {};
        }
        if (!cache.personalRecords) fetchPersonalRecords(user.uid);
        setLoading(false);
        return;
      }

      setLoading(true);
      // Personal records only enrich search, so they never hold up the page.
      fetchPersonalRecords(user.uid, { fresh: true });
      await fetchAnalytics(user.uid, "30d", { fresh: true });
      if (!cancelled && activeUidRef.current === user.uid) {
        setLoading(false);
      }
    };

    const resolveUser = async () => {
      try {
        return (await getCurrentAuthUser()) || useProductStore.getState().currentUser;
      } catch {
        return useProductStore.getState().currentUser || null;
      }
    };

    resolveUser().then((user) => {
      if (!cancelled) loadProgress(user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
        return;
      }

      if (!session?.user) {
        if (!cancelled) loadProgress(null);
        return;
      }

      resolveUser().then((user) => {
        if (cancelled || !user || user.uid === activeUidRef.current) return;
        loadProgress(user);
      });
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshFromPostsRef = useRef(() => {});

  useEffect(() => {
    return useProductStore.subscribe((state, prev) => {
      if (!activeUidRef.current) return;
      // create/edit/delete clear analyticsTabCache; refetch when that happens
      // while this tab is mounted.
      if (prev.analyticsTabCache && !state.analyticsTabCache) {
        refreshFromPostsRef.current();
        return;
      }

      if (state.postSnapshots === prev.postSnapshots) return;
      const previous = prev.postSnapshots || {};
      const snaps = state.postSnapshots || {};
      const changed = Object.keys(snaps).some((id) => {
        const snap = snaps[id];
        if (!snap || snap === previous[id]) return false;
        return (
          snap.removed ||
          snap.fields?.description != null ||
          snap.fields?.name != null
        );
      });
      if (changed) refreshFromPostsRef.current();
    });
  }, []);

  refreshFromPostsRef.current = () => {
    const uid = activeUidRef.current;
    if (!uid) return;
    fetchAnalytics(uid, timeframe, { fresh: true });
    fetchPersonalRecords(uid, { fresh: true });
    if (workouts) fetchWorkouts(uid, { fresh: true });
    if (selectedExercise) {
      fetchExerciseProgress(selectedExercise, timeframe, { fresh: true });
    }
  };

  const openExercise = (sourceName) => {
    const exercise = { name: displayName(sourceName), sourceName };
    lightTick();
    overviewScrollRef.current = window.scrollY;
    setSelectedExercise(exercise);
    setExerciseProgress(null);
    fetchExerciseProgress(exercise, timeframe);
    window.scrollTo(0, 0);
  };

  const backToOverview = () => {
    closeExercise();
    const y = overviewScrollRef.current;
    requestAnimationFrame(() => window.scrollTo(0, y));
  };

  const openPost = async (entryId) => {
    if (!entryId || openingRef.current) return;
    const uid = activeUidRef.current;
    openingRef.current = entryId;
    setOpeningEntryId(entryId);
    try {
      const response = await apiClient.get(API_ENDPOINTS.WORKOUT_POST(entryId));
      const entry = response.data?.data;
      if (!entry?._id) throw new Error("Unexpected post response");
      if (activeUidRef.current !== uid) return;
      setDetailEntry(entry);
    } catch (error) {
      showToast({
        title:
          error.response?.status === 404
            ? "That post is no longer available"
            : "Couldn't open that post",
        description:
          error.response?.status === 404 ? undefined : "Please try again in a moment.",
        status: "error",
      });
    } finally {
      openingRef.current = "";
      setOpeningEntryId("");
    }
  };

  const changeTimeframe = (next) => {
    if (next === timeframe) return;
    lightTick();
    setSelectedBar(null);
    setTimeframe(next);
    if (activeUidRef.current) fetchAnalytics(activeUidRef.current, next);
  };

  const retryAnalytics = async () => {
    const uid = activeUidRef.current;
    if (!uid) return;
    setLoading(true);
    fetchPersonalRecords(uid, { fresh: true });
    await fetchAnalytics(uid, timeframe, { fresh: true });
    setLoading(false);
  };

  const periodPhrase =
    TIMEFRAMES.find((item) => item.value === timeframe)?.phrase ?? "lately";
  const exercisesByName = useMemo(() => {
    const acc = new Map();
    Object.entries(analytics?.exercises || {}).forEach(([name, stats]) => {
      const key = nameKeyOf(name);
      const current = acc.get(key);
      if (!current) {
        acc.set(key, { ...stats, name: displayName(name), sourceName: name });
        return;
      }
      if ((stats?.maxWeight || 0) > (current.maxWeight || 0)) {
        current.maxWeight = stats.maxWeight;
        current.sourceName = name;
      }
    });
    return [...acc.values()];
  }, [analytics]);
  const bestLifts = exercisesByName
    .filter((stats) => Number(stats?.maxWeight) > 0)
    .sort((a, b) => (b.maxWeight || 0) - (a.maxWeight || 0));
  const visibleBests = showAllBests
    ? bestLifts
    : bestLifts.slice(0, BEST_LIFTS_PREVIEW);
  const workoutCount = analytics?.totalWorkouts ?? 0;
  const pageShellProps = {
    className: "progress-page",
    maxW: "800px",
    pt: isCapacitorNative() ? 4 : { base: "6.5rem", md: 28 },
    pb: { base: 10, md: 16 },
    px: { base: 8, md: 14 },
    color: cardText,
  };
  const liftLookup = useMemo(
    () => buildLiftLookup(personalRecords, analytics?.exercises),
    [personalRecords, analytics],
  );
  const workoutLookup = useMemo(() => buildWorkoutLookup(workouts), [workouts]);
  const liftSearch = liftQuery.trim().toLowerCase();
  const liftResults = useMemo(
    () =>
      liftSearch
        ? liftLookup
            .filter((lift) => exerciseMatchesQuery(lift.name, liftSearch))
            .sort(
              (a, b) =>
                b.latestDate - a.latestDate || a.name.localeCompare(b.name),
            )
            .slice(0, SEARCH_RESULT_LIMIT)
        : [],
    [liftLookup, liftSearch],
  );
  const workoutResults = useMemo(
    () =>
      liftSearch
        ? workoutLookup
            .filter((workout) => workoutMatchesQuery(workout, liftSearch))
            .sort((a, b) => b.latestDate - a.latestDate)
            .slice(0, SEARCH_RESULT_LIMIT)
        : [],
    [workoutLookup, liftSearch],
  );
  const sessions = collectSessions(analytics?.exercises);
  const sessionBuckets = buildSessionBuckets(timeframe, sessions);
  const bucketGains = gainsForBuckets(analytics?.exercises, [], sessionBuckets);
  const improvedLifts = [];
  const seenGains = new Set();
  for (let index = bucketGains.length - 1; index >= 0; index -= 1) {
    bucketGains[index].forEach((gain) => {
      if (seenGains.has(gain.name)) return;
      seenGains.add(gain.name);
      improvedLifts.push(gain);
    });
  }

  const rowButtonProps = {
    as: "button",
    type: "button",
    w: "full",
    cursor: "pointer",
    textAlign: "left",
    bg: "transparent",
    border: "none",
    py: 3,
    px: 0,
    transition: "opacity 0.15s ease",
    _active: { opacity: 0.55 },
  };

  const progressCardProps = {
    position: "relative",
    overflow: "hidden",
    borderRadius: "var(--radius-continuous)",
    border: "1px solid",
    borderColor: colors.borderColor,
    bg: colors.bgCard,
    boxShadow: "var(--shadow-soft)",
    px: { base: 4, md: 5 },
    py: { base: 4, md: 5 },
  };

  const liftTileProps = {
    ...rowButtonProps,
    px: 3,
    py: 3,
    borderRadius: "var(--radius-continuous)",
    border: "1px solid",
    borderColor: colors.borderColor,
    bg: colors.bgMuted,
    _hover: { bg: colors.bgHover },
  };

  const timeframeChips = (
    <HStack
      spacing={0}
      p="4px"
      bg={colors.bgMuted}
      border="1px solid"
      borderColor={colors.borderColor}
      borderRadius="full"
    >
      {TIMEFRAMES.map((item) => {
        const selected = timeframe === item.value;
        return (
          <Button
            key={item.value}
            flex="1"
            variant="ghost"
            h="36px"
            px={1}
            fontSize="xs"
            fontWeight="500"
            color={selected ? cardText : mutedText}
            bg={selected ? colors.bgCard : "transparent"}
            border="1px solid"
            borderColor={selected ? colors.borderColorInput : "transparent"}
            borderRadius="full"
            transition="background 0.2s ease, color 0.2s ease"
            _hover={{ bg: selected ? colors.bgCard : "transparent" }}
            _active={{ bg: selected ? colors.bgCard : "transparent" }}
            onClick={() => changeTimeframe(item.value)}
          >
            {item.label}
          </Button>
        );
      })}
    </HStack>
  );

  const postDetail = detailEntry ? (
    <Box
      position="fixed"
      w={0}
      h={0}
      overflow="hidden"
      opacity={0}
      pointerEvents="none"
      aria-hidden
    >
      <Suspense fallback={null}>
        <WorkoutCard
          key={`progress-detail-${detailEntry._id}`}
          entry={detailEntry}
          isOwner
          onUpdate={(pid, updated) => {
            setDetailEntry((prev) =>
              prev && prev._id === pid ? { ...prev, ...updated } : prev,
            );
          }}
          onDelete={() => setDetailEntry(null)}
          detailOpen
          onDetailOpenChange={(open) => {
            if (!open) setDetailEntry(null);
          }}
        />
      </Suspense>
    </Box>
  ) : null;

  if (loading) {
    return (
      <Container {...pageShellProps}>
        <Center minH="50vh">
          <Box color={cardText}>
            <LoadingIndicator variant="page" />
          </Box>
        </Center>
      </Container>
    );
  }

  if (isAuthenticated === false) {
    return <SignedOutTabPrompt variant="analytics" />;
  }

  const eyebrow = (
    <Text
      fontSize="xs"
      letterSpacing="0.22em"
      textTransform="uppercase"
      color={colors.textMuted}
      mb={3}
    >
      Progress
    </Text>
  );

  if (selectedExercise) {
    return (
      <Container {...pageShellProps}>
        <Button
          variant="ghost"
          leftIcon={<FiArrowLeft />}
          px={2}
          ml={-2}
          mb={6}
          color={mutedText}
          fontWeight="500"
          borderRadius="var(--radius-continuous)"
          _hover={{ bg: colors.bgMuted, color: cardText }}
          aria-label="Back to Progress"
          onClick={backToOverview}
        >
          Progress
        </Button>
        <Heading
          size={{ base: "lg", md: "xl" }}
          color={colors.textPrimary}
          fontWeight="500"
          mb={8}
          overflowWrap="anywhere"
        >
          {selectedExercise.name}
        </Heading>
        <ExerciseDetail
          progress={exerciseProgress}
          loading={progressLoading}
          error={progressError}
          onRetry={() => fetchExerciseProgress(selectedExercise, timeframe)}
          onOpenPost={openPost}
          openingEntryId={openingEntryId}
          periodPhrase={periodPhrase}
        />
        {postDetail}
      </Container>
    );
  }

  if (analyticsError && !analytics) {
    return (
      <Container {...pageShellProps}>
        <Box textAlign="center" role="alert">
          {eyebrow}
          <Heading
            size={{ base: "lg", md: "xl" }}
            color={colors.textPrimary}
            fontWeight="500"
          >
            Couldn&apos;t load progress
          </Heading>
          <Text
            maxW="460px"
            mx="auto"
            mt={4}
            fontSize="sm"
            color={colors.textMuted}
            lineHeight="1.8"
          >
            Check your connection and try again.
          </Text>
          <Button
            mt={8}
            variant="outline"
            color={colors.textPrimary}
            borderColor={colors.borderColor}
            borderRadius="var(--radius-continuous)"
            fontWeight="500"
            h="48px"
            px={8}
            _hover={{ bg: colors.bgHover, borderColor: colors.borderColorInput }}
            onClick={retryAnalytics}
          >
            Try again
          </Button>
        </Box>
      </Container>
    );
  }

  // Prefer the API totalWorkouts for the headline. Chart buckets are a
  // visualization and previously undercounted sessions that fell outside the
  // drawn week/month bars while still inside the timeframe query.
  const shownCount = workoutCount || sessions.length;
  const sessionTitle =
    shownCount === 0
      ? `No workouts ${periodPhrase}`
      : shownCount === 1
        ? `1 workout ${periodPhrase}`
        : `${shownCount} workouts ${periodPhrase}`;

  const resultGroupLabel = (label) => (
    <Text
      mt={4}
      mb={1}
      fontSize="xs"
      letterSpacing="0.18em"
      textTransform="uppercase"
      color={mutedText}
    >
      {label}
    </Text>
  );

  return (
    <Container {...pageShellProps}>
      <VStack align="stretch" spacing={{ base: 10, md: 12 }}>
      <Box textAlign="center">
        {eyebrow}
        <Heading
          size={{ base: "lg", md: "xl" }}
          color={colors.textPrimary}
          fontWeight="500"
        >
          {sessionTitle}
        </Heading>
        <Text
          maxW="460px"
          mx="auto"
          mt={4}
          fontSize="sm"
          color={colors.textMuted}
          lineHeight="1.8"
        >
          The sessions you logged, and the lifts that moved.
        </Text>
      </Box>

      <Box>
        <InputGroup>
          <InputLeftElement h="44px" w="44px" pointerEvents="none" color={mutedText}>
            <FiSearch size={16} />
          </InputLeftElement>
          <Input
            value={liftQuery}
            onFocus={() => fetchWorkouts(activeUidRef.current)}
            onChange={(event) => {
              setLiftQuery(event.target.value);
              fetchWorkouts(activeUidRef.current);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") setLiftQuery("");
              if (event.key === "Enter" && liftResults[0]) {
                openExercise(liftResults[0].sourceName);
              }
            }}
            placeholder="Search an exercise or workout"
            aria-label="Search an exercise or workout"
            variant="unstyled"
            h="44px"
            pl="44px"
            pr={liftQuery ? "44px" : 4}
            bg="var(--nav-field-bg)"
            color="var(--nav-field-fg)"
            borderRadius="var(--nav-field-radius)"
            _placeholder={{ color: mutedText }}
          />
          {liftQuery ? (
            <InputRightElement h="44px" w="44px">
              <Box
                as="button"
                type="button"
                aria-label="Clear search"
                display="flex"
                alignItems="center"
                justifyContent="center"
                w="28px"
                h="28px"
                borderRadius="full"
                color={mutedText}
                onClick={() => setLiftQuery("")}
              >
                <FiX size={16} />
              </Box>
            </InputRightElement>
          ) : null}
        </InputGroup>
        {liftSearch ? (
          <Box mt={2}>
            {liftResults.length > 0 ? resultGroupLabel("Exercises") : null}
            {liftResults.map((lift) => (
              <Box
                key={lift.sourceName}
                {...rowButtonProps}
                display="block"
                onClick={() => openExercise(lift.sourceName)}
              >
                <Text fontWeight="500" noOfLines={1}>
                  {lift.name}
                </Text>
                <Text mt={1} fontSize="sm" color={mutedText}>
                  {formatLiftSummary(lift)}
                </Text>
              </Box>
            ))}
            {workoutResults.length > 0 ? resultGroupLabel("Workouts") : null}
            {workoutResults.map((workout) => (
              <Box
                key={workout.key}
                {...progressCardProps}
                overflow="visible"
                mt={3}
                opacity={openingEntryId === workout.entryId ? 0.6 : 1}
              >
                <WorkoutLineChart
                  points={workout.points}
                  onOpenPost={openPost}
                />
                <Box
                  as="button"
                  type="button"
                  w="full"
                  mt={3}
                  textAlign="left"
                  onClick={() => openPost(workout.entryId)}
                >
                  <Text fontWeight="500" noOfLines={1} color={cardText}>
                    {workout.name}
                  </Text>
                  <Text mt={1} fontSize="sm" color={mutedText}>
                    {[
                      workout.count === 1 ? "1 session" : `${workout.count} sessions`,
                      formatRecentDate(workout.latestDate)
                        ? `Latest ${formatRecentDate(workout.latestDate)}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </Box>
              </Box>
            ))}
            {liftResults.length === 0 && workoutResults.length === 0 ? (
              workoutsLoading ? (
                <Box py={4} color={cardText}>
                  <LoadingIndicator variant="compact" />
                </Box>
              ) : (
                <Text py={4} fontSize="sm" color={mutedText}>
                  No exercises or workouts named that.
                </Text>
              )
            ) : null}
          </Box>
        ) : null}
      </Box>

      {!liftSearch ? (
        <Box {...progressCardProps}>
          <HStack spacing={3} mb={4} position="relative">
            <IconPill>
              <BarChart3 strokeWidth={1.75} />
            </IconPill>
            <Box>
              <Text fontSize="sm" fontWeight="500" color={cardText}>
                Sessions over time
              </Text>
              <Text fontSize="sm" color={mutedText}>
                Tap a bar to read that stretch.
              </Text>
            </Box>
          </HStack>
          <Box position="relative">{timeframeChips}</Box>
          {analyticsError ? (
            <HStack mt={4} justify="space-between" role="alert" position="relative">
              <Text fontSize="sm" color={mutedText}>
                Couldn&apos;t refresh progress.
              </Text>
              <Button
                size="sm"
                variant="ghost"
                borderRadius="var(--radius-continuous)"
                color={cardText}
                onClick={() =>
                  fetchAnalytics(activeUidRef.current, timeframe, { fresh: true })
                }
              >
                Try again
              </Button>
            </HStack>
          ) : null}
          <Box position="relative" overflow="hidden" mt={2}>
            <Box
              position="absolute"
              inset={0}
              opacity={0.38}
              pointerEvents="none"
              aria-hidden
            >
              <ProgressRings className="absolute inset-x-0 -bottom-6 h-36" />
            </Box>
            <Box position="relative">
              <SessionBarChart
                key={timeframe}
                buckets={sessionBuckets}
                selectedKey={selectedBar}
                onSelect={(key) => {
                  if (key) lightTick();
                  setSelectedBar(key);
                }}
              />
            </Box>
          </Box>
        </Box>
      ) : null}

      {!liftSearch && improvedLifts.length > 0 && (
        <Box {...progressCardProps}>
          <HStack spacing={3} mb={3}>
            <IconPill>
              <TrendingUp strokeWidth={1.75} />
            </IconPill>
            <Box>
              <Heading
                as="h2"
                fontSize="xs"
                fontWeight="600"
                letterSpacing="0.18em"
                lineHeight="1.5"
                textTransform="uppercase"
                color="hsl(var(--progress-improved))"
              >
                Improved
              </Heading>
              <Text fontSize="sm" color={colors.textMuted} mt={1} lineHeight="1.7">
                Lifts that went up {periodPhrase}.
              </Text>
            </Box>
          </HStack>
          <VStack align="stretch" spacing={2}>
            {improvedLifts.map((gain) => (
              <HStack
                key={gain.name}
                {...liftTileProps}
                justify="space-between"
                align="center"
                onClick={() => {
                  const match = exercisesByName.find(
                    (stats) => nameKeyOf(stats.name) === nameKeyOf(gain.name),
                  );
                  openExercise(match?.sourceName || gain.name);
                }}
              >
                <HStack spacing={3} minW={0}>
                  <IconPill>
                    <Activity strokeWidth={1.75} />
                  </IconPill>
                  <Text fontWeight="500" noOfLines={1}>
                    {gain.name}
                  </Text>
                </HStack>
                <Text color={mutedText} whiteSpace="nowrap">
                  {gain.to}
                </Text>
              </HStack>
            ))}
          </VStack>
        </Box>
      )}

      {!liftSearch && shownCount === 0 && (
        <Button
          as={RouterLink}
          to="/create"
          variant="outline"
          color={colors.textPrimary}
          borderColor={colors.borderColor}
          borderRadius="var(--radius-continuous)"
          fontWeight="500"
          w="full"
          h="48px"
          _hover={{ bg: colors.bgHover, borderColor: colors.borderColorInput }}
        >
          Log a workout
        </Button>
      )}

      {!liftSearch && bestLifts.length > 0 && (
        <Box {...progressCardProps}>
          <HStack spacing={3} mb={3}>
            <IconPill>
              <Dumbbell strokeWidth={1.75} />
            </IconPill>
            <Box>
              <Heading size="sm" color={colors.textPrimary} fontWeight="500">
                Strongest
              </Heading>
              <Text fontSize="sm" color={colors.textMuted} mt={1} lineHeight="1.7">
                The heaviest weight on each lift.
              </Text>
            </Box>
          </HStack>
          <VStack align="stretch" spacing={2}>
            {visibleBests.map((stats) => (
              <HStack
                key={stats.sourceName}
                {...liftTileProps}
                justify="space-between"
                align="center"
                onClick={() => openExercise(stats.sourceName)}
              >
                <Text fontWeight="500" noOfLines={1} pr={3}>
                  {stats.name}
                </Text>
                <Text color={mutedText} whiteSpace="nowrap">
                  {stats.maxWeight} lbs
                </Text>
              </HStack>
            ))}
          </VStack>
          {bestLifts.length > BEST_LIFTS_PREVIEW && (
            <Button
              variant="ghost"
              w="full"
              h="44px"
              mt={2}
              mb={1}
              borderRadius="var(--radius-continuous)"
              color={mutedText}
              fontWeight="medium"
              _hover={{ bg: colors.bgMuted }}
              onClick={() => setShowAllBests((open) => !open)}
            >
              {showAllBests ? "Show less" : "See all"}
            </Button>
          )}
        </Box>
      )}
      </VStack>
      {postDetail}
    </Container>
  );
};

export default AnalyticsPage;
