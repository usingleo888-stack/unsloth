#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0
set -eu

_unsloth_main() {
    host_system=$(uname -s 2>/dev/null || echo unknown)
    host_machine=$(uname -m 2>/dev/null || echo unknown)
    if [ "$host_system" != Darwin ] || [ "$host_machine" != arm64 ]; then
        printf 'ERROR: Unsloth Studio requires macOS arm64 (Apple Silicon); detected %s/%s.\n' \
            "$host_system" "$host_machine" >&2
        exit 1
    fi

    local_install=false
    tauri_mode=false
    python_request=${UNSLOTH_PYTHON:-3.12}
    while [ "$#" -gt 0 ]; do
        case "$1" in
            --local) local_install=true ;;
            --tauri) tauri_mode=true ;;
            --verbose|-v) export UNSLOTH_VERBOSE=1 ;;
            --python)
                [ "$#" -ge 2 ] || { echo "ERROR: --python requires a version or executable path." >&2; exit 2; }
                python_request=$2
                shift
                ;;
            *)
                printf 'ERROR: unsupported install option: %s\n' "$1" >&2
                exit 2
                ;;
        esac
        shift
    done
    case "${UNSLOTH_TAURI_MODE:-0}" in 1|true|TRUE|yes|YES|on|ON) tauri_mode=true ;; esac
    if [ "$tauri_mode" = true ]; then export UNSLOTH_TAURI_MODE=1; fi
    tauri_step() {
        [ "$tauri_mode" = true ] && printf '[TAURI:STEP] %s\n' "$1" || :
    }
    tauri_error() {
        if [ "$tauri_mode" = true ]; then
            printf '[TAURI:ERROR] %s\n' "$1"
            printf '[TAURI:ERROR_DEFAULT] studio setup failed (exit code %s): %s\n' "$2" "$1"
        fi
    }

    override=${UNSLOTH_STUDIO_HOME:-${STUDIO_HOME:-}}
    if [ -z "$override" ] && [ -n "${UNSLOTH_HOME:-}" ]; then
        override="${UNSLOTH_HOME%/}/studio"
    fi
    if [ -z "$override" ]; then override="$HOME/.unsloth/studio"; fi
    case "$override" in
        "~") override=$HOME ;;
        "~/"*) override="$HOME/${override#'~/'}" ;;
    esac
    case "$override" in
        /*) ;;
        *) override="$PWD/$override" ;;
    esac
    mkdir -p "$override"
    STUDIO_HOME=$(CDPATH= cd -P "$override" && pwd -P)
    export STUDIO_HOME UNSLOTH_STUDIO_HOME="$STUDIO_HOME"

    script_dir=$(CDPATH= cd -P "$(dirname "$0")" 2>/dev/null && pwd -P) || script_dir=""
    if [ -n "$script_dir" ] \
        && [ -f "$script_dir/pyproject.toml" ] \
        && [ -f "$script_dir/studio/setup.sh" ] \
        && [ -f "$script_dir/studio/install_python_stack.py" ]; then
        local_install=true
    elif [ "$local_install" = true ]; then
        echo "ERROR: --local requires install.sh to be run from an Unsloth checkout." >&2
        exit 1
    fi
    if [ "$local_install" = true ]; then
        export STUDIO_LOCAL_INSTALL=1 STUDIO_LOCAL_REPO="$script_dir"
    else
        export STUDIO_LOCAL_INSTALL=0
        unset STUDIO_LOCAL_REPO
    fi

    uv_dir="$STUDIO_HOME/uv"
    if command -v uv >/dev/null 2>&1; then
        uv_bin=$(command -v uv)
    elif [ -x "$uv_dir/uv" ]; then
        uv_bin="$uv_dir/uv"
    else
        command -v curl >/dev/null 2>&1 || { echo "ERROR: curl is required to install uv." >&2; exit 1; }
        uv_version=0.13.5
        uv_installer=$(mktemp "${TMPDIR:-/tmp}/unsloth-uv-install.XXXXXX")
        trap 'rm -f "$uv_installer"' 0
        if ! curl -fsSL "https://astral.sh/uv/$uv_version/install.sh" -o "$uv_installer"; then
            echo "ERROR: could not download the pinned uv installer." >&2
            exit 1
        fi
        if command -v shasum >/dev/null 2>&1; then
            uv_installer_sha=$(shasum -a 256 "$uv_installer" | awk '{print $1}')
            if [ "$uv_installer_sha" != "1c6e7f025499664633ac2dce43a210800510e9ef0625c52e034a8afdf8bf177a" ]; then
                echo "ERROR: the uv installer failed its SHA-256 check." >&2
                exit 1
            fi
        fi
        if ! UV_INSTALL_DIR="$uv_dir" UV_NO_MODIFY_PATH=1 sh "$uv_installer"; then
            tauri_error "uv installation failed" 1
            echo "ERROR: uv installation failed." >&2
            exit 1
        fi
        uv_bin="$uv_dir/uv"
        rm -f "$uv_installer"
        trap - 0
    fi

    export UV_PYTHON_INSTALL_DIR="${UV_PYTHON_INSTALL_DIR:-$STUDIO_HOME/python}"
    venv_dir="$STUDIO_HOME/unsloth_studio"
    tauri_step "Installing Python"
    if [ -x "$python_request" ]; then
        if ! "$uv_bin" venv --python "$python_request" "$venv_dir"; then
            tauri_error "Python virtual environment creation failed" 1
            exit 1
        fi
    else
        if ! "$uv_bin" python install "$python_request"; then
            tauri_error "Python installation failed" 1
            exit 1
        fi
        if ! "$uv_bin" venv --python "$python_request" "$venv_dir"; then
            tauri_error "Python virtual environment creation failed" 1
            exit 1
        fi
    fi
    python_bin="$venv_dir/bin/python"
    if [ ! -x "$python_bin" ]; then
        tauri_error "Python virtual environment was not created at $venv_dir" 1
        echo "ERROR: Python virtual environment was not created at $venv_dir." >&2
        exit 1
    fi
    if ! "$python_bin" -c 'import platform, sys; sys.exit(0 if sys.version_info >= (3, 10) and platform.machine() == "arm64" else 1)'; then
        tauri_error "Python must be macOS arm64 and version 3.10 or newer" 1
        echo "ERROR: Python must be macOS arm64 and version 3.10 or newer." >&2
        exit 1
    fi
    export VIRTUAL_ENV="$venv_dir"
    export PATH="$venv_dir/bin:$uv_dir:$PATH"

    setup_script=""
    if [ "$local_install" = true ]; then
        setup_script="$script_dir/studio/setup.sh"
    else
        tauri_step "preparing Studio setup"
        if ! "$uv_bin" pip install --python "$python_bin" --no-deps "${STUDIO_PACKAGE_NAME:-unsloth}"; then
            tauri_error "could not prepare the Studio setup package" 1
            echo "ERROR: could not prepare the Studio setup package." >&2
            exit 1
        fi
        setup_script=$("$python_bin" -I -c \
            "import importlib.resources; print(importlib.resources.files('studio') / 'setup.sh')" \
            2>/dev/null || true)
    fi
    if [ -z "$setup_script" ] || [ ! -f "$setup_script" ]; then
        tauri_error "could not find studio/setup.sh" 1
        echo "ERROR: could not find studio/setup.sh in the checkout or installed package." >&2
        exit 1
    fi

    tauri_step "running unsloth studio setup..."
    setup_status=0
    if [ "$local_install" = true ]; then
        bash "$setup_script" --local || setup_status=$?
    else
        bash "$setup_script" || setup_status=$?
    fi
    if [ "$setup_status" -ne 0 ]; then
        tauri_error "Studio setup failed" "$setup_status"
        exit "$setup_status"
    fi
}

_unsloth_main "$@"
