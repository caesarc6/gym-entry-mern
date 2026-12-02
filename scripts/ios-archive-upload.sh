#!/usr/bin/env bash
# Archive Ethereal Gains (Capacitor iOS) and upload to App Store Connect.
#
# Defaults match frontend/ios/App (scheme App, team 34M67XKNV4,
# bundle com.etherealgains.gymentry). Override via env or flags.
#
# Required for upload (App Store Connect API key):
#   ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH  (path to AuthKey_XXXXXX.p8)
#
# Optional:
#   TEAM_ID, BUNDLE_ID, SCHEME, CONFIGURATION, IOS_PROJECT, ARCHIVE_PATH, EXPORT_PATH
#   ASC_MIN_BUILD   Floor for next CURRENT_PROJECT_VERSION (see --min-build)
#   ASC_SKIP_GIT_COMMIT=1   Skip post-upload commit+push of project.pbxproj
#
# Usage (from repo root):
#   npm run ios:archive:upload -- --dry-run
#   npm run ios:archive:upload
#   npm run ios:archive:upload -- --bump-build   # explicit; bump is already the default
#   ASC_MIN_BUILD=45 npm run ios:archive:upload  # floor above last ASC build
#   ASC_SKIP_GIT_COMMIT=1 npm run ios:archive:upload  # upload but don't commit bump
#   ./scripts/ios-archive-upload.sh --skip-sync --archive-only --min-build 45
#
# Build number: by default, before archive, bumps CURRENT_PROJECT_VERSION in
# project.pbxproj (App + WorkoutHabitWidget) to max(local_max+1, ASC_MIN_BUILD,
# --min-build). MARKETING_VERSION is left unchanged. Dry-run prints the intended
# value without writing. Prefer ASC_MIN_BUILD / --min-build over guessing ASC.
#
# After a successful upload (not dry-run / archive-only), commits and pushes only
# frontend/ios/App/App.xcodeproj/project.pbxproj when that file is dirty. Opt out
# with ASC_SKIP_GIT_COMMIT=1 or --no-commit.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND_DIR="${ROOT_DIR}/frontend"

# --- Defaults discovered from frontend/ios/App ---
TEAM_ID="${TEAM_ID:-34M67XKNV4}"
BUNDLE_ID="${BUNDLE_ID:-com.etherealgains.gymentry}"
SCHEME="${SCHEME:-App}"
CONFIGURATION="${CONFIGURATION:-Release}"
IOS_PROJECT="${IOS_PROJECT:-${FRONTEND_DIR}/ios/App/App.xcodeproj}"
CAPACITOR_CONFIG="${CAPACITOR_CONFIG:-${FRONTEND_DIR}/ios/App/App/capacitor.config.json}"
BUILD_DIR="${BUILD_DIR:-${FRONTEND_DIR}/ios/App/build}"
ARCHIVE_PATH="${ARCHIVE_PATH:-${BUILD_DIR}/EtherealGains.xcarchive}"
EXPORT_PATH="${EXPORT_PATH:-${BUILD_DIR}/export}"
EXPORT_OPTIONS_PLIST="${EXPORT_OPTIONS_PLIST:-${BUILD_DIR}/ExportOptions.plist}"

ASC_KEY_ID="${ASC_KEY_ID:-${APP_STORE_CONNECT_API_KEY_ID:-}}"
ASC_ISSUER_ID="${ASC_ISSUER_ID:-${APP_STORE_CONNECT_ISSUER_ID:-}}"
ASC_KEY_PATH="${ASC_KEY_PATH:-${APP_STORE_CONNECT_API_KEY_PATH:-}}"

DRY_RUN=0
SKIP_SYNC=0
ARCHIVE_ONLY=0
DO_SYNC=1
# Default ON: ASC rejects uploads when CFBundleVersion is not higher than the last one.
BUMP_BUILD=1
# Default ON after successful upload: commit+push the bumped project.pbxproj only.
DO_GIT_COMMIT=1
if [[ "${ASC_SKIP_GIT_COMMIT:-}" == "1" ]]; then
  DO_GIT_COMMIT=0
fi
# Optional floor(s) so next build cannot land at/below a known ASC build.
# next = max(local_max+1, ASC_MIN_BUILD, --min-build N). Unset values are ignored.
ASC_MIN_BUILD="${ASC_MIN_BUILD:-}"
MIN_BUILD_FLAG=""
# Repo-relative path of the only file auto-committed after upload.
PBXPROJ_REL="frontend/ios/App/App.xcodeproj/project.pbxproj"

