#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0
set -eu

host_system=$(uname -s 2>/dev/null || printf 'unknown')
host_machine=$(uname -m 2>/dev/null || printf 'unknown')
if [ "$host_system" != "Darwin" ] || [ "$host_machine" != "arm64" ]; then
    printf 'ERROR: Unsloth Studio requires macOS arm64 (Apple Silicon); detected %s/%s.\n' \
        "$host_system" "$host_machine" >&2
    exit 1
fi

script_dir=$(CDPATH= cd -P "$(dirname "$0")" 2>/dev/null && pwd -P) || script_dir=""
if [ -z "$script_dir" ] || [ ! -f "$script_dir/pyproject.toml" ]; then
    printf 'ERROR: install.sh must be run from a complete Unsloth checkout.\n' >&2
    exit 1
fi

if command -v uv >/dev/null 2>&1; then
    uv_bin=$(command -v uv)
else
    printf 'ERROR: uv is required. Install uv, then run ./install.sh again.\n' >&2
    exit 1
fi

python_request=${UNSLOTH_PYTHON:-3.12}
studio_home=$(printf '%s' "${UNSLOTH_STUDIO_HOME:-}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
if [ -z "$studio_home" ]; then
    studio_home=$(printf '%s' "${STUDIO_HOME:-}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
fi
if [ -z "$studio_home" ]; then
    unsloth_home=$(printf '%s' "${UNSLOTH_HOME:-}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
    if [ -n "$unsloth_home" ]; then
        studio_home="$unsloth_home/studio"
    else
        studio_home="$HOME/.unsloth/studio"
    fi
fi
venv_dir=${UNSLOTH_VENV:-"$studio_home/unsloth_studio"}
if [ -x "$venv_dir/bin/python" ]; then
    "$uv_bin" venv --clear --python "$python_request" "$venv_dir"
else
    "$uv_bin" python install "$python_request"
    "$uv_bin" venv --python "$python_request" "$venv_dir"
fi

python_bin="$venv_dir/bin/python"
if [ ! -x "$python_bin" ]; then
    printf 'ERROR: Python virtual environment was not created at %s.\n' "$venv_dir" >&2
    exit 1
fi

"$python_bin" -c 'import platform, sys; sys.exit(0 if sys.version_info >= (3, 10) and platform.system() == "Darwin" and platform.machine() == "arm64" else 1)' || {
    printf 'ERROR: Python must be macOS arm64 and version 3.10 or newer.\n' >&2
    exit 1
}

export VIRTUAL_ENV="$venv_dir"
export PATH="$venv_dir/bin:$PATH"

"$uv_bin" pip install --python "$python_bin" --upgrade \
    "unsloth-zoo @ git+https://github.com/unslothai/unsloth-zoo.git"
"$uv_bin" pip install --python "$python_bin" --editable "$script_dir"

cd "$script_dir/studio/frontend"
npm ci
npm run build

"$python_bin" - <<'PY'
import importlib.metadata
import importlib.util
import platform

required = ("mlx", "mlx-metal", "mlx-lm", "mlx-vlm", "transformers", "tokenizers", "llguidance")
missing = [name for name in required if importlib.util.find_spec(name.replace("-", "_")) is None]
versions = {}
for name in required:
    try:
        versions[name] = importlib.metadata.version(name)
    except importlib.metadata.PackageNotFoundError:
        pass

if platform.system() != "Darwin" or platform.machine() != "arm64":
    raise SystemExit("ERROR: MLX environment is not macOS arm64")
if missing:
    raise SystemExit("ERROR: missing MLX environment packages: " + ", ".join(missing))

print("MLX environment ready:")
for name in required:
    print(f"  {name}={versions.get(name, 'unknown')}")
PY

printf 'Installation completed. Virtual environment: %s\n' "$venv_dir"
