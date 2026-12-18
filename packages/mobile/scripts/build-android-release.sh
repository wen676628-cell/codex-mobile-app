#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-1.5.0}"
MOBILE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$MOBILE_DIR/../.." && pwd)"
ARTIFACTS="$REPO_ROOT/artifacts"

mkdir -p "$ARTIFACTS"
cd "$MOBILE_DIR"

bunx expo prebuild --platform android --no-install --clean
python3 scripts/configure-android-signing.py android/app/build.gradle

pushd android >/dev/null
./gradlew --no-daemon clean assembleRelease bundleRelease \
  -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
popd >/dev/null

cp android/app/build/outputs/apk/release/app-release.apk \
  "$ARTIFACTS/CodexMobile-${VERSION}-android.apk"
cp android/app/build/outputs/bundle/release/app-release.aab \
  "$ARTIFACTS/CodexMobile-${VERSION}-android.aab"

ls -lh "$ARTIFACTS"/CodexMobile-"${VERSION}"-android.*
