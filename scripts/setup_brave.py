#!/usr/bin/env python3
"""Set up the Tabcapd helper for the current user's Brave Flatpak."""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


def install(destination, content, mode):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as staging:
        temporary = Path(staging) / destination.name
        temporary.write_bytes(content)
        temporary.chmod(mode)
        temporary.replace(destination)


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    app_id = "com.brave.Browser"
    if not shutil.which("flatpak") or subprocess.run(
        ["flatpak", "info", app_id], capture_output=True
    ).returncode != 0:
        raise SystemExit("This setup needs the Brave Flatpak on Linux.")

    repo = Path(__file__).resolve().parents[1]
    extension = repo / "extension"
    target = repo / "target"
    binary = target / "debug" / "tabcapd"
    if cargo := shutil.which("cargo"):
        subprocess.run(
            [cargo, "build", "--locked", "--target-dir", str(target)], cwd=repo, check=True
        )
    elif not binary.is_file() or not os.access(binary, os.X_OK):
        raise SystemExit("Install Rust and Cargo, then run this setup again.")

    # The public manifest key keeps the unpacked extension ID stable across paths.
    key = json.loads((extension / "manifest.json").read_text(encoding="utf-8"))["key"]
    digest = hashlib.sha256(base64.b64decode(key, validate=True)).hexdigest()[:32]
    extension_id = digest.translate(str.maketrans("0123456789abcdef", "abcdefghijklmnop"))

    app = Path.home() / ".var" / "app" / app_id
    helper = app / "data" / "tabcapd" / "tabcapd"
    hosts = app / "config" / "BraveSoftware" / "Brave-Browser" / "NativeMessagingHosts"
    native_name = "dev.tabcapd.host"
    registration = {
        "name": native_name,
        "description": "Tabcapd local helper",
        "path": str(helper),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{extension_id}/"],
    }
    install(helper, binary.read_bytes(), 0o755)
    install(hosts / f"{native_name}.json", (json.dumps(registration, indent=2) + "\n").encode(), 0o644)

    print("Tabcapd helper installed for Brave Flatpak.")
    print("In brave://extensions, turn on Developer mode, then choose Load unpacked.")
    print(f"Select this folder: {extension}")
    print("Open Tabcapd from the extensions menu and look for 'Helper connected'.")


if __name__ == "__main__":
    main()
