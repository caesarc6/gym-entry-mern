/**
 * Creates or updates the App Store reviewer email/password account with a couple of workouts.
 * Safe to re-run: upserts Supabase auth + Mongo user (username "appreview").
 *
 * Required env:
 *   MONGO_URI
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   REVIEWER_EMAIL
 *   REVIEWER_PASSWORD
 *
 * Optional:
 *   REVIEWER_NAME (default "App Review")
 *   REVIEWER_TRAINER=1 to approve the trainer dashboard
 *
 * Run from the repo root:
 *   node backend/scripts/seed-reviewer-account.js
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { User } from "../models/user.model.js";
import Entry from "../models/entry.model.js";

dotenv.config({ path: new URL("../.env", import.meta.url) });
dotenv.config();

const REVIEWER_USERNAME = "appreview";
const email = process.env.REVIEWER_EMAIL?.trim();
const password = process.env.REVIEWER_PASSWORD;
const name = process.env.REVIEWER_NAME || "App Review";
const approveTrainer = process.env.REVIEWER_TRAINER === "1";

if (!process.env.MONGO_URI || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("MONGO_URI, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}
if (!email || !password) {
  console.error("REVIEWER_EMAIL and REVIEWER_PASSWORD are required.");
  process.exit(1);
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const workouts = [
  {
    name: "Push",
    description: "Bench Press 135lbs - 8 8 6\nOverhead Press 65lbs - 10 8 8",
  },
  {
    name: "Cardio",
    description: "Treadmill 20 min incline 5 lvl 8",
  },
];

async function findAuthUserByEmail(targetEmail) {
  const normalized = targetEmail.toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(error.message);
    }
    const users = data?.users || [];
    const match = users.find((user) => user.email?.toLowerCase() === normalized);
    if (match) {
      return match;
    }
    if (users.length < perPage) {
      return null;
    }
    page += 1;
  }
}

async function resolveAuthUser(mongoUser) {
  const candidateIds = [
    mongoUser?.supabaseUid,
    mongoUser?.uid,
    mongoUser?.firebaseUid,
  ].filter(Boolean);

  for (const id of candidateIds) {
    const { data, error } = await supabase.auth.admin.getUserById(id);
    if (!error && data?.user) {
      return data.user;
    }
  }

  const byReviewerEmail = await findAuthUserByEmail(email);
  if (byReviewerEmail) {
    return byReviewerEmail;
  }

  if (mongoUser?.email && mongoUser.email.toLowerCase() !== email.toLowerCase()) {
    const byMongoEmail = await findAuthUserByEmail(mongoUser.email);
    if (byMongoEmail) {
      return byMongoEmail;
    }
  }

  return null;
}

async function ensureAuthUser(mongoUser) {
  let authUser = await resolveAuthUser(mongoUser);

  if (!authUser) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, full_name: name },
    });
    if (error) {
      throw new Error(error.message);
    }
    return data.user;
  }

  const updates = {
    password,
    email_confirm: true,
    user_metadata: { ...(authUser.user_metadata || {}), name, full_name: name },
  };
  if (authUser.email?.toLowerCase() !== email.toLowerCase()) {
    updates.email = email;
  }

  const { data, error } = await supabase.auth.admin.updateUserById(authUser.id, updates);
  if (error) {
    throw new Error(error.message);
  }
  return data.user;
}

await mongoose.connect(process.env.MONGO_URI);

try {
  // Prefer the dedicated reviewer username, then the target email.
  let mongoUser =
    (await User.findOne({ username: REVIEWER_USERNAME })) ||
    (await User.findOne({ email }));

  if (mongoUser?.username === REVIEWER_USERNAME) {
    const emailOwner = await User.findOne({ email });
    if (emailOwner && String(emailOwner._id) !== String(mongoUser._id)) {
      throw new Error(
        `REVIEWER_EMAIL is already used by another Mongo user (${emailOwner.uid}). ` +
          `Free that email or pick a different REVIEWER_EMAIL.`,
      );
    }
  }

  const authUser = await ensureAuthUser(mongoUser);
  const previousUid = mongoUser?.uid;

  // Guard unique uid/supabaseUid: another doc must not already own this auth id.
  const uidConflict = await User.findOne({
    _id: { $ne: mongoUser?._id },
    $or: [{ uid: authUser.id }, { supabaseUid: authUser.id }],
  });
  if (uidConflict) {
    throw new Error(
      `Auth user ${authUser.id} is already linked to Mongo user ${uidConflict.email}.`,
    );
  }

  const reviewerFields = {
    uid: authUser.id,
    supabaseUid: authUser.id,
    authProvider: "supabase",
    email,
    name,
    username: REVIEWER_USERNAME,
    privacy: { isPrivate: false, showEmail: false, showEntries: true },
    trainerDashboardAccess: approveTrainer ? "approved" : "none",
  };

  if (mongoUser) {
    Object.assign(mongoUser, reviewerFields);
    await mongoUser.save();
  } else {
    mongoUser = await User.create(reviewerFields);
  }

  // If the auth uid changed, move any existing sample workouts to the new uid.
  if (previousUid && previousUid !== authUser.id) {
    await Entry.updateMany({ uid: previousUid }, { $set: { uid: authUser.id } });
  }

  const existing = await Entry.countDocuments({ uid: authUser.id });
  if (existing === 0) {
    await Entry.insertMany(
      workouts.map((workout) => ({
        ...workout,
        uid: authUser.id,
      })),
    );
  }

  console.log(`Reviewer account ready: ${email} (${mongoUser.uid})`);
} catch (err) {
  console.error(err.message || err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
