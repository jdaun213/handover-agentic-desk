#!/usr/bin/env python3
"""Build Handover's published files for the address it will be served from.

The agent network names the landlord office by its full URL, and the manifest lists the
origins the runtime may contact, so both depend on where the site is deployed. This
script fills them in, then runs the challenge's own build and validator, so the files are
generated, never hand-edited.

    python3 scripts/build_site.py                       # local demo: landlord on :8081
    python3 scripts/build_site.py --origin https://jun.github.io/handover
                                                        # deployed: landlord at /landlord/

Options
    --origin    Where the desk itself is served (default http://127.0.0.1:8080).
    --landlord  Where the landlord office is served: a full URL for a second origin, or
                "same" to put it under /landlord/ on the same origin (default: second
                origin on port 8081 for local work).
    --node      The node binary to use (default: node on PATH).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent.parent
SKILL = Path(os.environ.get("AGENTIFY_SKILL", HERE.parent.parent.parent / "work/agentic-web-main/skills/agentify-website"))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="http://127.0.0.1:8080")
    parser.add_argument("--landlord", default=None, help='A full URL, or "same"')
    parser.add_argument("--node", default=shutil.which("node") or "node")
    args = parser.parse_args()

    origin = args.origin.rstrip("/")
    if args.landlord == "same" or args.landlord is None:
        # Local work: the landlord lives on its own port, which makes it a second origin,
        # so the peer call in the demo is a real cross-origin call.
        landlord_url = "http://127.0.0.1:8081/hanbit_office" if args.landlord is None else f"{origin}/landlord/hanbit_office"
    else:
        landlord_url = args.landlord.rstrip("/")
    landlord_origin = "/".join(landlord_url.split("/")[:3])

    # The build names the partner tool after the partner URL's path, so the instructions
    # have to name the same tool this deployment ends up with.
    landlord_tool = re.sub(r"[^A-Za-z0-9]+", "_", urlsplit(landlord_url).path.strip("/")).strip("_")

    hocon_tmpl = (HERE / "handover.hocon.tmpl").read_text(encoding="utf-8")
    hocon = hocon_tmpl.replace("__LANDLORD_URL__", landlord_url).replace("__LANDLORD_TOOL__", landlord_tool)
    (HERE / "handover.hocon").write_text(hocon, encoding="utf-8")

    manifest = json.loads((HERE / "agent-manifest.tmpl.json").read_text(encoding="utf-8"))
    manifest["allowed_peers"] = sorted({landlord_origin})
    (HERE / "agent-manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    bridge_src = HERE / "bridge" / "bridge-actions.js"
    if bridge_src.exists() and "__LANDLORD_ORIGIN__" in bridge_src.read_text(encoding="utf-8"):
        text = bridge_src.read_text(encoding="utf-8").replace("__LANDLORD_ORIGIN__", landlord_origin)
        bridge_src.write_text(text, encoding="utf-8")

    build = SKILL / "scripts" / "build_network.mjs"
    if not build.exists():
        print(f"build_network.mjs not found at {build}. Set AGENTIFY_SKILL to the skill folder.", file=sys.stderr)
        return 2

    print(f"Building for origin {origin} with the landlord office at {landlord_url}")
    result = subprocess.run(
        [args.node, str(build), str(HERE / "handover.hocon"), "--manifest", str(HERE / "agent-manifest.json")],
        cwd=HERE,
    )
    return result.returncode


if __name__ == "__main__":
    sys.exit(main())
