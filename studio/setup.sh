#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0
set -euo pipefail

host_system=$(uname -s 2>/dev/null || echo unknown)
host_machine=$(uname -m 2>/dev/null || echo unknown)
if [ "$host_system" != Darwin ] || [ "$host_machine" != arm64 ]; then
    printf 'ERROR: Unsloth Studio setup requires macOS arm64 (Apple Silicon); detected %s/%s.\n' \
        "$host_system" "$host_machine" >&2
    exit 1
fi

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
REPO_ROOT=$(cd "$SCRIPT_DIR/.." && pwd -P)
override=${UNSLOTH_STUDIO_HOME:-${STUDIO_HOME:-}}
if [ -z "$override" ] && [ -n "${UNSLOTH_HOME:-}" ]; then
    override="${UNSLOTH_HOME%/}/studio"
fi
if [ -z "$override" ]; then override="$HOME/.unsloth/studio"; fi
case "$override" in
    "~") override=$HOME ;;
    "~/"*) override="$HOME/${override#'~/'}" ;;
esac
if [ ! -d "$override" ]; then
    echo "ERROR: Studio install root '$override' does not exist. Run install.sh first." >&2
    exit 1
fi
if [ ! -w "$override" ]; then
    echo "ERROR: Studio install root '$override' is not writable." >&2
    exit 1
fi
STUDIO_HOME=$(cd "$override" && pwd -P)
VENV_DIR="$STUDIO_HOME/unsloth_studio"
PYTHON="$VENV_DIR/bin/python"
if [ ! -x "$PYTHON" ]; then
    echo "ERROR: Studio Python environment is missing at '$VENV_DIR'. Run install.sh first." >&2
    exit 1
fi
SETUP_CHECKSUM_BEFORE=$(cksum < "$SCRIPT_DIR/setup.sh" 2>/dev/null || true)
export STUDIO_HOME UNSLOTH_STUDIO_HOME="$STUDIO_HOME"
export VIRTUAL_ENV="$VENV_DIR"
UV_DIR="${UV_INSTALL_DIR:-$STUDIO_HOME/uv}"
export PATH="$VENV_DIR/bin:$UV_DIR:$PATH"
unset PYTHONPATH || true
unset SKIP_STUDIO_BASE

local_install=false
for arg in "$@"; do
    case "$arg" in
        --local)
            local_install=true
            export STUDIO_LOCAL_INSTALL=1 STUDIO_LOCAL_REPO="$REPO_ROOT"
            ;;
        *)
            printf 'ERROR: unsupported setup option: %s\n' "$arg" >&2
            exit 2
            ;;
    esac
done

tauri_mode=false
case "${UNSLOTH_TAURI_MODE:-0}" in 1|true|TRUE|yes|YES|on|ON) tauri_mode=true ;; esac
case "${UNSLOTH_TAURI_UPDATE:-0}" in 1|true|TRUE|yes|YES|on|ON) tauri_mode=true ;; esac
tauri_step() {
    [ "$tauri_mode" = true ] && printf '[TAURI:STEP] %s\n' "$1" || :
}
setup_fail() {
    status=$1
    shift
    message=$*
    printf 'ERROR: %s\n' "$message" >&2
    if [ "$tauri_mode" = true ]; then
        printf '[TAURI:ERROR] %s\n' "$message"
        printf '[TAURI:ERROR_DEFAULT] studio setup failed (exit code %s): %s\n' "$status" "$message"
    fi
    exit "$status"
}

cd "$SCRIPT_DIR"
tauri_step "installing MLX Python stack"
"$PYTHON" "$SCRIPT_DIR/install_python_stack.py" || setup_fail "$?" "Python dependency installation failed."

# The dependency pass may replace the installed setup script; finish with that version.
if [ "${UNSLOTH_SETUP_RERUN:-0}" != 1 ] && [ "$local_install" = false ]; then
    setup_after=$(cksum < "$SCRIPT_DIR/setup.sh" 2>/dev/null || true)
    if [ -n "$SETUP_CHECKSUM_BEFORE" ] && [ "$SETUP_CHECKSUM_BEFORE" != "$setup_after" ]; then
        export UNSLOTH_SETUP_RERUN=1
        exec bash "$SCRIPT_DIR/setup.sh"
    fi
fi

FRONTEND_DIR="$SCRIPT_DIR/frontend"
DIST_DIR="$FRONTEND_DIR/dist"
need_frontend_build=false
if [ -d "$FRONTEND_DIR/src" ] && [ -f "$FRONTEND_DIR/package.json" ]; then
    if [ ! -s "$DIST_DIR/index.html" ]; then
        need_frontend_build=true
    else
        changed=$(find "$FRONTEND_DIR" -maxdepth 1 -type f ! -name 'bun.lock' \
            -newer "$DIST_DIR" -print -quit 2>/dev/null || true)
        if [ -z "$changed" ]; then
            changed=$(find "$FRONTEND_DIR/src" "$FRONTEND_DIR/public" -type f \
                -newer "$DIST_DIR" -print -quit 2>/dev/null || true)
        fi
        [ -z "$changed" ] || need_frontend_build=true
    fi
fi

if [ "$need_frontend_build" = true ]; then
    command -v npm >/dev/null 2>&1 || setup_fail 1 "Node.js and npm are required to build the Studio frontend."
    tauri_step "building Studio frontend"
    cd "$FRONTEND_DIR"
    if [ -f package-lock.json ]; then
        npm ci --no-fund --no-audit --loglevel=error || setup_fail "$?" "Frontend dependency installation failed."
    else
        npm install --no-fund --no-audit --loglevel=error || setup_fail "$?" "Frontend dependency installation failed."
    fi
    npm run build || setup_fail "$?" "Frontend build failed."
    cd "$SCRIPT_DIR"
fi

if [ ! -s "$DIST_DIR/index.html" ]; then
    setup_fail 1 "Frontend build output is missing at '$DIST_DIR/index.html'."
fi

tauri_step "checking installation"
"$PYTHON" - "$SCRIPT_DIR" <<'PY' || setup_fail "$?" "Studio installation verification failed."
import sys
from importlib.metadata import PackageNotFoundError, version

sys.path.insert(0, sys.argv[1])
import install_manifest

result = install_manifest.verify_install(deep=True)
if not result["ok"]:
    print(
        f"ERROR: install verification failed: {result['reason']}; "
        f"missing requirements: {', '.join(result['missing']) or 'none'}",
        file=sys.stderr,
    )
    raise SystemExit(1)

manifest = install_manifest.read_manifest() or {}
mlx_health = manifest.get("mlx_health") or {}
if mlx_health.get("ok") is not True:
    print("ERROR: the installed MLX stack did not pass its health check.", file=sys.stderr)
    raise SystemExit(1)
try:
    version("mlx-embeddings")
except PackageNotFoundError:
    print("ERROR: the MLX embedding engine is not installed.", file=sys.stderr)
    raise SystemExit(1)
PY

if [ "$tauri_mode" = true ]; then
    printf '[TAURI:ERROR_CLEAR] Studio setup completed\n'
fi
printf 'Unsloth Studio installed successfully.\n'
