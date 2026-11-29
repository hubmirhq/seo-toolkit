"""Build deterministic, dependency-free WebExtension ZIPs from an explicit file list."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "assets/toolkit-16.png",
    "assets/toolkit-32.png",
    "assets/toolkit-48.png",
    "assets/toolkit-128.png",
    "src/extension/popup.css",
    "src/extension/popup.html",
    "src/extension/popup.mjs",
    "src/extension/report.mjs",
    "src/extension/ui.mjs",
    "src/tools/content.mjs",
    "src/tools/csv.mjs",
    "src/tools/metadata.mjs",
    "src/tools/network.mjs",
    "src/tools/snapshot.mjs",
    "src/tools/urls.mjs",
)


def entry(archive, name, data):
    info = ZipInfo(name, (2020, 1, 1, 0, 0, 0))
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compress_type=ZIP_STORED)


def build(output):
    output.mkdir(parents=True, exist_ok=True)
    checksums = []
    for target in ("chromium", "firefox"):
        manifest = (ROOT / "manifests" / f"{target}.json").read_bytes()
        assert json.loads(manifest)["version"] == json.loads((ROOT / "package.json").read_text())["version"]
        path = output / f"seo-toolkit-{target}.zip"
        with ZipFile(path, "w") as archive:
            entry(archive, "manifest.json", manifest)
            for name in sorted(FILES):
                entry(archive, name, (ROOT / name).read_bytes())
            for name in ("LICENSE", "TRADEMARKS.md"):
                entry(archive, name, (ROOT / name).read_bytes())
        checksums.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}")
    (output / "SHA256SUMS.txt").write_bytes(("\n".join(checksums) + "\n").encode("ascii"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    build(parser.parse_args().output)
