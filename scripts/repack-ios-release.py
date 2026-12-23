#!/usr/bin/env python3
"""Repack an unsigned iOS app shell with a freshly exported JS bundle.

The native iOS shell is unchanged between 1.6.0 and 1.6.2, so CI can produce a
new unsigned IPA and simulator zip on a Linux runner even when macOS runners
are unavailable. The resulting IPA is unsigned and still requires re-signing.
"""

import argparse
import hashlib
import json
import plistlib
import zipfile
from pathlib import Path


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_metadata(app_json: Path):
    expo = json.loads(app_json.read_text(encoding="utf-8"))["expo"]
    version = expo["version"]
    build = str(expo["ios"]["buildNumber"])
    version_code = int(expo["android"]["versionCode"])
    info_plist = expo.get("ios", {}).get("infoPlist", {})
    prompts = {
        key: value
        for key, value in info_plist.items()
        if key.endswith("UsageDescription") and isinstance(value, str)
    }
    plugin_permissions: dict[str, str] = {}
    for plugin in expo.get("plugins", []):
        if not isinstance(plugin, list) or len(plugin) < 2 or not isinstance(plugin[1], dict):
            continue
        if plugin[0] == "expo-camera" and isinstance(plugin[1].get("cameraPermission"), str):
            plugin_permissions["expo-camera"] = plugin[1]["cameraPermission"]
        if plugin[0] == "expo-local-authentication" and isinstance(
            plugin[1].get("faceIDPermission"), str
        ):
            plugin_permissions["expo-local-authentication"] = plugin[1]["faceIDPermission"]
    return version, build, version_code, prompts, plugin_permissions


def patch_info(data: bytes, version: str, build: str, prompts: dict[str, str]) -> bytes:
    info = plistlib.loads(data)
    info["CFBundleShortVersionString"] = version
    info["CFBundleVersion"] = build
    info.update(prompts)
    return plistlib.dumps(info, fmt=plistlib.FMT_BINARY, sort_keys=False)


def patch_config(
    data: bytes,
    version: str,
    build: str,
    version_code: int,
    prompts: dict[str, str],
    plugin_permissions: dict[str, str],
) -> bytes:
    config = json.loads(data.decode("utf-8"))
    config["version"] = version
    config.setdefault("ios", {})["buildNumber"] = build
    config.setdefault("android", {})["versionCode"] = version_code
    config["ios"].setdefault("infoPlist", {}).update(prompts)
    for plugin in config.get("plugins", []):
        if not isinstance(plugin, list) or len(plugin) < 2 or not isinstance(plugin[1], dict):
            continue
        if plugin[0] in plugin_permissions:
            if plugin[0] == "expo-camera":
                plugin[1]["cameraPermission"] = plugin_permissions[plugin[0]]
            if plugin[0] == "expo-local-authentication":
                plugin[1]["faceIDPermission"] = plugin_permissions[plugin[0]]
    return json.dumps(config, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def patch_archive(
    source: Path,
    destination: Path,
    app_prefix: str,
    bundle_bytes: bytes,
    assets: dict[str, bytes],
    version: str,
    build: str,
    version_code: int,
    prompts: dict[str, str],
    plugin_permissions: dict[str, str],
) -> None:
    main_path = f"{app_prefix}main.jsbundle"
    info_path = f"{app_prefix}Info.plist"
    config_path = f"{app_prefix}EXConstants.bundle/app.config"
    asset_prefix = f"{app_prefix}assets/"

    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(source, "r") as zin:
        replace = {main_path}
        data_by_path = {main_path: bundle_bytes}

        data_by_path[info_path] = patch_info(zin.read(info_path), version, build, prompts)
        replace.add(info_path)

        if config_path in zin.namelist():
            data_by_path[config_path] = patch_config(
                zin.read(config_path),
                version,
                build,
                version_code,
                prompts,
                plugin_permissions,
            )
            replace.add(config_path)

        for rel, content in assets.items():
            full = asset_prefix + rel
            replace.add(full)
            data_by_path[full] = content

        existing_dirs = {name for name in zin.namelist() if name.endswith("/")}
        required_dirs = set()
        for full in data_by_path:
            parent = full.rsplit("/", 1)[0] + "/"
            while parent and parent not in existing_dirs:
                required_dirs.add(parent)
                parent = parent.rsplit("/", 2)[0] + "/" if parent.count("/") > 1 else ""

        with zipfile.ZipFile(destination, "w") as zout:
            zout.comment = zin.comment
            for info in zin.infolist():
                if info.filename in replace:
                    continue
                zout.writestr(info, zin.read(info.filename))

            for dirname in sorted(required_dirs):
                dir_info = zipfile.ZipInfo(dirname)
                dir_info.external_attr = 0o40755 << 16
                dir_info.compress_type = zipfile.ZIP_STORED
                zout.writestr(dir_info, b"")

            for full, content in data_by_path.items():
                if full in zin.namelist():
                    zout.writestr(zin.getinfo(full), content)
                else:
                    file_info = zipfile.ZipInfo(full)
                    file_info.external_attr = 0o100644 << 16
                    file_info.compress_type = zipfile.ZIP_DEFLATED
                    zout.writestr(file_info, content)

    with zipfile.ZipFile(destination, "r") as zout:
        bad = zout.testzip()
        if bad:
            raise RuntimeError(f"corrupt entry in {destination}: {bad}")
        if zout.read(main_path) != bundle_bytes:
            raise RuntimeError(f"bundle verification failed: {destination}")
        info = plistlib.loads(zout.read(info_path))
        if info["CFBundleShortVersionString"] != version or info["CFBundleVersion"] != build:
            raise RuntimeError(f"Info.plist version verification failed: {destination}")
        for key, value in prompts.items():
            if info.get(key) != value:
                raise RuntimeError(f"Info.plist prompt verification failed: {key}")
        executable = info.get("CFBundleExecutable")
        if not executable or f"{app_prefix}{executable}" not in zout.namelist():
            raise RuntimeError(f"executable missing: {destination}")
        for rel, content in assets.items():
            if zout.read(asset_prefix + rel) != content:
                raise RuntimeError(f"asset verification failed: {rel}")

    print(
        json.dumps(
            {
                "path": str(destination),
                "size": destination.stat().st_size,
                "sha256": digest(destination),
                "entries": len(zipfile.ZipFile(destination).namelist()),
                "version": version,
                "build": build,
            },
            ensure_ascii=False,
        )
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-ipa", type=Path, required=True)
    parser.add_argument("--base-simulator", type=Path, required=True)
    parser.add_argument("--bundle-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--app-json", type=Path, required=True)
    args = parser.parse_args()

    version, build, version_code, prompts, plugin_permissions = load_metadata(args.app_json)
    bundle_bytes = (args.bundle_dir / "main.jsbundle").read_bytes()
    asset_root = args.bundle_dir / "assets"
    assets = {
        path.relative_to(asset_root).as_posix(): path.read_bytes()
        for path in asset_root.rglob("*")
        if path.is_file()
    }

    patch_archive(
        args.base_ipa,
        args.output_dir / f"CodexMobile-{version}-ios-unsigned.ipa",
        "Payload/CodexMobile.app/",
        bundle_bytes,
        assets,
        version,
        build,
        version_code,
        prompts,
        plugin_permissions,
    )
    patch_archive(
        args.base_simulator,
        args.output_dir / f"CodexMobile-{version}-ios-simulator.zip",
        "CodexMobile.app/",
        bundle_bytes,
        assets,
        version,
        build,
        version_code,
        prompts,
        plugin_permissions,
    )


if __name__ == "__main__":
    main()
