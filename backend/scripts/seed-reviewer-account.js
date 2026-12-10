/**
 * Creates or updates the App Store reviewer email/password account with a couple of workouts.
 * Safe to re-run: upserts Supabase auth + Mongo user (username "appreview").
 *
 * Preferred identity: the auth user already linked to Mongo username "appreview".
 * If REVIEWER_EMAIL is already used by a different Supabase user (e.g. a personal
 * account), the script updates the appreview auth password only and keeps the
 * existing email — it will not steal another user's email.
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
 *
 * If REVIEWER_EMAIL conflicts with a personal account, use a plus-address, e.g.:
 *   REVIEWER_EMAIL='you+appreview@gmail.com' REVIEWER_PASSWORD='…' node backend/scripts/seed-reviewer-account.js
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

function suggestPlusAddress(targetEmail) {
  const at = targetEmail.lastIndexOf("@");
  if (at <= 0) {
    return "yourname+appreview@example.com";
  }
  const local = targetEmail.slice(0, at);
  const domain = targetEmail.slice(at + 1);
  if (local.toLowerCase().includes("+appreview")) {
    return targetEmail;
  }
  return `${local}+appreview@${domain}`;
}

function formatSupabaseError(error, fallback = "Supabase auth admin request failed") {
  if (!error) {
    return fallback;
  }
  const parts = [
    error.message || fallback,
    error.status ? `status=${error.status}` : null,
    error.code ? `code=${error.code}` : null,
    error.name ? `name=${error.name}` : null,
  ].filter(Boolean);
  try {
    const json = JSON.stringify(error, Object.getOwnPropertyNames(error));
    if (json && json !== "{}") {
      parts.push(`details=${json}`);
    }
  } catch {
    // ignore serialization failures
  }
  return parts.join(" | ");
}

async function findAuthUserByEmail(targetEmail) {
  const normalized = targetEmail.toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`listUsers failed: ${formatSupabaseError(error)}`);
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

async function getAuthUserById(id) {
  const { data, error } = await supabase.auth.admin.getUserById(id);
  if (error) {
    // Missing user is common when Mongo still points at an old uid.
    if (error.status === 404 || /not found|user not found/i.test(error.message || "")) {
      return null;
    }
    throw new Error(`getUserById(${id}) failed: ${formatSupabaseError(error)}`);
  }
  return data?.user || null;
}

/**
 * Prefer the auth user already linked to Mongo appreview.
 * Never silently adopt another account that merely shares REVIEWER_EMAIL.
 */
async function resolveAuthUser(mongoUser) {
  const candidateIds = [
    mongoUser?.supabaseUid,
    mongoUser?.uid,
    mongoUser?.firebaseUid,
  ].filter(Boolean);

  for (const id of [...new Set(candidateIds)]) {
    const user = await getAuthUserById(id);
    if (user) {
      return { authUser: user, source: "mongo_uid" };
    }
  }

  if (mongoUser?.email) {
    const byMongoEmail = await findAuthUserByEmail(mongoUser.email);
    if (byMongoEmail) {
      return { authUser: byMongoEmail, source: "mongo_email" };
    }
  }

  const byReviewerEmail = await findAuthUserByEmail(email);
  if (byReviewerEmail) {
    // Only reuse that auth user when we are not already bound to a different
    // appreview Mongo identity (handled above). No mongo reviewer yet → caller
    // must decide whether this email is free to become the reviewer.
    return { authUser: byReviewerEmail, source: "reviewer_email" };
  }

  return { authUser: null, source: null };
}

