// import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import Entry from "../models/entry.model.js";
import { User } from "../models/user.model.js";
import SharedWorkout from "../models/sharedWorkout.model.js";
import Workout from "../models/workout.model.js";
import dotenv from "dotenv";
import path from "path";
import cors from "cors";
import { supabase } from "../supabase/supabase.js";
// import User from "../models/user.model.js";
import { verifyIdToken } from "../middleware/auth.js"; //
import {
  generateSafeFilePath,
  removeSupabaseObjectByPublicUrl,
} from "../utils/fileUtils.js";
import { prepareStoredImage } from "../utils/displayImage.js";
import { attachPopulatedLikesToEntries } from "../utils/entryLikes.js";
import { syncWorkoutFromEntry } from "./workout.controller.js";
import { ensureMongoConnected } from "../config/db.js";
import { sanitizeTextFields, sanitizeTextInput } from "../utils/sanitizeInput.js";
import {
  imageUploadFileFilter,
  isExplicitImageClear,
} from "../utils/uploadImageTypes.js";

const fileFilter = imageUploadFileFilter;

// Define multer middleware at the top level
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 5MB file size limit
    fieldSize: 20 * 1024 * 1024, // 2MB field size limit
  },
});
const uploadMiddleware = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 5MB file size limit
    fieldSize: 20 * 1024 * 1024, // 2MB field size limit
  },
}).single("image");

const findUserByAuth = async (authUser) => {
  if (!authUser) return null;
  const conditions = [
    { uid: authUser.uid },
    { firebaseUid: authUser.uid },
    { supabaseUid: authUser.uid },
  ];
  if (authUser.email) {
    conditions.push({ email: authUser.email });
  }
  return User.findOne({ $or: conditions });
};

const ensureMongoReadyForRequest = async (res) => {
  const dbReady = await ensureMongoConnected();
  if (dbReady.ok) {
    return true;
  }

  res.status(503).json({
    success: false,
    code: dbReady.code || "DB_UNAVAILABLE",
    message: dbReady.message || "Database not ready",
  });
  return false;
};

const getUserUidSet = (user, fallbackUid) => {
  const uids = new Set();
  if (fallbackUid) uids.add(fallbackUid);
  if (user?.uid) uids.add(user.uid);
  if (user?.firebaseUid) uids.add(user.firebaseUid);
  if (user?.supabaseUid) uids.add(user.supabaseUid);
  return uids;
};

/** Strip share secrets from entry payloads returned to social clients. */
const toClientEntry = (entry) => {
  if (!entry) return entry;
  const payload =
    typeof entry.toObject === "function" ? entry.toObject() : { ...entry };
  delete payload.shareToken;
  delete payload.shareExpiry;
  delete payload.editDraft;
  return payload;
};

/**
 * Owners and followers may interact with private posts; everyone else gets 403.
 * Returns { ok: true, viewer } or { ok: false } after sending the response.
 */
const assertCanInteractWithEntry = async (res, entry, authUser, authUid) => {
  const viewer = authUser || (await findUserByAuth({ uid: authUid }));
  if (!viewer) {
    res.status(404).json({ success: false, message: "User not found" });
    return { ok: false };
  }

  const author = await User.findOne({
    $or: [
      { uid: entry.uid },
      { firebaseUid: entry.uid },
      { supabaseUid: entry.uid },
    ],
  })
    .select("privacy followers")
    .lean();

  if (author?.privacy?.isPrivate) {
    const viewerId = String(viewer._id);
    const isOwner = getUserUidSet(viewer, authUid).has(entry.uid);
    const isFollower = (author.followers || []).some(
      (followerId) => String(followerId) === viewerId,
    );
    if (!isOwner && !isFollower) {
      res.status(403).json({
        success: false,
        message: "Private profile",
      });
      return { ok: false };
    }
  }

  return { ok: true, viewer };
};

const inferImageContentType = (imageData, fileName, fallback = "image/jpeg") => {
  if (typeof imageData === "string") {
    const match = imageData.match(/^data:([^;]+);base64,/);
    if (match?.[1]) return match[1];
  }

  const ext = String(fileName || "").split(".").pop()?.toLowerCase();
  if (ext === "webp") return "image/webp";
  if (ext === "png") return "image/png";
  if (ext === "gif") return "image/gif";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";

  return fallback;
};

