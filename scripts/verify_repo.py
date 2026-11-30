#!/usr/bin/env python3
"""
Local repository integrity verifier (runs on stock Python 3.9+ without Node/Docker).
Checks:
  1. Required monorepo files & legacy backup presence
  2. Valid JSON syntax across all *.json files
  3. Valid Python AST syntax across all *.py files
  4. Internal TypeScript relative & @/ import resolution
  5. Workspace package name consistency
"""
from __future__ import annotations

import ast
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ERRORS = []


def fail(msg: str) -> None:
    ERRORS.append(msg)
    print(f"[FAIL] {msg}")


def ok(msg: str) -> None:
    print(f"[ OK ] {msg}")


def check_required_files() -> None:
    required = [
        "package.json",
        "pnpm-workspace.yaml",
        "docker-compose.yml",
        ".github/workflows/ci.yml",
        ".env.example",
        "README.md",
        "legacy/index.html",
        "packages/creative-schema/package.json",
        "packages/creative-schema/src/index.ts",
        "packages/wasm-imaging/Cargo.toml",
        "packages/wasm-imaging/src/lib.rs",
        "apps/web/package.json",
        "apps/web/next.config.ts",
        "apps/web/vercel.json",
        "apps/web/public/studio-core.html",
        "apps/web/public/creative-os-backend-bridge.js",
        "apps/web/src/app/v2-preview/page.tsx",
        "apps/web/src/app/api/health/route.ts",
        "services/ai-vision/app/main.py",
        "services/ai-vision/Dockerfile",
        "services/render-engine/package.json",
        "services/render-engine/src/index.ts",
        "services/render-engine/Dockerfile",
    ]
    missing = [rel for rel in required if not (ROOT / rel).exists()]
    if missing:
        for m in missing:
            fail(f"Missing required file: {m}")
    else:
        ok(f"All {len(required)} required monorepo files exist.")


def check_json_files() -> None:
    count = 0
    for path in ROOT.rglob("*.json"):
        if "node_modules" in path.parts or ".next" in path.parts:
            continue
        count += 1
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            fail(f"Invalid JSON in {path.relative_to(ROOT)}: {exc}")
    ok(f"Validated {count} JSON files.")


def check_python_ast() -> None:
    count = 0
    for path in ROOT.rglob("*.py"):
        if ".venv" in path.parts or "__pycache__" in path.parts:
            continue
        count += 1
        try:
            ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        except SyntaxError as exc:
            fail(f"Python syntax error in {path.relative_to(ROOT)}: {exc}")
    ok(f"Validated Python AST for {count} files.")


def resolve_ts_target(base_file: Path, spec: str) -> bool:
    if spec.startswith("@/"):
        target = ROOT / "apps" / "web" / "src" / spec[2:]
    elif spec.startswith("."):
        target = (base_file.parent / spec).resolve()
    else:
        return True  # external / workspace package

    candidates = [
        target,
        target.with_suffix(".ts"),
        target.with_suffix(".tsx"),
        target / "index.ts",
        target / "index.tsx",
    ]
    return any(c.exists() for c in candidates)


def check_ts_imports() -> None:
    import_re = re.compile(r"""(?:from|import)\s+['"]([^'"]+)['"]""")
    checked = 0
    for ext in ("*.ts", "*.tsx"):
        for path in ROOT.rglob(ext):
            if "node_modules" in path.parts or ".next" in path.parts or "legacy" in path.parts:
                continue
            text = path.read_text(encoding="utf-8")
            for match in import_re.finditer(text):
                spec = match.group(1)
                if spec.startswith((".", "@/")):
                    checked += 1
                    if not resolve_ts_target(path, spec):
                        fail(
                            f"Unresolved TS import '{spec}' in {path.relative_to(ROOT)}"
                        )
    ok(f"Verified {checked} internal TypeScript/TSX imports.")


def check_workspace_deps() -> None:
    web_pkg = json.loads((ROOT / "apps/web/package.json").read_text(encoding="utf-8"))
    render_pkg = json.loads(
        (ROOT / "services/render-engine/package.json").read_text(encoding="utf-8")
    )
    schema_pkg = json.loads(
        (ROOT / "packages/creative-schema/package.json").read_text(encoding="utf-8")
    )
    schema_name = schema_pkg["name"]
    for name, pkg in [("apps/web", web_pkg), ("services/render-engine", render_pkg)]:
        if schema_name not in pkg.get("dependencies", {}):
            fail(f"{name}/package.json does not depend on {schema_name}")
    ok(f"Workspace schema dependency ({schema_name}) linked across TS apps.")


def main() -> int:
    print(f"=== ETSTUR Creative OS 2.0 Repo Verifier ({ROOT}) ===")
    check_required_files()
    check_json_files()
    check_python_ast()
    check_ts_imports()
    check_workspace_deps()

    if ERRORS:
        print(f"\nFAILED with {len(ERRORS)} error(s).")
        return 1
    print("\nALL CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
