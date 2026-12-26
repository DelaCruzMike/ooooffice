#!/usr/bin/env bash
# Builds the installation file people download, signed with the key in ANDROID_KEY / ANDROID_KEY_PASSWORD.
# Runs on GitHub's build machines: build-app.sh <where to put it> [more Gradle tasks]
set -euo pipefail
out=$(realpath -m "$1"); shift
cd "$(dirname "$0")"
export APP_KEY_FILE; APP_KEY_FILE=$(mktemp); trap 'rm -f "$APP_KEY_FILE"' EXIT
printf '%s' "$ANDROID_KEY" | base64 -d > "$APP_KEY_FILE"
gradle --no-daemon --console=plain :app:assembleRelease "$@"
cp app/build/outputs/apk/release/app-release.apk "$out"
"$(ls -d "$ANDROID_HOME"/build-tools/36.* | tail -1)/apksigner" verify "$out"
