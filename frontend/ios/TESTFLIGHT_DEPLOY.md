# Ethereal Gains — iPhone → TestFlight → App Store

Bundle ID: `com.etherealgains.gymentry`  
Team: `34M67XKNV4`  
API: `https://gym-entry-mern.vercel.app`  
Always sync with **no** live-reload: `npm run cap:sync:ios:store`

The store sync builds the web assets on the machine that archives. Vite gitignores `frontend/.env`, so GitHub Actions has no `VITE_SUPABASE_*` unless those public client values are baked as defaults. The frontend falls back to the same public Supabase URL/anon key already used by Vercel and `backend/supabase/supabase.js`. `cap:sync:ios:store` fails if the production bundle is missing that host.

---

## 1. Run on your iPhone (USB)

1. Plug in iPhone, unlock, tap **Trust**.
2. On iPhone: **Settings → Privacy & Security → Developer Mode → On** (reboot if asked).
3. After the first install, on iPhone: **Settings → General → VPN & Device Management** → your developer certificate → **Trust** (required or launch fails with “invalid code signature / not trusted”).
3. From repo root (already done if you just synced):
   ```bash
   npm run cap:sync:ios:store
   npm run cap:open:ios
   ```
4. In Xcode:
   - Scheme: **App** (not WorkoutHabitWidget)
   - Destination: your **physical iPhone** (not a Simulator)
   - **App** target → Signing & Capabilities → Team `34M67XKNV4`, Automatic
   - **WorkoutHabitWidget** target → same Team / Automatic
   - Confirm App Groups includes `group.com.etherealgains.gymentry` on both targets
5. **Product → Clean Build Folder**, then press **▶ Run**.
6. Smoke test: sign in / OAuth return, create workout, photo upload, widget (optional).

If the widget shows “failed to launch / valid code signature”: that’s an Xcode 16+ debug-dylib issue. The widget target already has `ENABLE_DEBUG_DYLIB = NO`. Clean build, run scheme **App** only, and ignore attaching to the widget extension.

If signing fails: Apple Developer → Identifiers → enable **App Groups** on both App IDs, then Xcode → Product → Clean Build Folder and retry.

---

## 2. Archive → Upload → TestFlight

### GitHub Actions (no Mac)

After secrets are configured, run **Actions → iOS TestFlight → Run workflow** (`.github/workflows/ios-testflight.yml`). Full secret names + UI steps: Project doc `docs/github-actions-testflight.md`. CI bumps `CURRENT_PROJECT_VERSION` in the job only and does **not** commit `project.pbxproj`. Manual CI archives pass `DEVELOPMENT_TEAM` + `CODE_SIGN_STYLE=Manual` on `xcodebuild` so SPM plugin targets (e.g. `IONCameraLib_IONCameraLib`) inherit the team.

Prefer the local CLI when you are on a Mac (sync + archive + App Store Connect upload):

```bash
# One-time: App Store Connect → Users and Access → Integrations → Team Keys → AuthKey_XXXXXX.p8
export ASC_KEY_ID=XXXXXXXXXX
export ASC_ISSUER_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
export ASC_KEY_PATH="$HOME/AuthKey_${ASC_KEY_ID}.p8"   # do not commit .p8 files

npm run ios:archive:upload:dry-run   # validates; prints intended CURRENT_PROJECT_VERSION bump (no write)
npm run ios:archive:upload           # bumps build (default), syncs, archives, uploads, then commits+pushes pbxproj
# Flags after npm’s `--` (bump is already the default; --bump-build is explicit):
#   npm run ios:archive:upload -- --bump-build
#   npm run ios:archive:upload -- --no-bump-build
#   npm run ios:archive:upload -- --skip-sync
#   npm run ios:archive:upload -- --no-commit              # skip post-upload git commit+push
#   ASC_MIN_BUILD=45 npm run ios:archive:upload          # floor above last ASC build
#   npm run ios:archive:upload -- --min-build 45          # same via flag
#   ASC_SKIP_GIT_COMMIT=1 npm run ios:archive:upload     # same as --no-commit
```

