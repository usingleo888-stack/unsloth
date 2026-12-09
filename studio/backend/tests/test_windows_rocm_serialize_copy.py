# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"""AMD_SERIALIZE_COPY=3 default for Windows ROCm processes (same seed, same image). CPU only, no torch import."""

from __future__ import annotations

import pytest

from utils import desktop_shell_env as dse
from utils.rocm_pal_env import AMD_SERIALIZE_COPY_ENV, apply_windows_rocm_copy_serialize_default

ROCM = lambda: "2.11.0+rocm7.14.0"  # noqa: E731
CUDA = lambda: "2.11.0+cu128"  # noqa: E731


@pytest.mark.parametrize(
    "platform, version, expected",
    [
        ("win32", ROCM, "3"),
        ("win32", lambda: "2.11.0+ROCm7.13.0", "3"),
        ("win32", CUDA, None),
        ("win32", lambda: "2.11.0", None),
        ("win32", lambda: None, None),
        ("linux", ROCM, None),
        ("linux", CUDA, None),
        ("darwin", ROCM, None),
    ],
)
def test_default_only_for_windows_rocm(platform, version, expected):
    env: dict = {}
    name = apply_windows_rocm_copy_serialize_default(env, platform = platform, torch_version = version)
    assert env.get(AMD_SERIALIZE_COPY_ENV) == expected
    assert name == (AMD_SERIALIZE_COPY_ENV if expected else None)


@pytest.mark.parametrize("value", ["0", "1", "3", ""])
def test_explicit_value_wins(value):
    env = {AMD_SERIALIZE_COPY_ENV: value}
    assert (
        apply_windows_rocm_copy_serialize_default(env, platform = "win32", torch_version = ROCM) is None
    )
    assert env == {AMD_SERIALIZE_COPY_ENV: value}


def test_never_raises():
    def boom():
        raise RuntimeError("metadata broken")

    env: dict = {}
    assert (
        apply_windows_rocm_copy_serialize_default(env, platform = "win32", torch_version = boom) is None
    )
    assert env == {}


def test_shell_override_is_preserved():
    assert AMD_SERIALIZE_COPY_ENV in dse.ROCM_SHELL_ENV_ALLOWLIST