usage() {
  cat <<'EOF'
Usage: ios-archive-upload.sh [options]

  --dry-run         Validate inputs and print xcodebuild/altool commands; no archive/upload
  --skip-sync       Do not run npm run cap:sync:ios:store (you already synced)
  --archive-only    Archive + export IPA only; skip App Store Connect upload
  --no-sync         Alias for --skip-sync
  --bump-build      Bump CURRENT_PROJECT_VERSION before archive (default)
  --no-bump-build   Do not change CURRENT_PROJECT_VERSION
  --min-build N     Floor for next build number (combined with ASC_MIN_BUILD)
  --no-commit       Do not git commit/push project.pbxproj after upload
  -h, --help        Show this help

Build number (CURRENT_PROJECT_VERSION):
  Before archive, the script reads every CURRENT_PROJECT_VERSION in
  frontend/ios/App/App.xcodeproj/project.pbxproj, takes the local max, and sets
  all of them to:

      next = max(local_max + 1, ASC_MIN_BUILD, --min-build N)

  (App Debug/Release + WorkoutHabitWidget Debug/Release stay in sync.)
  MARKETING_VERSION is never changed.

  Why a floor? The bump is relative to the local pbxproj only. If git still has
  CURRENT_PROJECT_VERSION=10 but App Store Connect already accepted build 44,
  a plain max+1 yields 11 and ASC rejects the upload ("must be higher than
  previously uploaded version: 44"). Set ASC_MIN_BUILD (or --min-build) to at
  least last_ASC_build+1 (e.g. ASC_MIN_BUILD=45 when ASC is at 44).

  We intentionally do NOT auto-query ASC for the latest build: that path is
  fragile across altool/API versions. Prefer an explicit floor.

  With --dry-run, the intended next build is printed (local max, floor, next)
  and the pbxproj is not written.

Git commit after successful upload (default ON):
  If project.pbxproj is dirty, stages only that path, commits with
  "chore(ios): bump CURRENT_PROJECT_VERSION to N", and pushes to the current
  branch's upstream. Skips when clean. Refuses if other staged files would be
  included. Never runs on --dry-run, --archive-only, or failed upload.
  Opt out: ASC_SKIP_GIT_COMMIT=1 or --no-commit.

Environment:
  TEAM_ID           Apple Developer Team ID (default: 34M67XKNV4)
  BUNDLE_ID         App bundle id (default: com.etherealgains.gymentry)
  SCHEME            Xcode scheme (default: App)
  CONFIGURATION     Build configuration (default: Release)
  IOS_PROJECT       Path to App.xcodeproj
  ARCHIVE_PATH      .xcarchive output path
  EXPORT_PATH       Export directory for IPA
  ASC_MIN_BUILD     Minimum next CURRENT_PROJECT_VERSION (floor; optional)
  ASC_SKIP_GIT_COMMIT  Set to 1 to skip post-upload commit+push of pbxproj
  ASC_KEY_ID        App Store Connect API Key ID
  ASC_ISSUER_ID     App Store Connect Issuer ID
  ASC_KEY_PATH      Path to AuthKey_<KEY_ID>.p8 (never commit this file)

Modern upload path: xcodebuild archive → exportArchive (destination=upload)
with ASC API key auth. Falls back to altool --upload-app if export upload is skipped.
EOF
}

log() { printf '==> %s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

run() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '[dry-run]'
    printf ' %q' "$@"
    printf '\n'
  else
    "$@"
  fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --skip-sync|--no-sync) SKIP_SYNC=1; DO_SYNC=0 ;;
    --archive-only) ARCHIVE_ONLY=1 ;;
    --bump-build) BUMP_BUILD=1 ;;
    --no-bump-build) BUMP_BUILD=0 ;;
    --no-commit) DO_GIT_COMMIT=0 ;;
    --min-build)
      shift
      [[ $# -gt 0 ]] || die "--min-build requires a non-negative integer (see --help)"
      MIN_BUILD_FLAG="$1"
      [[ "$MIN_BUILD_FLAG" =~ ^[0-9]+$ ]] || die "--min-build must be a non-negative integer, got: $MIN_BUILD_FLAG"
      ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown option: $1 (see --help)" ;;
  esac
  shift
done

if [[ -n "$ASC_MIN_BUILD" && ! "$ASC_MIN_BUILD" =~ ^[0-9]+$ ]]; then
  die "ASC_MIN_BUILD must be a non-negative integer, got: $ASC_MIN_BUILD"
fi

# --- Preflight: paths ---
[[ -d "$FRONTEND_DIR" ]] || die "frontend/ not found at $FRONTEND_DIR"
[[ -d "$IOS_PROJECT" ]] || die "Xcode project missing: $IOS_PROJECT"
[[ -f "${IOS_PROJECT}/project.pbxproj" ]] || die "project.pbxproj missing under $IOS_PROJECT"

SCHEME_FILE="${IOS_PROJECT}/xcshareddata/xcschemes/${SCHEME}.xcscheme"
if [[ ! -f "$SCHEME_FILE" ]]; then
  die "Shared scheme '${SCHEME}' not found at $SCHEME_FILE (expected scheme App)"
fi

command -v xcodebuild >/dev/null || die "xcodebuild not found (install Xcode + CLT)"
command -v xcrun >/dev/null || die "xcrun not found"

# --- Preflight: live-reload must not be set ---
assert_no_live_reload() {
  if [[ ! -f "$CAPACITOR_CONFIG" ]]; then
    die "Missing $CAPACITOR_CONFIG — run npm run cap:sync:ios:store first"
  fi
  if command -v node >/dev/null; then
    node "${FRONTEND_DIR}/scripts/assert-no-live-reload.js" \
      || die "Live-reload server.url is set; refuse to archive. Run: npm run cap:sync:ios:store"
  else
    if grep -q '"url"' "$CAPACITOR_CONFIG" 2>/dev/null; then
      die "capacitor.config.json appears to set server.url (live-reload). Run cap:sync:ios:store"
    fi
  fi
}

# --- Preflight: signing team present in project or env ---
assert_signing() {
  if ! grep -q "DEVELOPMENT_TEAM = ${TEAM_ID};" "${IOS_PROJECT}/project.pbxproj"; then
    warn "DEVELOPMENT_TEAM = ${TEAM_ID} not found in project.pbxproj"
    die "Missing or mismatched signing team. Set TEAM_ID or fix Xcode Signing (expected ${TEAM_ID})"
  fi
  if ! grep -q "PRODUCT_BUNDLE_IDENTIFIER = ${BUNDLE_ID};" "${IOS_PROJECT}/project.pbxproj"; then
    die "BUNDLE_ID ${BUNDLE_ID} not found in project.pbxproj"
  fi
  log "Signing OK: TEAM_ID=${TEAM_ID} BUNDLE_ID=${BUNDLE_ID} SCHEME=${SCHEME}"
}

# --- Build number: bump CURRENT_PROJECT_VERSION (App + widget) ---
# next = max(local_max+1, ASC_MIN_BUILD, --min-build). MARKETING_VERSION left alone.
max_current_project_version() {
  local pbxproj="$1"
  local max="" ver
  while IFS= read -r ver; do
    [[ -n "$ver" ]] || continue
    if [[ -z "$max" ]] || (( ver > max )); then
      max=$ver
    fi
  done < <(grep -oE 'CURRENT_PROJECT_VERSION = [0-9]+' "$pbxproj" | grep -oE '[0-9]+$' || true)
  [[ -n "$max" ]] || die "No CURRENT_PROJECT_VERSION entries found in $pbxproj"
  printf '%s' "$max"
}

# Print the larger of two non-negative integers.
max_int() {
  local a="$1" b="$2"
  if (( a > b )); then
    printf '%s' "$a"
  else
    printf '%s' "$b"
  fi
}

# Resolve floor from ASC_MIN_BUILD and/or --min-build; empty means no floor.
resolve_build_floor() {
  local floor=""
  if [[ -n "$ASC_MIN_BUILD" ]]; then
    floor="$ASC_MIN_BUILD"
  fi
  if [[ -n "$MIN_BUILD_FLAG" ]]; then
    if [[ -z "$floor" ]]; then
      floor="$MIN_BUILD_FLAG"
    else
      floor="$(max_int "$floor" "$MIN_BUILD_FLAG")"
    fi
  fi
  printf '%s' "$floor"
}

bump_build_number() {
  local pbxproj="${IOS_PROJECT}/project.pbxproj"
  [[ -f "$pbxproj" ]] || die "project.pbxproj missing: $pbxproj"

  local current candidate next floor floor_label
  current="$(max_current_project_version "$pbxproj")"
  candidate=$((current + 1))
  floor="$(resolve_build_floor)"
  if [[ -n "$floor" ]]; then
    next="$(max_int "$candidate" "$floor")"
    floor_label="$floor"
  else
    next="$candidate"
    floor_label="none"
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "Would bump CURRENT_PROJECT_VERSION: local_max=${current} floor=${floor_label} → next=${next} (all targets in project.pbxproj)"
    log "MARKETING_VERSION unchanged; pbxproj not written (dry-run)"
    return 0
  fi

  # macOS sed needs '', GNU sed does not — detect which we have.
  if sed --version >/dev/null 2>&1; then
    sed -i -E "s/CURRENT_PROJECT_VERSION = [0-9]+;/CURRENT_PROJECT_VERSION = ${next};/g" "$pbxproj"
  else
    sed -i '' -E "s/CURRENT_PROJECT_VERSION = [0-9]+;/CURRENT_PROJECT_VERSION = ${next};/g" "$pbxproj"
  fi

  # Verify every occurrence is now the new value (keeps App + WorkoutHabitWidget in sync).
  local after
  after="$(max_current_project_version "$pbxproj")"
  [[ "$after" == "$next" ]] || die "Bump failed: expected CURRENT_PROJECT_VERSION=${next}, found max=${after}"
  if grep -E 'CURRENT_PROJECT_VERSION = [0-9]+;' "$pbxproj" | grep -qvE "CURRENT_PROJECT_VERSION = ${next};"; then
    die "Bump left mismatched CURRENT_PROJECT_VERSION values in $pbxproj"
  fi

  log "Bumped CURRENT_PROJECT_VERSION: local_max=${current} floor=${floor_label} → next=${next} (App + WorkoutHabitWidget; MARKETING_VERSION unchanged)"
}

# --- After successful upload: commit+push only the bumped project.pbxproj ---
commit_and_push_build_bump() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    return 0
  fi
  if [[ "$DO_GIT_COMMIT" -eq 0 ]]; then
    log "Skipping git commit of build bump (ASC_SKIP_GIT_COMMIT=1 or --no-commit)"
    return 0
  fi

  command -v git >/dev/null || die "git not found; cannot commit build bump (set ASC_SKIP_GIT_COMMIT=1 to skip)"
  git -C "$ROOT_DIR" rev-parse --git-dir >/dev/null 2>&1 \
    || die "Not a git repository at $ROOT_DIR; cannot commit build bump"

  local pbxproj="${ROOT_DIR}/${PBXPROJ_REL}"
  [[ -f "$pbxproj" ]] || die "project.pbxproj missing for git commit: $pbxproj"

  # Nothing to commit if this path matches HEAD.
  if git -C "$ROOT_DIR" diff --quiet HEAD -- "$PBXPROJ_REL" \
    && git -C "$ROOT_DIR" diff --cached --quiet -- "$PBXPROJ_REL"; then
    log "No changes in ${PBXPROJ_REL}; skipping git commit"
    return 0
  fi

  # Refuse if other paths are already staged — a bare commit would include them.
  local other_staged
  other_staged="$(
    git -C "$ROOT_DIR" diff --cached --name-only \
      | grep -v -F -x -- "$PBXPROJ_REL" || true
  )"
  if [[ -n "$other_staged" ]]; then
    die "Refusing git commit: other staged files present besides ${PBXPROJ_REL}:
${other_staged}
Unstage them (git restore --staged <path>) or re-run with --no-commit / ASC_SKIP_GIT_COMMIT=1."
  fi

  # Stage only this path (other unstaged dirty files stay out of the commit).
  git -C "$ROOT_DIR" add -- "$PBXPROJ_REL"

  # Re-check staged set after add — must be exactly the pbxproj.
  local staged
  staged="$(git -C "$ROOT_DIR" diff --cached --name-only)"
  if [[ "$staged" != "$PBXPROJ_REL" ]]; then
    git -C "$ROOT_DIR" restore --staged -- "$PBXPROJ_REL" 2>/dev/null || true
    die "Refusing git commit: staged files are not only ${PBXPROJ_REL}:
${staged}"
  fi

  local version
  version="$(max_current_project_version "$pbxproj")"
  local msg="chore(ios): bump CURRENT_PROJECT_VERSION to ${version}"

  # Path-limited commit so only this file is included even if the index changes.
  git -C "$ROOT_DIR" commit --only -m "$msg" -- "$PBXPROJ_REL" \
    || die "git commit failed for ${PBXPROJ_REL}"

  local committed
  committed="$(git -C "$ROOT_DIR" show --pretty='' --name-only --no-renames HEAD)"
  if [[ "$committed" != "$PBXPROJ_REL" ]]; then
    die "Unexpected: last commit included more than ${PBXPROJ_REL}:
${committed}
Fix the commit manually before pushing."
  fi

  local branch upstream
  branch="$(git -C "$ROOT_DIR" rev-parse --abbrev-ref HEAD)"
  if ! upstream="$(git -C "$ROOT_DIR" rev-parse --abbrev-ref '@{upstream}' 2>/dev/null)"; then
    die "Build bump committed locally (${msg}), but branch '${branch}' has no upstream.
Push manually: git push -u origin ${branch}"
  fi

  log "Pushing build bump to ${upstream}…"
  if ! git -C "$ROOT_DIR" push; then
    die "git push failed after committing build bump (${msg}).
Commit is local on '${branch}'; push manually: git push"
  fi
  log "Committed and pushed: ${msg}"
}

