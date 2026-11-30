import { create } from "zustand";
import { API_ENDPOINTS, apiClient } from "../config/api";
import { provisionAccount } from "../utils/provisionAccount";
import { supabase } from "../supabase/supabase";
import { getCurrentAuthUser } from "../utils/auth";
import {
  applyOptimisticWorkoutToSummary,
  getCalendarDateKey,
} from "../utils/workoutHabitWidget";
import { dataUrlToFile, isDataImage } from "../utils/imageUpload";
import { compressImageIfNeeded } from "../utils/imageCompression";
import { feedPageLimit } from "../utils/feedPageLimit";
import { applyPostPatch, applyPostRemoval, pickPostFields } from "./postCopies";
// import { commentProduct } from "../../../backend/controllers/product.controller";

const FEED_CACHE_TTL_MS = 15 * 60_000;

// change fetch URL in dev mode to http://localhost:5173/api/entrys
// Production URL is https://gym-tracker-brown.vercel.app/api/entrys/

const normalizePostForFeeds = (post) => ({
  ...post,
  _id: String(post._id),
  likes: Array.isArray(post.likes) ? post.likes : [],
  comments: Array.isArray(post.comments) ? post.comments : [],
  createdAt: post.createdAt || new Date().toISOString(),
  ownerId: post.ownerId || post.uid,
  trainerUid: post.trainerUid || null,
  trainerName: post.trainerName || null,
  trainerUsername: post.trainerUsername || null,
});

const upsertEntryInCache = (cache, entry, ownerUid) => {
  // null → caller may seed; unchanged cache object → cannot upsert (wrong uid / page).
  if (!cache) return null;
  if (cache.uid !== ownerUid || cache.currentPage > 1 || cache.page > 1) {
    return cache;
  }

  const entries = Array.isArray(cache.entries) ? cache.entries : [];
  if (entries.some((item) => String(item._id) === String(entry._id))) {
    return cache;
  }

  const limit = cache.limit || cache.pagination?.limit || feedPageLimit();
  const nextEntries = [entry, ...entries].slice(0, limit);
  const nextPagination = cache.pagination
    ? {
        ...cache.pagination,
        totalPosts: (cache.pagination.totalPosts || entries.length) + 1,
        totalPages: Math.max(
          1,
          Math.ceil(((cache.pagination.totalPosts || entries.length) + 1) / limit),
        ),
      }
    : cache.pagination;

  return {
    ...cache,
    entries: nextEntries,
    pagination: nextPagination,
    postsLoaded: cache.postsLoaded ?? true,
    // Keep optimistic UI, but force a background refresh when returning to the feed.
    cachedAt: 0,
  };
};

const replaceEntryInCache = (cache, tempId, entry) => {
  if (!cache || !Array.isArray(cache.entries)) return cache;
  const entries = cache.entries.map((item) =>
    String(item._id) === String(tempId) ? entry : item,
  );
  return { ...cache, entries, cachedAt: Date.now() };
};

const removeEntryFromCache = (cache, id) => {
  if (!cache || !Array.isArray(cache.entries)) return cache;
  const entries = cache.entries.filter((item) => String(item._id) !== String(id));
  const limit = cache.limit || cache.pagination?.limit || feedPageLimit();
  const nextPagination = cache.pagination
    ? {
        ...cache.pagination,
        totalPosts: Math.max(0, (cache.pagination.totalPosts || 0) - 1),
        totalPages: Math.max(
          1,
          Math.ceil(Math.max(0, (cache.pagination.totalPosts || 0) - 1) / limit),
        ),
      }
    : cache.pagination;
  return { ...cache, entries, pagination: nextPagination, cachedAt: Date.now() };
};

const buildOptimisticProfile = (state, entry, ownerUid) => {
  const currentInfo = state.currentUserInfo || {};
  const currentUser = state.currentUser || {};
  const snippet = entry.authorProfile || {};

  return {
    name:
      currentInfo.name ||
      currentUser.name ||
      (!snippet.isUsername ? snippet.displayName : "") ||
      "Name",
    username:
      currentInfo.username ||
      (snippet.isUsername ? snippet.displayName : "") ||
      currentInfo.name ||
      currentUser.name ||
      "Username",
    goal: currentInfo.goal || "Not set",
    gymName: currentInfo.gymName || "Not specified",
    postsCount: 1,
    profileImage:
      currentInfo.picture ||
      currentInfo.profileImage ||
      snippet.profileImage ||
      currentUser.picture ||
      "",
    backgroundPicture: currentInfo.backgroundPicture || "",
    bio: currentInfo.bio || "No bio available",
    followersCount: currentInfo.followersCount || 0,
    followingCount: currentInfo.followingCount || 0,
    uid: ownerUid,
  };
};