async function ensureAuthUser(mongoUser, { allowEmailChange = true } = {}) {
  const { authUser: existing, source } = await resolveAuthUser(mongoUser);
  const plusHint = suggestPlusAddress(email);

  // Existing appreview Mongo row must stay on its own auth user. Do not retarget
  // to whatever account currently owns REVIEWER_EMAIL (often a personal login).
  if (mongoUser && source === "reviewer_email") {
    throw new Error(
      `Mongo username "${REVIEWER_USERNAME}" (uid=${mongoUser.uid}) has no matching Supabase auth user, ` +
        `but REVIEWER_EMAIL is already used by a different Supabase user (${existing.id}, email=${existing.email}). ` +
        `Refusing to attach the personal/other account to appreview. ` +
        `Fix: restore/create an auth user for the reviewer, or re-run with a free address such as ` +
        `REVIEWER_EMAIL='${plusHint}' REVIEWER_PASSWORD='…' node backend/scripts/seed-reviewer-account.js`,
    );
  }

  if (!existing) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, full_name: name },
    });
    if (error) {
      const occupant = await findAuthUserByEmail(email);
      const occupiedHint = occupant
        ? ` REVIEWER_EMAIL is already used by Supabase user ${occupant.id}. Try REVIEWER_EMAIL='${plusHint}'.`
        : "";
      throw new Error(`createUser failed: ${formatSupabaseError(error)}.${occupiedHint}`);
    }
    return { authUser: data.user, emailChanged: true, keptExistingEmail: false };
  }

  const wantsEmailChange =
    allowEmailChange &&
    !!existing.email &&
    existing.email.toLowerCase() !== email.toLowerCase();

  let emailToApply = null;
  let keptExistingEmail = false;

  if (!allowEmailChange && existing.email?.toLowerCase() !== email.toLowerCase()) {
    keptExistingEmail = true;
    console.warn(
      [
        `REVIEWER_EMAIL (${email}) conflicts with another account in Mongo and/or Auth.`,
        `Keeping appreview auth user ${existing.id} on its current email (${existing.email}) and updating password only.`,
        `For App Review with a Gmail-style address, re-run with a free plus-address, e.g.:`,
        `  REVIEWER_EMAIL='${plusHint}' REVIEWER_PASSWORD='…' node backend/scripts/seed-reviewer-account.js`,
        `Or keep using ${existing.email} with the new REVIEWER_PASSWORD in App Store Connect.`,
      ].join("\n"),
    );
  } else if (wantsEmailChange) {
    const emailOwner = await findAuthUserByEmail(email);
    if (emailOwner && emailOwner.id !== existing.id) {
      keptExistingEmail = true;
      console.warn(
        [
          `REVIEWER_EMAIL (${email}) is already used by a different Supabase user (${emailOwner.id}).`,
          `Keeping appreview auth user ${existing.id} on its current email (${existing.email}) and updating password only.`,
          `For App Review with a Gmail-style address, re-run with a free plus-address, e.g.:`,
          `  REVIEWER_EMAIL='${plusHint}' REVIEWER_PASSWORD='…' node backend/scripts/seed-reviewer-account.js`,
          `Or keep using ${existing.email} with the new REVIEWER_PASSWORD in App Store Connect.`,
        ].join("\n"),
      );
    } else {
      emailToApply = email;
    }
  }

  const updates = {
    password,
    email_confirm: true,
    user_metadata: { ...(existing.user_metadata || {}), name, full_name: name },
  };
  if (emailToApply) {
    updates.email = emailToApply;
  }

  const { data, error } = await supabase.auth.admin.updateUserById(existing.id, updates);
  if (error) {
    throw new Error(
      `updateUserById(${existing.id}) failed while updating appreview auth: ${formatSupabaseError(error)}. ` +
        `currentEmail=${existing.email}; requestedEmail=${email}. ` +
        (wantsEmailChange
          ? `If this is an email conflict, re-run with REVIEWER_EMAIL='${plusHint}' or omit the email change by using the existing reviewer email.`
          : `Password/metadata update failed; check the service role key and Auth settings.`),
    );
  }

  return {
    authUser: data.user,
    emailChanged: Boolean(emailToApply),
    keptExistingEmail,
  };
}

await mongoose.connect(process.env.MONGO_URI);

try {
  // Prefer the dedicated reviewer username, then the target email.
  let mongoUser =
    (await User.findOne({ username: REVIEWER_USERNAME })) ||
    (await User.findOne({ email }));

  // If we matched only by email and that doc is not appreview, refuse to overwrite
  // a personal account into the reviewer username.
  if (mongoUser && mongoUser.username && mongoUser.username !== REVIEWER_USERNAME) {
    throw new Error(
      `Found Mongo user for REVIEWER_EMAIL but username is "${mongoUser.username}", not "${REVIEWER_USERNAME}". ` +
        `Refusing to convert a non-reviewer account. Use a different REVIEWER_EMAIL (e.g. ${suggestPlusAddress(email)}).`,
    );
  }

  const emailOwnerForRequested = await User.findOne({ email });
  const requestedEmailTakenByOtherMongo =
    !!mongoUser &&
    !!emailOwnerForRequested &&
    String(emailOwnerForRequested._id) !== String(mongoUser._id);

  if (requestedEmailTakenByOtherMongo) {
    console.warn(
      `REVIEWER_EMAIL (${email}) is already used by another Mongo user ` +
        `(uid=${emailOwnerForRequested.uid}, username=${emailOwnerForRequested.username || "n/a"}). ` +
        `Will update the appreview auth password only and keep the reviewer on its current email.`,
    );
  }

  const { authUser, keptExistingEmail } = await ensureAuthUser(mongoUser, {
    allowEmailChange: !requestedEmailTakenByOtherMongo,
  });
  const previousUid = mongoUser?.uid;
  // Never write a personal/other REVIEWER_EMAIL onto the appreview Mongo doc.
  const effectiveEmail =
    keptExistingEmail || requestedEmailTakenByOtherMongo
      ? authUser.email || mongoUser?.email || email
      : authUser.email || email;

  // Guard unique uid/supabaseUid: another doc must not already own this auth id.
  const uidConflict = await User.findOne({
    _id: { $ne: mongoUser?._id },
    $or: [{ uid: authUser.id }, { supabaseUid: authUser.id }],
  });
  if (uidConflict) {
    throw new Error(
      `Auth user ${authUser.id} is already linked to Mongo user ${uidConflict.email} (uid=${uidConflict.uid}).`,
    );
  }

  const effectiveEmailOwner = await User.findOne({ email: effectiveEmail });
  if (
    effectiveEmailOwner &&
    mongoUser &&
    String(effectiveEmailOwner._id) !== String(mongoUser._id)
  ) {
    throw new Error(
      `Cannot sync Mongo reviewer email to ${effectiveEmail}; another Mongo user already owns it (${effectiveEmailOwner.uid}).`,
    );
  }

  const reviewerFields = {
    uid: authUser.id,
    supabaseUid: authUser.id,
    authProvider: "supabase",
    email: effectiveEmail,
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

  const existingEntries = await Entry.countDocuments({ uid: authUser.id });
  if (existingEntries === 0) {
    await Entry.insertMany(
      workouts.map((workout) => ({
        ...workout,
        uid: authUser.id,
      })),
    );
  }

  if (keptExistingEmail) {
    console.log(
      `Reviewer account ready (password updated; email unchanged): ${effectiveEmail} (${mongoUser.uid})`,
    );
  } else {
    console.log(`Reviewer account ready: ${effectiveEmail} (${mongoUser.uid})`);
  }
} catch (err) {
  console.error(err?.stack || err?.message || err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