# --- Preflight: ASC API credentials (upload) ---
assert_asc_credentials() {
  [[ -n "$ASC_KEY_ID" ]] || die "ASC_KEY_ID is required for upload (App Store Connect API Key ID)"
  [[ -n "$ASC_ISSUER_ID" ]] || die "ASC_ISSUER_ID is required for upload"
  [[ -n "$ASC_KEY_PATH" ]] || die "ASC_KEY_PATH is required (path to AuthKey_${ASC_KEY_ID:-XXXXXX}.p8)"
  [[ -f "$ASC_KEY_PATH" ]] || die "ASC_KEY_PATH file not found: $ASC_KEY_PATH"
  case "$ASC_KEY_PATH" in
    *.p8) ;;
    *) warn "ASC_KEY_PATH does not end in .p8 — Apple AuthKey files are normally AuthKey_<KEY_ID>.p8" ;;
  esac
  log "ASC API key OK: KEY_ID=${ASC_KEY_ID} path=${ASC_KEY_PATH}"
}

write_export_options() {
  local destination="$1" # upload | export
  mkdir -p "$(dirname "$EXPORT_OPTIONS_PLIST")"
  cat >"$EXPORT_OPTIONS_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key>
	<string>app-store-connect</string>
	<key>destination</key>
	<string>${destination}</string>
	<key>teamID</key>
	<string>${TEAM_ID}</string>
	<key>signingStyle</key>
	<string>automatic</string>
	<key>uploadSymbols</key>
	<true/>
	<key>manageAppVersionAndBuildNumber</key>
	<false/>
</dict>
</plist>
EOF
  log "Wrote ExportOptions.plist (destination=${destination}) → ${EXPORT_OPTIONS_PLIST}"
}

