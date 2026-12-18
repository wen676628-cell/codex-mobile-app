#!/usr/bin/env python3
"""Add a release signing config that reads credentials from the environment."""

from __future__ import annotations

import re
import sys
from pathlib import Path


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: configure-android-signing.py <android/app/build.gradle>")

    path = Path(sys.argv[1])
    text = path.read_text(encoding="utf-8")

    if "signingConfigs.release" in text:
        print("release signing already configured")
        return

    release_config = """
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }"""

    signing_pattern = re.compile(
        r"(signingConfigs\s*\{\s*debug\s*\{.*?\n\s*\})",
        re.DOTALL,
    )
    text, count = signing_pattern.subn(
        lambda match: match.group(1) + release_config,
        text,
        count=1,
    )
    if count != 1:
        raise SystemExit("could not locate signingConfigs.debug in build.gradle")

    release_pattern = re.compile(
        r"(buildTypes\s*\{.*?release\s*\{.*?)signingConfig\s+signingConfigs\.debug",
        re.DOTALL,
    )
    text, count = release_pattern.subn(
        r"\1signingConfig signingConfigs.release",
        text,
        count=1,
    )
    if count != 1:
        raise SystemExit("could not locate release signingConfig in build.gradle")

    path.write_text(text, encoding="utf-8")
    print("configured release signing")


if __name__ == "__main__":
    main()