const cleanupReplacedPostImage = async ({ previousUrl, newUrl, ownerUid }) => {
  if (!previousUrl || previousUrl === newUrl || !ownerUid) return;

  const result = await removeSupabaseObjectByPublicUrl(
    supabase,
    "post_images",
    previousUrl,
    { expectedPrefix: `images/${ownerUid}/` }
  );

  if (result.error && process.env.NODE_ENV !== "production") {
    console.warn("[storage cleanup] failed to remove replaced post image", {
      path: result.path,
      error: result.error.message,
    });
  }
};

// Middleware to handle file upload errors
export const handleFileUpload = (req, res, next) => {
  if (!req.file) {
    return next(); // No file uploaded, skip to the next middleware
  }

  // Check for Multer errors
  if (req.fileError) {
    if (req.fileError instanceof multer.MulterError) {
      if (req.fileError.code === "LIMIT_FIELD_VALUE") {
        return res.status(400).json({
          message: "File too large. Please upload a smaller image (max 10MB).",
        });
      }
    } else {
      return res.status(400).json({
        error: req.fileError.message,
      });
    }
  }

  // Proceed to the next middleware
  next();
};
export const updateEntry = async (req, res) => {
  const { pid, image, imageName } = req.body; // Extract fields directly from req.body
  const { name, description } = sanitizeTextFields(req.body, [
    "name",
    "description",
  ]);
  const { uid } = req.user;

  // Check if at least one of the fields (name or description) is provided
  if (!name) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const authUser = await findUserByAuth(req.user);
    const canonicalUid = authUser?.uid || uid;

    // Get the entry first to check if it exists and to preserve existing image
    const existingEntry = await Entry.findById(pid);
    if (!existingEntry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const uidSet = getUserUidSet(authUser, uid);
    if (!uidSet.has(existingEntry.uid)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this entry",
      });
    }

    let postImageUrl = null;

    // Check if a new image is provided
    if (imageName && imageName !== "undefined" && image) {
      try {
        const base64Data = image.split(";base64,").pop();
        const imageBuffer = Buffer.from(base64Data, "base64");
        const stored = await prepareStoredImage(
          imageBuffer,
          "post",
          inferImageContentType(image, imageName)
        );
        const filePath = generateSafeFilePath(
          canonicalUid,
          imageName,
          "images",
          stored.extension
        );

        // Upload the new image to Supabase storage
        const { data: file, error } = await supabase.storage
          .from("post_images")
          .upload(filePath, stored.buffer, {
            contentType: stored.contentType,
            cacheControl: "3600",
            upsert: true,
          });

        if (error) {
          return res.status(500).json({
            error: "Failed to upload image",
            details: error.message,
          });
        }

        // Generate the URL for the newly uploaded image
        postImageUrl = `${process.env.VITE_SUPABASE_URL}/storage/v1/object/public/post_images/${filePath}`;
      } catch (imageError) {
        return res.status(500).json({
          error: "Failed to process image",
          details: imageError.message,
        });
      }
    }

    // Prepare the update object
    const updateData = {
      ...(name && { name }), // Only include name if it's provided
      ...(description && { description }), // Only include description if it's provided
      ...(postImageUrl
        ? { image: postImageUrl }
        : existingEntry.image
        ? { image: existingEntry.image }
        : {}), // Use new image if uploaded, otherwise preserve existing image
    };

    // Update the entry in the database; clear any in-progress edit draft
    const entryData = await Entry.findByIdAndUpdate(
      pid,
      { $set: updateData, $unset: { editDraft: 1 } },
      { returnDocument: 'after' },
    );

    // If this entry is linked to a SharedWorkout, sync the update back to the SharedWorkout
    if (existingEntry.sharedWorkoutId) {
      try {
        const sharedWorkoutUpdates = {};

        // Description is now stored without prefix - trainer info is separate
        if (name) sharedWorkoutUpdates.workoutName = name;
        if (description) sharedWorkoutUpdates.description = description;
        if (postImageUrl) sharedWorkoutUpdates.image = postImageUrl;

        if (Object.keys(sharedWorkoutUpdates).length > 0) {
          // Update the SharedWorkout
          await SharedWorkout.findByIdAndUpdate(
            existingEntry.sharedWorkoutId,
            { $set: sharedWorkoutUpdates },
            { returnDocument: 'after' }
          );

          // Also update all other Entry posts linked to this SharedWorkout
          const otherEntryUpdates = {};
          if (name) otherEntryUpdates.name = name;
          if (description) {
            // Description is stored without prefix - trainer info is separate
            otherEntryUpdates.description = description;
          }
          if (postImageUrl) otherEntryUpdates.image = postImageUrl;

          if (Object.keys(otherEntryUpdates).length > 0) {
            await Entry.updateMany(
              {
                sharedWorkoutId: existingEntry.sharedWorkoutId,
                _id: { $ne: pid },
              },
              { $set: otherEntryUpdates }
            );
            const siblingEntries = await Entry.find({
              sharedWorkoutId: existingEntry.sharedWorkoutId,
              _id: { $ne: pid },
            });
            await Promise.all(
              siblingEntries.map(async (sibling) => {
                try {
                  await syncWorkoutFromEntry(sibling, sibling.uid);
                } catch (siblingSyncError) {
                  console.error(
                    "syncWorkoutFromEntry failed",
                    siblingSyncError,
                  );
                }
              }),
            );
          }
        }
      } catch (syncError) {
        console.error("sharedWorkout cascade sync failed", {
          entryId: String(pid),
          sharedWorkoutId: String(existingEntry.sharedWorkoutId),
          message: syncError?.message,
        });
      }
    }

    if (postImageUrl) {
      await cleanupReplacedPostImage({
        previousUrl: existingEntry.image,
        newUrl: postImageUrl,
        ownerUid: canonicalUid,
      });
    }

    try {
      await syncWorkoutFromEntry(entryData, canonicalUid);
    } catch (syncError) {
      console.error("syncWorkoutFromEntry failed", {
        entryId: String(entryData?._id || pid),
        uid: canonicalUid,
        message: syncError?.message,
      });
    }

    res.status(200).json({ success: true, data: toClientEntry(entryData) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

/** Owner-only: persist name/description backup while editing (no base64 images). */
export const saveEntryDraft = async (req, res) => {
  const { id } = req.params;
  const { name, description } = sanitizeTextFields(req.body ?? {}, [
    "name",
    "description",
  ]);

  if (!req.user?.uid) {
    return res.status(401).json({
      success: false,
      message: "User not authenticated",
    });
  }

  const { uid } = req.user;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(404)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const authUser = await findUserByAuth(req.user);
    const uidSet = getUserUidSet(authUser, uid);

    const entry = await Entry.findById(id);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }
    if (!uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own posts",
      });
    }

    const nameStr =
      typeof name === "string" ? name : entry.name != null ? String(entry.name) : "";
    const descStr =
      typeof description === "string"
        ? description
        : entry.description != null
          ? String(entry.description)
          : "";

    await Entry.findByIdAndUpdate(id, {
      $set: {
        editDraft: {
          name: nameStr,
          description: descStr,
          updatedAt: new Date(),
        },
      },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/** Owner-only: read saved edit draft (text only). */
export const getEntryDraft = async (req, res) => {
  const { id } = req.params;

  if (!req.user?.uid) {
    return res.status(401).json({
      success: false,
      message: "User not authenticated",
    });
  }

  const { uid } = req.user;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(404)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const authUser = await findUserByAuth(req.user);
    const uidSet = getUserUidSet(authUser, uid);

    const entry = await Entry.findById(id).select("+editDraft uid");
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }
    if (!uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own posts",
      });
    }

    const d = entry.editDraft;
    const data = d
      ? {
          name: d.name ?? "",
          description: d.description ?? "",
          updatedAt: d.updatedAt,
        }
      : null;

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/** Owner-only: remove stored edit draft (e.g. matches published version). */
export const clearEntryDraft = async (req, res) => {
  const { id } = req.params;

  if (!req.user?.uid) {
    return res.status(401).json({
      success: false,
      message: "User not authenticated",
    });
  }

  const { uid } = req.user;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(404)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const authUser = await findUserByAuth(req.user);
    const uidSet = getUserUidSet(authUser, uid);

    const entry = await Entry.findById(id).select("uid");
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }
    if (!uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own posts",
      });
    }

    await Entry.findByIdAndUpdate(id, { $unset: { editDraft: 1 } });
    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