const seedHomeFeedCache = (entry, viewerUid) => ({
  uid: viewerUid,
  page: 1,
  limit: feedPageLimit(),
  entries: [entry],
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalPosts: 1,
    limit: feedPageLimit(),
  },
  // Stale on purpose: show the optimistic post immediately, then HomePage must refetch
  // the full page-1 feed (otherwise a 1-item seed blocks network for the TTL window).
  cachedAt: 0,
});

const seedProfileTabCache = (state, entry, ownerUid) => ({
  uid: ownerUid,
  currentPage: 1,
  limit: feedPageLimit(),
  entries: [entry],
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalPosts: 1,
    limit: feedPageLimit(),
  },
  userProfile: buildOptimisticProfile(state, entry, ownerUid),
  profileLoaded: true,
  postsLoaded: true,
  // Same as home: don't treat a 1-item optimistic seed as a fresh full page.
  cachedAt: 0,
});

const bumpProfilePostCount = (cache) => {
  if (!cache?.userProfile) return cache;
  return {
    ...cache,
    userProfile: {
      ...cache.userProfile,
      postsCount: (cache.userProfile.postsCount || 0) + 1,
    },
  };
};

const ENTRY_UPDATE_TIMEOUT_MS = 45_000;
const RETRYABLE_ENTRY_UPDATE_STATUS_CODES = new Set([408, 429, 502, 503, 504]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isDatabaseUnavailableError = (error) =>
  error?.response?.data?.code === "DB_UNAVAILABLE" ||
  /MONGO_URI|Database (is not configured|connection|unavailable)|Atlas Network Access/i.test(
    String(error?.response?.data?.message || error?.message || ""),
  );

const couldNotSaveMessage = (error) => {
  if (isDatabaseUnavailableError(error)) {
    return "Could not save. The server could not reach the database.";
  }
  if (error?.code === "ECONNABORTED") {
    return "Save timed out. Please check your connection and try again.";
  }
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Could not save"
  );
};

/** Retry transient network / gateway failures — not a confirmed Mongo outage. */
const isRetryableEntryUpdateError = (error) => {
  if (isDatabaseUnavailableError(error)) return false;
  return (
    error?.code === "ECONNABORTED" ||
    error?.code === "ERR_NETWORK" ||
    !error?.response ||
    RETRYABLE_ENTRY_UPDATE_STATUS_CODES.has(error.response.status)
  );
};

