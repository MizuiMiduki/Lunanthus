#!/bin/bash
set -e

REPO_URL="https://github.com/MizuiMiduki/Lunanthus.git"
REMOTE_NAME="lunanthus_origin"
CHECK_ONLY=false

if [ "${1:-}" = "--check" ]; then
  CHECK_ONLY=true
fi

PATHS=(
  "lunanthus/spa/"
  "lunanthus/pwa/sw.js"
  "lunanthus/router.js"
  "lunanthus/about/lunanthus_about.json"
)

read_version() {
  sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1
}

LOCAL_VERSION="unknown"
if [ -f "lunanthus/about/lunanthus_about.json" ]; then
  LOCAL_VERSION="$(read_version < "lunanthus/about/lunanthus_about.json")"
fi

if ! git remote get-url "$REMOTE_NAME" >/dev/null 2>&1; then
  git remote add "$REMOTE_NAME" "$REPO_URL"
fi

git fetch "$REMOTE_NAME"

REMOTE_VERSION="$(git show "$REMOTE_NAME/main:lunanthus/about/lunanthus_about.json" | read_version || echo "unknown")"

if [ "$CHECK_ONLY" = true ]; then
  echo "Current version: $LOCAL_VERSION"
  echo "Latest version:  $REMOTE_VERSION"
  if [ "$LOCAL_VERSION" = "$REMOTE_VERSION" ]; then
    echo "Lunanthus is up to date."
  else
    echo "Update available ($LOCAL_VERSION -> $REMOTE_VERSION). Run 'bash lunanthus/about/lunanthus_update.sh' to update."
  fi
  exit 0
fi

git checkout "$REMOTE_NAME/main" -- "${PATHS[@]}"

UPDATED_VERSION="$(read_version < "lunanthus/about/lunanthus_about.json")"
echo "Update complete! ($LOCAL_VERSION -> $UPDATED_VERSION)"

