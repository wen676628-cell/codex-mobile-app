#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-1.5.0}"
MOBILE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$MOBILE_DIR/../.." && pwd)"
ARTIFACTS="$REPO_ROOT/artifacts"

mkdir -p "$ARTIFACTS"
cd "$MOBILE_DIR"

WORKSPACE="$(find ios -maxdepth 1 -name '*.xcworkspace' ! -name 'Pods.xcworkspace' | head -n 1)"
if [[ -z "$WORKSPACE" ]]; then
  echo "No iOS workspace found" >&2
  exit 1
fi

SCHEME="$(xcodebuild -workspace "$WORKSPACE" -list -json | python3 -c '
import json, sys
data = json.load(sys.stdin)
container = data.get("workspace") or data.get("project") or {}
schemes = container.get("schemes") or []
for scheme in schemes:
    if scheme != "Pods":
        print(scheme)
        break
')"
if [[ -z "$SCHEME" ]]; then
  echo "No iOS scheme found" >&2
  exit 1
fi

echo "Building $SCHEME from $WORKSPACE"

xcodebuild -quiet \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/build/simulator \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  build

SIM_APP="$(find ios/build/simulator/Build/Products/Release-iphonesimulator -maxdepth 1 -name '*.app' | head -n 1)"
if [[ -z "$SIM_APP" ]]; then
  echo "Simulator .app not found" >&2
  exit 1
fi
ditto -c -k --sequesterRsrc --keepParent "$SIM_APP" \
  "$ARTIFACTS/CodexMobile-${VERSION}-ios-simulator.zip"

xcodebuild -quiet \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphoneos \
  -destination 'generic/platform=iOS' \
  -derivedDataPath ios/build/device \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  build

DEVICE_APP="$(find ios/build/device/Build/Products/Release-iphoneos -maxdepth 1 -name '*.app' | head -n 1)"
if [[ -z "$DEVICE_APP" ]]; then
  echo "Device .app not found" >&2
  exit 1
fi

rm -rf ios/build/ipa
mkdir -p ios/build/ipa/Payload
cp -R "$DEVICE_APP" ios/build/ipa/Payload/
pushd ios/build/ipa >/dev/null
zip -qry "$ARTIFACTS/CodexMobile-${VERSION}-ios-unsigned.ipa" Payload
popd >/dev/null

ls -lh "$ARTIFACTS"/CodexMobile-"${VERSION}"-ios-*