export const useProductStore = create((set) => ({
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),

  /** Set once HomePage finishes its first auth probe (native: lets RequireAuth skip a duplicate wait). */
  authBootstrapCompleteAt: null,
  setAuthBootstrapCompleteAt: (ts) => set({ authBootstrapCompleteAt: ts }),
  entrys: [],
  setEntrys: (entrys) => set({ entrys }),

  // Latest like, edit, comment, or delete for a post. Pages and cards subscribe
  // so a change on one tab updates the other copies.
  postSnapshots: {},
  patchPostEverywhere: (pid, fields) => {
    const picked = pickPostFields(fields);
    set((state) => applyPostPatch(state, pid, picked));
  },
  removePostEverywhere: (pid) => {
    set((state) => applyPostRemoval(state, pid));
  },

  posts: [],
  setPosts: (posts) => set({ posts }),

  post: [],
  setPost: (post) => set({ post }),

  currentUserInfo: null,
  setCurrentUserInfo: (info) => set({ currentUserInfo: info }),

  // Claimed workouts state
  claimedWorkouts: [],
  setClaimedWorkouts: (workouts) => set({ claimedWorkouts: workouts }),
  showClaimedWorkoutsModal: false,
  setShowClaimedWorkoutsModal: (show) =>
    set({ showClaimedWorkoutsModal: show }),

  // Lightweight in-memory cache for tab state (prevents refetch/reload on tab switch)
  feedCacheTtlMs: FEED_CACHE_TTL_MS,
  homeFeedCache: null, // { uid, page, limit, entries, pagination, cachedAt }
  setHomeFeedCache: (cache) => set({ homeFeedCache: cache }),
  clearHomeFeedCache: () => set({ homeFeedCache: null }),

  profileTabCache: null, // { uid, currentPage, limit, entries, pagination, userProfile, followRequests, isAdmin, cachedAt }
  setProfileTabCache: (cache) => set({ profileTabCache: cache }),
  clearProfileTabCache: () => set({ profileTabCache: null }),

  analyticsTabCache: null, // { uid, timeframe, selectedExercise, analytics, personalRecords, userEntries, processedEntryIds, exerciseProgress, chartType, cachedAt }
  setAnalyticsTabCache: (cache) => set({ analyticsTabCache: cache }),
  clearAnalyticsTabCache: () => set({ analyticsTabCache: null }),

  notificationsCache: null, // { uid, items, cachedAt }
  setNotificationsCache: (cache) => set({ notificationsCache: cache }),
  clearNotificationsCache: () => set({ notificationsCache: null }),

  // In-app / iOS habit widget summary (shared so create can update optimistically)
  workoutHabitSummary: null,
  workoutHabitOptimisticWorkout: null, // { name, createdAt } while create is in flight
  setWorkoutHabitSummary: (summary) =>
    set((state) => {
      const withOptimistic = state.workoutHabitOptimisticWorkout
        ? applyOptimisticWorkoutToSummary(
            summary,
            state.workoutHabitOptimisticWorkout,
          )
        : summary;
      const prev = state.workoutHabitSummary;
      // Ignore a late/cached GET that is older than what create already wrote.
      if (prev?.generatedAt && withOptimistic?.generatedAt) {
        const prevGen = Date.parse(prev.generatedAt) || 0;
        const nextGen = Date.parse(withOptimistic.generatedAt) || 0;
        if (nextGen + 250 < prevGen) {
          return {};
        }
      }
      return { workoutHabitSummary: withOptimistic };
    }),
  beginOptimisticWorkoutHabit: (workout) =>
    set((state) => ({
      workoutHabitOptimisticWorkout: workout,
      workoutHabitSummary: applyOptimisticWorkoutToSummary(
        state.workoutHabitSummary,
        workout,
      ),
    })),
  confirmWorkoutHabitSummary: (summary) =>
    set((state) => {
      const pending = state.workoutHabitOptimisticWorkout;
      if (!pending) {
        return {
          workoutHabitOptimisticWorkout: null,
          workoutHabitSummary: summary,
        };
      }
      // Private Cache-Control on the habit API can still serve a pre-create
      // body; keep today's cell lit until the server summary catches up.
      const dayKey = getCalendarDateKey(pending.createdAt || new Date());
      const serverSeesWorkout = (summary?.workoutDays || []).some(
        (day) => day?.date === dayKey && day?.workedOut,
      );
      return {
        workoutHabitOptimisticWorkout: null,
        workoutHabitSummary: serverSeesWorkout
          ? summary
          : applyOptimisticWorkoutToSummary(summary, {
              ...pending,
              _id: pending._id,
            }),
      };
    }),
  rollbackOptimisticWorkoutHabit: (previousSummary) =>
    set({
      workoutHabitOptimisticWorkout: null,
      workoutHabitSummary: previousSummary ?? null,
    }),
  clearOptimisticWorkoutHabit: () =>
    set({ workoutHabitOptimisticWorkout: null }),
  clearWorkoutHabitSummary: () =>
    set({
      workoutHabitSummary: null,
      workoutHabitOptimisticWorkout: null,
    }),

  // write a createPosts with verifyIdToken
  createPost: async (newPost) => {
    const postPayload = { ...newPost };

    if (!postPayload.name || !postPayload.description) {
      return { success: false, message: "Please fill in all fields." };
    }

    if (postPayload.postImage) {
      postPayload.image = postPayload.postImage;
      if (postPayload.postImageName) {
        postPayload.imageName = postPayload.postImageName;
      }
    } else if (!postPayload.image) {
      delete postPayload.image;
      delete postPayload.imageName;
    }
    delete postPayload.postImage;
    delete postPayload.postImageName;

    try {
      let response;
      if (isDataImage(postPayload.image)) {
        const form = new FormData();
        form.append("name", postPayload.name);
        form.append("description", postPayload.description);
        const file = dataUrlToFile(
          postPayload.image,
          postPayload.imageName || "photo.jpg",
        );
        if (file) form.append("image", file);
        response = await apiClient.post(API_ENDPOINTS.CREATE_POST, form);
      } else {
        response = await apiClient.post(API_ENDPOINTS.CREATE_POST, postPayload);
      }

      const data = response.data;
      const createdPost = normalizePostForFeeds(data.data);

      return {
        success: true,
        message: "Post created successfully",
        data: createdPost,
      };
    } catch (error) {
      throw new Error(
        error.photoTooLarge
          ? error.message
          : error.response?.data?.message ||
              error.response?.data?.error ||
              "Failed to create post",
      );
    }
  },

  addOptimisticPost: (entry) => {
    const optimisticEntry = normalizePostForFeeds(entry);
    set((state) => {
      const ownerUid = optimisticEntry.ownerId || optimisticEntry.uid;
      const viewerUid =
        state.currentUser?.uid || state.currentUserInfo?.uid || ownerUid;
      const nextHomeCache =
        upsertEntryInCache(state.homeFeedCache, optimisticEntry, viewerUid) ||
        (viewerUid === ownerUid
          ? seedHomeFeedCache(optimisticEntry, viewerUid)
          : state.homeFeedCache);
      const upsertedProfileCache = upsertEntryInCache(
        state.profileTabCache,
        optimisticEntry,
        ownerUid,
      );
      const nextProfileCache =
        upsertedProfileCache && upsertedProfileCache !== state.profileTabCache
          ? bumpProfilePostCount(upsertedProfileCache)
          : upsertedProfileCache ||
            (viewerUid === ownerUid
              ? seedProfileTabCache(state, optimisticEntry, ownerUid)
              : state.profileTabCache);

      return {
        posts: [optimisticEntry, ...state.posts],
        homeFeedCache: nextHomeCache,
        profileTabCache: nextProfileCache,
        // createPost syncs a Workout row; clear Analyze cache so remount refetches.
        analyticsTabCache: null,
      };
    });
  },

  replaceOptimisticPost: (tempId, serverEntry) => {
    const entry = normalizePostForFeeds(serverEntry);
    set((state) => ({
      posts: state.posts.map((item) =>
        String(item._id) === String(tempId) ? entry : item,
      ),
      homeFeedCache: replaceEntryInCache(state.homeFeedCache, tempId, entry),
      profileTabCache: replaceEntryInCache(state.profileTabCache, tempId, entry),
      analyticsTabCache: null,
    }));
  },

  removeOptimisticPost: (tempId) => {
    set((state) => ({
      posts: state.posts.filter((item) => String(item._id) !== String(tempId)),
      homeFeedCache: removeEntryFromCache(state.homeFeedCache, tempId),
      profileTabCache: removeEntryFromCache(state.profileTabCache, tempId),
    }));
  },

  deleteEntry: async (pid) => {
    try {
      const response = await apiClient.delete(API_ENDPOINTS.DELETE_ENTRY(pid));
      const data = response.data;

      if (!data.success) return { success: false, message: data.message };

      set((state) => applyPostRemoval(state, pid));
      return { success: true, message: data.message };
    } catch (error) {
      throw new Error(error.response?.data?.error || "Failed to delete entry");
    }
  },

  updateBackgroundProfile: async (newBackgroundProfile) => {
    const backgroundFile =
      typeof File !== "undefined" && newBackgroundProfile instanceof File
        ? await compressImageIfNeeded(newBackgroundProfile, {
            maxWidthOrHeight: 1280,
          })
        : newBackgroundProfile;
    const formData = new FormData();
    formData.append("backgroundPicture", backgroundFile);

    try {
      const response = await apiClient.post(
        API_ENDPOINTS.UPDATE_USER_BACKGROUND,
        formData
      );

      const data = response.data;

      return { success: true, message: data.message };
    } catch (error) {
      throw new Error(
        error.response?.data?.message || "Failed to update background profile"
      );
    }
  },

  updateEntry: async (pid, updatedEntry) => {
    try {
      const url = API_ENDPOINTS.UPDATE_ENTRY(pid);
      const requestConfig = { timeout: ENTRY_UPDATE_TIMEOUT_MS };
      let response;

      const clearingImage =
        updatedEntry?.clearImage === true || updatedEntry?.clearImage === "true";
      const imageFile =
        !clearingImage && isDataImage(updatedEntry?.image)
          ? dataUrlToFile(updatedEntry.image, updatedEntry.imageName || "photo.jpg")
          : null;
      const requestBody = imageFile
        ? (() => {
            const form = new FormData();
            form.append("name", updatedEntry.name || "");
            form.append("description", updatedEntry.description || "");
            form.append("image", imageFile);
            return form;
          })()
        : updatedEntry;

      try {
        response = await apiClient.put(url, requestBody, requestConfig);
      } catch (error) {
        if (!isRetryableEntryUpdateError(error)) {
          throw error;
        }

        // The first request after a long idle can wake a cold backend/DB connection.
        await wait(750);
        // Retry the same body (FormData for photo uploads, not the raw object).
        response = await apiClient.put(url, requestBody, requestConfig);
      }

      const data = response.data;

      if (!data.success) {
        return {
          success: false,
          message: data.message || "Could not save",
        };
      }

      set((state) => applyPostPatch(state, pid, pickPostFields(data.data)));
      return { success: true, message: data.message, data: data.data };
    } catch (error) {
      throw new Error(couldNotSaveMessage(error));
    }
  },

  /** Text-only backup while editing (owner); complements device localStorage. */
  saveEntryDraft: async (pid, { name, description }) => {
    try {
      const response = await apiClient.put(API_ENDPOINTS.ENTRY_EDIT_DRAFT(pid), {
        name,
        description,
      });
      return {
        success: response.data?.success === true,
        message: response.data?.message,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message,
      };
    }
  },

  getEntryDraft: async (pid) => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.ENTRY_EDIT_DRAFT(pid));
      const data = response.data;
      if (!data?.success) {
        return { success: false, message: data?.message, data: null };
      }
      return { success: true, data: data.data };
    } catch (error) {
      return {
        success: false,
        data: null,
        message:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message,
      };
    }
  },

  deleteEntryDraft: async (pid) => {
    try {
      const response = await apiClient.delete(
        API_ENDPOINTS.ENTRY_EDIT_DRAFT(pid)
      );
      return { success: response.data?.success === true };
    } catch (error) {
      return { success: false };
    }
  },

  likeEntry: async (pid) => {
    try {
      const response = await apiClient.post(API_ENDPOINTS.LIKE_ENTRY(pid));
      const data = response.data;

      if (!data.success) return { success: false, message: data.message };

      set((state) => applyPostPatch(state, pid, { likes: data.likes }));
      return {
        success: true,
        message: data.message,
        liked: data.liked,
        likes: data.likes, // now an array of user objects
      };
    } catch (error) {
      throw new Error(error.response?.data?.error || "Failed to like entry");
    }
  },

  commentEntry: async (pid, comment) => {
    try {
      const response = await apiClient.post(API_ENDPOINTS.COMMENT_ENTRY(pid), {
        comment,
      });
      const data = response.data;

      if (!data.success) return { success: false, message: data.message };

      set((state) => applyPostPatch(state, pid, { comments: data.comments }));
      return { success: true, message: data.message, comments: data.comments };
    } catch (error) {
      const message =
        error.response?.data?.error ||
        (error.code === "ERR_NETWORK"
          ? "Cannot reach the API server. Start the backend or set VITE_API_BASE_URL."
          : error.message) ||
        "Failed to comment on entry";
      throw new Error(message);
    }
  },

  uploadProfilePic: async (profilePic) => {
    const formData = new FormData();
    formData.append("profileImage", profilePic);

    try {
      const response = await apiClient.post(
        API_ENDPOINTS.UPLOAD_PROFILE_PIC,
        formData
      );

      const data = response.data;

      return {
        success: true,
        message: data.message,
        url: data.url,
      };
    } catch (error) {
      throw new Error(
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to upload profile picture"
      );
    }
  },

  clearEntrys: () => set({ entrys: [], postSnapshots: {} }),

  // handle upload image
  handleFileUpload: async (file) => {
    try {
      // Create FormData for file upload
      const formData = new FormData();
      formData.append("profileImage", file);
      // Send to backend
      const res = await apiClient.post(API_ENDPOINTS.UPLOAD_PROFILE_PIC, formData);
      if (!res.data?.success && res.data?.error) {
        throw new Error(res.data.error || "Failed to upload profile picture");
      }

      // Update UI with new image URL
      // setProfilePictureUrl(res.data.url); // This line was removed as per the edit hint
    } catch (error) {
      // Upload failed
    }
  },
}));