auth_args=()
if [[ -n "$ASC_KEY_ID" && -n "$ASC_ISSUER_ID" && -n "$ASC_KEY_PATH" ]]; then
  auth_args=(
    -authenticationKeyID "$ASC_KEY_ID"
    -authenticationKeyIssuerID "$ASC_ISSUER_ID"
    -authenticationKeyPath "$ASC_KEY_PATH"
  )
fi

log "Repo root: $ROOT_DIR"
log "Project:   $IOS_PROJECT"
log "Archive:   $ARCHIVE_PATH"
log "Dry-run:   $DRY_RUN  skip-sync: $SKIP_SYNC  archive-only: $ARCHIVE_ONLY  bump-build: $BUMP_BUILD  git-commit: $DO_GIT_COMMIT"

assert_signing

if [[ "$DO_SYNC" -eq 1 ]]; then
  log "Running cap:sync:ios:store (clears live-reload server.url)"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '[dry-run] (cd %q && npm run cap:sync:ios:store)\n' "$ROOT_DIR"
  else
    (cd "$ROOT_DIR" && npm run cap:sync:ios:store)
  fi
else
  log "Skipping sync (--skip-sync); still checking capacitor.config.json"
fi

# Always refuse archive if live-reload is present (even on dry-run when config exists)
if [[ "$DRY_RUN" -eq 1 && ! -f "$CAPACITOR_CONFIG" ]]; then
  warn "capacitor.config.json missing (expected after sync) — skip live-reload check in dry-run"