// PUT route handler for updating entries
export const updateEntryPut = async (req, res) => {
  const { id } = req.params; // Get ID from URL params
  const { image, imageName } = req.body; // Extract fields from req.body
  const { name, description } = sanitizeTextFields(req.body, [
    "name",
    "description",
  ]);

  // Check if user is authenticated
  if (!req.user || !req.user.uid) {
    return res.status(401).json({
      success: false,
      message: "User not authenticated",
    });
  }

  const { uid } = req.user;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(404)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  // Check if at least one of the fields (name or description) is provided
  if (!name) {
    return res
      .status(400)
      .json({ success: false, message: "Missing required fields" });
  }

  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const authUser = await findUserByAuth(req.user);
    const canonicalUid = authUser?.uid || uid;
    const uidSet = getUserUidSet(authUser, uid);

    // First, check if the entry exists and if the user is the owner
    const existingEntry = await Entry.findById(id);

    if (!existingEntry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    // Check if the user is the owner of the entry
    if (!uidSet.has(existingEntry.uid)) {
      return res
        .status(403)
        .json({ success: false, message: "You can only edit your own posts" });
    }

    let postImageUrl = null;
    const clearImage =
      !req.file?.buffer && isExplicitImageClear(req.body?.clearImage);

    if (req.file?.buffer) {
      const safeName = req.file.originalname || imageName || "photo.jpg";
      const stored = await prepareStoredImage(
        req.file.buffer,
        "post",
        req.file.mimetype || inferImageContentType(null, safeName)
      );
      const filePath = generateSafeFilePath(
        canonicalUid,
        safeName,
        "images",
        stored.extension
      );
      const { error } = await supabase.storage.from("post_images").upload(
        filePath,
        stored.buffer,
        {
          contentType: stored.contentType,
          cacheControl: "3600",
          upsert: true,
        },
      );

      if (error) {
        return res.status(500).json({
          success: false,
          message: "Failed to upload image",
        });
      }

      postImageUrl = `${process.env.VITE_SUPABASE_URL}/storage/v1/object/public/post_images/${filePath}`;
    } else if (!clearImage && imageName && imageName !== "undefined" && image && String(image).includes("base64")) {
      const base64Data = image.split(";base64,").pop();
      const imageBuffer = Buffer.from(base64Data, "base64");
      const stored = await prepareStoredImage(
        imageBuffer,
        "post",
        inferImageContentType(image, imageName)
      );
      const filePath = generateSafeFilePath(
        canonicalUid,
        imageName,
        "images",
        stored.extension
      );

      // Upload the new image to Supabase storage
      const { data: file, error } = await supabase.storage
        .from("post_images")
        .upload(filePath, stored.buffer, {
          contentType: stored.contentType,
          cacheControl: "3600",
          upsert: true,
        });

      if (error) {
        return res.status(500).json({
          success: false,
          message: "Failed to upload image",
          details: error.message,
        });
      }

      // Generate the URL for the newly uploaded image
      postImageUrl = `${process.env.VITE_SUPABASE_URL}/storage/v1/object/public/post_images/${filePath}`;
    }

    // Prepare the update object
    const updateData = {
      ...(name && { name }), // Only include name if it's provided
      ...(description && { description }), // Only include description if it's provided
      ...(postImageUrl
        ? { image: postImageUrl }
        : clearImage
        ? { image: "" }
        : existingEntry.image
        ? { image: existingEntry.image }
        : {}), // New upload replaces, an explicit clear removes, otherwise keep the current photo
    };

    // Update the entry in the database; clear any in-progress edit draft
    const entryData = await Entry.findByIdAndUpdate(
      id,
      { $set: updateData, $unset: { editDraft: 1 } },
      { returnDocument: 'after' },
    );

    // If this entry is linked to a SharedWorkout, sync the update back to the SharedWorkout
    if (existingEntry.sharedWorkoutId) {
      try {
        const sharedWorkoutUpdates = {};

        // Description is now stored without prefix - trainer info is separate
        if (name) sharedWorkoutUpdates.workoutName = name;
        if (description) sharedWorkoutUpdates.description = description;
        if (postImageUrl) sharedWorkoutUpdates.image = postImageUrl;
        if (clearImage) sharedWorkoutUpdates.image = "";

        if (Object.keys(sharedWorkoutUpdates).length > 0) {
          // Update the SharedWorkout
          await SharedWorkout.findByIdAndUpdate(
            existingEntry.sharedWorkoutId,
            { $set: sharedWorkoutUpdates },
            { returnDocument: 'after' }
          );

          // Also update all other Entry posts linked to this SharedWorkout
          const otherEntryUpdates = {};
          if (name) otherEntryUpdates.name = name;
          if (description) {
            // Description is stored without prefix - trainer info is separate
            otherEntryUpdates.description = description;
          }
          if (postImageUrl) otherEntryUpdates.image = postImageUrl;
          if (clearImage) otherEntryUpdates.image = "";

          if (Object.keys(otherEntryUpdates).length > 0) {
            await Entry.updateMany(
              {
                sharedWorkoutId: existingEntry.sharedWorkoutId,
                _id: { $ne: id },
              },
              { $set: otherEntryUpdates }
            );
            const siblingEntries = await Entry.find({
              sharedWorkoutId: existingEntry.sharedWorkoutId,
              _id: { $ne: id },
            });
            await Promise.all(
              siblingEntries.map(async (sibling) => {
                try {
                  await syncWorkoutFromEntry(sibling, sibling.uid);
                } catch (siblingSyncError) {
                  console.error(
                    "syncWorkoutFromEntry failed",
                    siblingSyncError,
                  );
                }
              }),
            );
          }
        }
      } catch (syncError) {
        console.error("sharedWorkout cascade sync failed", {
          entryId: String(id),
          sharedWorkoutId: String(existingEntry.sharedWorkoutId),
          message: syncError?.message,
        });
      }
    }

    if (postImageUrl || clearImage) {
      await cleanupReplacedPostImage({
        previousUrl: existingEntry.image,
        newUrl: postImageUrl || "",
        ownerUid: canonicalUid,
      });
    }

    try {
      await syncWorkoutFromEntry(entryData, canonicalUid);
    } catch (syncError) {
      console.error("syncWorkoutFromEntry failed", {
        entryId: String(entryData?._id || id),
        uid: canonicalUid,
        message: syncError?.message,
      });
    }

    res.status(200).json({ success: true, data: toClientEntry(entryData) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// delete product
export const deleteEntry = async (req, res) => {
  const { id } = req.params;
  const { uid } = req.user;
  const authUser = await findUserByAuth(req.user);
  const uidSet = getUserUidSet(authUser, uid);

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(404)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    // First, check if the entry exists and if the user is the owner
    const existingEntry = await Entry.findById(id);

    if (!existingEntry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    // Check if the user is the owner of the entry
    if (!uidSet.has(existingEntry.uid)) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own posts",
      });
    }

    await Entry.findByIdAndDelete(id);
    try {
      await Workout.deleteMany({ entryId: id });
    } catch (workoutCleanupError) {
      console.error("Workout cleanup after entry delete failed", workoutCleanupError);
    }
    res.status(200).json({ success: true, message: "Entry deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// like product
export const likeEntry = async (req, res) => {
  const { id } = req.params;
  const { uid } = req.user; // Get the current user's ID

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    const entry = await Entry.findById(id);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    // Find the user by UID
    const user = await findUserByAuth(req.user);
    const access = await assertCanInteractWithEntry(res, entry, user, uid);
    if (!access.ok) return;

    // Ensure likes is always an array
    if (!Array.isArray(entry.likes)) {
      entry.likes = [];
    }

    // Clean up any malformed comments that might cause validation errors
    if (Array.isArray(entry.comments)) {
      entry.comments = entry.comments.filter(
        (comment) => comment && comment.uid && comment.text
      );
    }

    // Check if user has already liked the post (by ObjectId); skip corrupted like values
    const userLikedIndex = entry.likes.findIndex(
      (likeId) =>
        likeId != null &&
        typeof likeId.equals === "function" &&
        likeId.equals(access.viewer._id)
    );

    const sendLikeResponse = async (message, liked) => {
      const payload = toClientEntry(entry);
      await attachPopulatedLikesToEntries([payload]);
      res.status(200).json({
        success: true,
        message,
        liked,
        likes: payload.likes,
        data: payload,
      });
    };

    if (userLikedIndex > -1) {
      entry.likes.splice(userLikedIndex, 1);
      await entry.save();
      await sendLikeResponse("Post unliked successfully", false);
    } else {
      entry.likes.push(access.viewer._id);
      await entry.save();
      await sendLikeResponse("Post liked successfully", true);
    }
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

export const getEntryComments = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry Id" });
  }

  try {
    const entry = await Entry.findById(id).select("uid comments").lean();
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const viewer = await findUserByAuth(req.user);
    if (!viewer) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const author = await User.findOne({
      $or: [
        { uid: entry.uid },
        { firebaseUid: entry.uid },
        { supabaseUid: entry.uid },
      ],
    })
      .select("privacy followers")
      .lean();

    if (author?.privacy?.isPrivate) {
      const viewerId = String(viewer._id);
      const isOwner = getUserUidSet(viewer, req.user.uid).has(entry.uid);
      const isFollower = (author.followers || []).some(
        (followerId) => String(followerId) === viewerId,
      );
      if (!isOwner && !isFollower) {
        return res.status(403).json({
          success: false,
          message: "Private profile",
        });
      }
    }

    const comments = Array.isArray(entry.comments) ? entry.comments : [];
    res.status(200).json({ success: true, comments });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

export const commentEntry = async (req, res) => {
  const { id } = req.params;
  const comment = sanitizeTextInput(req.body?.comment);
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry Id" });
  }
  if (!comment) {
    return res
      .status(400)
      .json({ success: false, message: "Comment is required" });
  }

  try {
    const entry = await Entry.findById(id);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const user = await findUserByAuth(req.user);
    const access = await assertCanInteractWithEntry(
      res,
      entry,
      user,
      req.user.uid,
    );
    if (!access.ok) return;
    const viewer = access.viewer;

    const newComment = {
      _id: new mongoose.Types.ObjectId(),
      text: comment,
      createdAt: new Date(),
      uid: viewer.uid,
      username: viewer.username,
      name: viewer.name,
      picture: viewer.picture,
      likes: [],
      replies: [],
    };

    if (!Array.isArray(entry.comments)) {
      entry.comments = [];
    }

    entry.comments.push(newComment);
    await entry.save();

    const payload = toClientEntry(entry);
    res.status(200).json({
      success: true,
      message: "Comment added successfully",
      comments: payload.comments,
      data: payload,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Like a comment
export const likeComment = async (req, res) => {
  const { entryId, commentId } = req.params;
  const { uid } = req.user;

  if (
    !mongoose.Types.ObjectId.isValid(entryId) ||
    !mongoose.Types.ObjectId.isValid(commentId)
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry or Comment Id" });
  }

  try {
    const entry = await Entry.findById(entryId);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const user = await findUserByAuth(req.user);
    const access = await assertCanInteractWithEntry(res, entry, user, uid);
    if (!access.ok) return;
    const viewer = access.viewer;

    const comment = entry.comments.id(commentId);
    if (!comment) {
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });
    }

    if (!Array.isArray(comment.likes)) {
      comment.likes = [];
    }

    const userLikedIndex = comment.likes.findIndex(
      (like) => like.uid === viewer.uid || like.uid === uid,
    );

    if (userLikedIndex > -1) {
      // Unlike
      comment.likes.splice(userLikedIndex, 1);
    } else {
      // Like
      comment.likes.push({
        uid: viewer.uid,
        username: viewer.username,
        name: viewer.name,
        picture: viewer.picture,
      });
    }

    await entry.save();
    res.status(200).json({ success: true, data: toClientEntry(entry) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Reply to a comment
export const replyToComment = async (req, res) => {
  const { entryId, commentId } = req.params;
  const text = sanitizeTextInput(req.body?.text);
  const { uid } = req.user;

  if (
    !mongoose.Types.ObjectId.isValid(entryId) ||
    !mongoose.Types.ObjectId.isValid(commentId)
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry or Comment Id" });
  }
  if (!text) {
    return res
      .status(400)
      .json({ success: false, message: "Reply text is required" });
  }

  try {
    const entry = await Entry.findById(entryId);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const user = await findUserByAuth(req.user);
    const access = await assertCanInteractWithEntry(res, entry, user, uid);
    if (!access.ok) return;
    const viewer = access.viewer;

    const comment = entry.comments.id(commentId);
    if (!comment) {
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });
    }

    if (!Array.isArray(comment.replies)) {
      comment.replies = [];
    }

    const newReply = {
      _id: new mongoose.Types.ObjectId(),
      text,
      createdAt: new Date(),
      uid: viewer.uid,
      username: viewer.username,
      name: viewer.name,
      picture: viewer.picture,
    };

    comment.replies.push(newReply);
    await entry.save();

    res.status(200).json({ success: true, data: toClientEntry(entry) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Edit a comment
export const editComment = async (req, res) => {
  const { entryId, commentId } = req.params;
  const text = sanitizeTextInput(req.body?.text);
  const { uid } = req.user;
  const authUser = await findUserByAuth(req.user);
  const uidSet = getUserUidSet(authUser, uid);

  if (
    !mongoose.Types.ObjectId.isValid(entryId) ||
    !mongoose.Types.ObjectId.isValid(commentId)
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid Entry or Comment Id" });
  }
  if (!text) {
    return res
      .status(400)
      .json({ success: false, message: "Comment text is required" });
  }

  try {
    const entry = await Entry.findById(entryId);
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const comment = entry.comments.id(commentId);
    if (!comment) {
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });
    }

    // Check if user can edit this comment (comment owner or post owner)
    if (!uidSet.has(comment.uid) && !uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to edit this comment",
      });
    }

    comment.text = text;
    comment.edited = true;
    await entry.save();

    res.status(200).json({ success: true, data: toClientEntry(entry) });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Delete a comment
export const deleteComment = async (req, res) => {
  try {
    if (!(await ensureMongoReadyForRequest(res))) return;

    const { entryId, commentId } = req.params;
    const uid = req.user?.uid;

    if (
      !mongoose.Types.ObjectId.isValid(entryId) ||
      !mongoose.Types.ObjectId.isValid(commentId)
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid Entry or Comment Id" });
    }

    const authUser = await findUserByAuth(req.user);
    const uidSet = getUserUidSet(authUser, uid);
    const commentObjectId = new mongoose.Types.ObjectId(commentId);

    const entry = await Entry.findById(entryId).select(
      "uid comments._id comments.uid"
    );
    if (!entry) {
      return res
        .status(404)
        .json({ success: false, message: "Entry not found" });
    }

    const comment = (entry.comments || []).find(
      (c) => c?._id && c._id.equals(commentObjectId)
    );
    if (!comment) {
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });
    }

    // Check if user can delete this comment (comment owner or post owner)
    if (!uidSet.has(comment.uid) && !uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this comment",
      });
    }

    // $pull avoids document.save() validation, which 500s when sibling
    // comments/likes contain legacy malformed data.
    const updated = await Entry.findOneAndUpdate(
      { _id: entry._id },
      { $pull: { comments: { _id: commentObjectId } } },
      { returnDocument: 'after', runValidators: false }
    );

    const payload = toClientEntry(updated);
    return res.status(200).json({
      success: true,
      data: payload,
      comments: payload?.comments ?? [],
    });
  } catch (error) {
    console.error("[deleteComment]", error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: error.message || "Server Error",
      });
    }
  }
};

// Generate a shareable link for a workout
export const generateShareLink = async (req, res) => {
  try {
    const { entryId } = req.params;
    const { uid } = req.user;
    const authUser = await findUserByAuth(req.user);
    const uidSet = getUserUidSet(authUser, uid);

    // Find the entry
    const entry = await Entry.findById(entryId);
    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Entry not found",
      });
    }

    // Check if user owns the entry
    if (!uidSet.has(entry.uid)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to share this entry",
      });
    }

    // Generate a unique share token
    const shareToken = new mongoose.Types.ObjectId().toString();
    const shareExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    // Update the entry with sharing information
    entry.shareable = true;
    entry.shareToken = shareToken;
    entry.shareExpiry = shareExpiry;
    await entry.save();

    const shareUrl = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/workout/${shareToken}`;

    res.status(200).json({
      success: true,
      message: "Share link generated successfully",
      data: {
        shareToken,
        shareUrl,
        expiryDate: shareExpiry,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};