/** Bumps when session identity changes or sign-out; stale bootstraps skip writing the store. */
let authBootstrapGeneration = 0;

/** Coalesce parallel Supabase events (e.g. INITIAL_SESSION + SIGNED_IN) into one API round-trip. */
let authBootstrapInflight = null;

const clearAuthBootstrapInflightIf = (promise) => {
  if (authBootstrapInflight?.promise === promise) {
    authBootstrapInflight = null;
  }
};

const isMissingMongoUser = (error) =>
  error?.response?.status === 404 &&
  /user not found/i.test(error.response?.data?.message || error.message || "");

const applySignedInBootstrap = async (session, generation) => {
  const authUser = session?.user;
  if (authUser) {
    // Chrome (dock) can show before Mongo profile returns.
    useProductStore.getState().setCurrentUser({
      uid: authUser.id,
      email: authUser.email,
      name:
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.name ||
        authUser.email?.split("@")[0],
      picture:
        authUser.user_metadata?.avatar_url ||
        authUser.user_metadata?.picture ||
        "",
      authProvider: "supabase",
    });
  }

  try {
    let response;
    try {
      response = await apiClient.get(API_ENDPOINTS.GET_CURRENT_USER);
    } catch (error) {
      if (!isMissingMongoUser(error)) throw error;
      // Restored sessions never hit login, so create the Mongo user once here.
      await provisionAccount();
      if (generation !== authBootstrapGeneration) return;
      response = await apiClient.get(API_ENDPOINTS.GET_CURRENT_USER);
    }
    if (generation !== authBootstrapGeneration) return;
    if (response.data) {
      useProductStore.getState().setCurrentUserInfo(response.data);
    }

    try {
      const pendingResponse = await apiClient.post(
        API_ENDPOINTS.CHECK_PENDING_WORKOUTS,
      );
      if (generation !== authBootstrapGeneration) return;

      const assignments = pendingResponse.data?.data?.assignments || [];
      if (assignments.length > 0) {
        useProductStore.getState().setClaimedWorkouts(assignments);
        useProductStore.getState().setShowClaimedWorkoutsModal(true);
      }
    } catch {
      // Signed-in account may have no trainer assignments waiting.
    }
  } catch (e) {
    if (generation !== authBootstrapGeneration) return;
    const fallbackInfo = await getCurrentAuthUser();
    if (generation !== authBootstrapGeneration) return;
    useProductStore.getState().setCurrentUserInfo(fallbackInfo || null);
  }
};

