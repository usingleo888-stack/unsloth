# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"""Windows ROCm runtime defaults (PAL_DISABLE_SDMA=1, AMD_SERIALIZE_COPY=3) for processes that skip main.py.
CPU only, no torch import."""

from __future__ import annotations

import pytest

from utils.rocm_pal_env import (
    AMD_SERIALIZE_COPY_ENV,
    PAL_DISABLE_SDMA_ENV,
    apply_windows_rocm_runtime_defaults,
)

ROCM = lambda: "2.11.0+rocm7.14.0"  # noqa: E731
CUDA = lambda: "2.11.0+cu128"  # noqa: E731


@pytest.mark.parametrize(
    "platform, version, expected",
    [
        ("win32", ROCM, {PAL_DISABLE_SDMA_ENV: "1", AMD_SERIALIZE_COPY_ENV: "3"}),
        ("win32", CUDA, {}),
        ("win32", lambda: None, {}),
        ("linux", ROCM, {}),
        ("linux", CUDA, {}),
        ("darwin", ROCM, {}),
    ],
)
def test_both_defaults_only_for_windows_rocm(platform, version, expected):
    env: dict = {}
    names = apply_windows_rocm_runtime_defaults(env, platform = platform, torch_version = version)
    assert env == expected
    assert sorted(names) == sorted(expected)


@pytest.mark.parametrize("name", [PAL_DISABLE_SDMA_ENV, AMD_SERIALIZE_COPY_ENV])
@pytest.mark.parametrize("value", ["0", "1", "3", ""])
def test_explicit_value_is_the_kill_switch(name, value):
    env = {name: value}
    names = apply_windows_rocm_runtime_defaults(env, platform = "win32", torch_version = ROCM)
    assert env[name] == value
    assert name not in names
    assert len(env) == 2  # the other default is still applied


def test_never_raises():
    def boom():
        raise RuntimeError("metadata broken")

    env: dict = {}
    assert apply_windows_rocm_runtime_defaults(env, platform = "win32", torch_version = boom) == []
    assert env == {}