else
  assert_no_live_reload
fi

if [[ "$BUMP_BUILD" -eq 1 ]]; then
  bump_build_number
else
  log "Skipping build bump (--no-bump-build); CURRENT_PROJECT_VERSION left as-is"
fi

if [[ "$ARCHIVE_ONLY" -eq 0 ]]; then
  EXPORT_DESTINATION="upload"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    if [[ -z "$ASC_KEY_ID" || -z "$ASC_ISSUER_ID" || -z "$ASC_KEY_PATH" || ! -f "${ASC_KEY_PATH:-}" ]]; then
      warn "ASC credentials incomplete — real upload would fail. Set ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH"
      auth_args=()
    else
      assert_asc_credentials
    fi
  else
    assert_asc_credentials
  fi
else
  EXPORT_DESTINATION="export"
  if [[ -z "$ASC_KEY_ID" || -z "$ASC_ISSUER_ID" || -z "$ASC_KEY_PATH" ]]; then
    warn "ASC credentials not fully set; archive/export will rely on local Xcode signing only"
    auth_args=()
  fi
fi

if [[ "$DRY_RUN" -eq 0 ]]; then
  mkdir -p "$BUILD_DIR" "$EXPORT_PATH"
  write_export_options "$EXPORT_DESTINATION"
else
  mkdir -p "$BUILD_DIR"
  write_export_options "$EXPORT_DESTINATION"
  log "Dry-run: ExportOptions written for inspection; archive/upload commands printed only"