const applySignedOutBootstrap = () => {
  useProductStore.getState().setCurrentUser(null);
  useProductStore.getState().setCurrentUserInfo(null);
  useProductStore.getState().setClaimedWorkouts([]);
  useProductStore.getState().setShowClaimedWorkoutsModal(false);
  useProductStore.getState().clearWorkoutHabitSummary();
};

const scheduleAuthBootstrap = (session) => {
  if (!session?.user) {
    authBootstrapGeneration += 1;
    authBootstrapInflight = null;
    applySignedOutBootstrap();
    return Promise.resolve();
  }

  const uid = session.user.id;
  if (authBootstrapInflight?.key === uid) {
    return authBootstrapInflight.promise;
  }

  authBootstrapGeneration += 1;
  const generation = authBootstrapGeneration;

  const promise = applySignedInBootstrap(session, generation).finally(() => {
    clearAuthBootstrapInflightIf(promise);
  });

  authBootstrapInflight = { key: uid, promise };
  return promise;
};

supabase.auth.onAuthStateChange((event, session) => {
  // Token rotation does not change Mongo profile; skip duplicate getCurrent* traffic.
  if (event === "TOKEN_REFRESHED") {
    return;
  }

  if (event === "SIGNED_OUT" || !session?.user) {
    void scheduleAuthBootstrap(null);
    return;
  }
  void scheduleAuthBootstrap(session);
});