The CLI bumps `CURRENT_PROJECT_VERSION` for **App** and **WorkoutHabitWidget** in `project.pbxproj` before archive to `max(local_max+1, ASC_MIN_BUILD, --min-build)` (`MARKETING_VERSION` unchanged). Dry-run prints local max, floor, and next without writing. Use `ASC_MIN_BUILD` / `--min-build` when App Store Connect already has a higher build than git (e.g. ASC at 44, git at 10 → set `ASC_MIN_BUILD=45`). Use `--no-bump-build` only if you already set the build number yourself.

After a **successful** upload, the script commits only `frontend/ios/App/App.xcodeproj/project.pbxproj` (`chore(ios): bump CURRENT_PROJECT_VERSION to N`) and pushes to the current branch’s upstream. It skips when that file is clean, does nothing on dry-run / archive-only / failed upload, and refuses if other staged files would be included. Opt out with `--no-commit` or `ASC_SKIP_GIT_COMMIT=1`.

Full env + steps: see Project doc `docs/ios-archive-upload.md` (supersedes the old EG-11 checklist).

### Manual Xcode fallback

1. [App Store Connect](https://appstoreconnect.apple.com) → **Apps → +** (if needed):
   - Name: **Ethereal Gains**
   - Bundle ID: `com.etherealgains.gymentry`
   - SKU: `ethereal-gains-ios`
   - Platform: iOS
2. From the repo, immediately before opening Xcode to archive:
   ```bash
   npm run cap:sync:ios:store
   ```
   That script refuses to finish if `capacitor.config.json` still has a live-reload `server.url`. Do not archive after `cap:sync:live`.
3. Xcode: set destination to **Any iOS Device (arm64)**.
4. **Product → Archive**.
5. Organizer → select archive → **Distribute App** → **App Store Connect** → **Upload**.
6. Wait for processing in App Store Connect → **TestFlight**.
7. Export compliance: should be auto-cleared (`ITSAppUsesNonExemptEncryption` = false).
8. **Internal Testing** → create group → add yourself → enable the build.
9. On iPhone: install **TestFlight** → install Ethereal Gains.

For manual Xcode uploads (not the CLI), bump `CURRENT_PROJECT_VERSION` in Xcode (or `project.pbxproj`) before every new upload. Keep marketing version `1.0` until you ship a user-facing version change.

---

## 3. App Store listing (submit after TestFlight looks good)

Required in App Store Connect → your app → **App Store** tab:

| Item | Notes |
|------|--------|
| Privacy Policy URL | `https://gym-entry-mern.vercel.app/privacy-policy` (or your custom domain) |
| Support URL | Site home or a contact page; email `support@etherealgains.com` is already in-app |
| App Privacy (nutrition labels) | Account, fitness/workout content, photos/camera as used |
| Age rating | Complete questionnaire |
| Category | Health & Fitness |
| Screenshots | 6.7" iPhone required (and others Apple prompts for) |
| Description + keywords | Short marketing copy |
| Review contact | Your email + phone |
| Demo account | Seed with `node backend/scripts/seed-reviewer-account.js` (`REVIEWER_EMAIL`, `REVIEWER_PASSWORD`, plus Mongo and Supabase service role). Put that email and password in App Review Information. |
| Version 1.0 “What’s New” | First release notes |

### Suggested privacy nutrition labels (edit if inaccurate)

- **Contact Info** (email, name) — App Functionality, linked to the user
- **User Content** (photos, workout posts) — App Functionality, linked to the user
- **Health & Fitness** (workout logs) — App Functionality, linked to the user
- **Identifiers** (user ID) — App Functionality, linked to the user
- Tracking: no

Submit for Review only after the same build is healthy on TestFlight.

### Preflight already done in repo

- `ITSAppUsesNonExemptEncryption` = false in Info.plist
- `PrivacyInfo.xcprivacy` on App + WorkoutHabitWidget (UserDefaults CA92.1 + 1C8F.1)
- Store sync produces `capacitor.config.json` **without** a live-reload `server.url`
- Release build validated with `xcodebuild` (CODE_SIGNING_ALLOWED=NO)
- WorkoutHabitWidget has `ENABLE_DEBUG_DYLIB = NO` (fixes Xcode 16+ device launch/signature errors)
- Shared **App** scheme launches the main app only (widget is embedded, not debugged)