fi

log "Archiving (${CONFIGURATION} / generic iOS)…"
ARCHIVE_CMD=(
  xcodebuild
  -project "$IOS_PROJECT"
  -scheme "$SCHEME"
  -configuration "$CONFIGURATION"
  -destination "generic/platform=iOS"
  -archivePath "$ARCHIVE_PATH"
  -allowProvisioningUpdates
  archive
)
if [[ ${#auth_args[@]} -gt 0 ]]; then
  ARCHIVE_CMD+=("${auth_args[@]}")
fi
run "${ARCHIVE_CMD[@]}"

log "Exporting for App Store Connect (destination=${EXPORT_DESTINATION})…"
EXPORT_CMD=(
  xcodebuild
  -exportArchive
  -archivePath "$ARCHIVE_PATH"
  -exportPath "$EXPORT_PATH"
  -exportOptionsPlist "$EXPORT_OPTIONS_PLIST"
  -allowProvisioningUpdates
)
if [[ ${#auth_args[@]} -gt 0 ]]; then
  EXPORT_CMD+=("${auth_args[@]}")
fi
run "${EXPORT_CMD[@]}"

if [[ "$ARCHIVE_ONLY" -eq 1 ]]; then
  log "Archive-only done. IPA (if exported) under: $EXPORT_PATH"
  exit 0
fi

# When destination=upload, exportArchive already uploaded. Still offer altool verification path
# if an IPA remains (destination=export) or user wants an explicit upload retry.
IPA_PATH="$(find "$EXPORT_PATH" -maxdepth 1 -name '*.ipa' 2>/dev/null | head -n 1 || true)"

if [[ "$EXPORT_DESTINATION" == "upload" ]]; then
  log "Export destination was upload — App Store Connect should have received the build."
  log "Check App Store Connect → TestFlight for processing."
  if [[ -n "$IPA_PATH" ]]; then
    log "Local IPA also present: $IPA_PATH"
  fi
  commit_and_push_build_bump
  exit 0
fi

[[ -n "$IPA_PATH" ]] || die "No .ipa found under $EXPORT_PATH after export"
log "Uploading IPA via altool: $IPA_PATH"
# API key: altool looks up AuthKey_<id>.p8 in ASC_KEY_PATH's directory or ~/.private_keys
ALTOOL_CMD=(
  xcrun altool
  --upload-app
  --type ios
  --file "$IPA_PATH"
  --apiKey "$ASC_KEY_ID"
  --apiIssuer "$ASC_ISSUER_ID"
)
# Ensure altool can find the .p8 (it searches cwd, ~/private_keys, ~/.appstoreconnect/private_keys)
KEY_DIR="$(cd "$(dirname "$ASC_KEY_PATH")" && pwd)"
export API_PRIVATE_KEYS_DIR="${API_PRIVATE_KEYS_DIR:-$KEY_DIR}"
run env API_PRIVATE_KEYS_DIR="$API_PRIVATE_KEYS_DIR" "${ALTOOL_CMD[@]}"

log "Upload submitted. Wait for processing in App Store Connect → TestFlight."
commit_and_push_build_bump
