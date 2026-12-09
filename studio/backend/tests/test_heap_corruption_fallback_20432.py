# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"""#20432: heap corruption gets its own start-failure message."""

from __future__ import annotations

import pytest

from core.inference.llama_cpp import LlamaCppBackend


@pytest.mark.parametrize("rc", [0xC0000374, 3221226356, -1073740940])
def test_heap_corruption_is_recognised(rc):
    assert LlamaCppBackend._is_heap_corruption(rc)


@pytest.mark.parametrize("rc", [None, 0, 1, -11, 0xC0000005, 0xC0000409])
def test_other_exits_are_not_heap_corruption(rc):
    assert not LlamaCppBackend._is_heap_corruption(rc)


def test_heap_corruption_keeps_the_flash_attn_off_retry():
    assert LlamaCppBackend._is_signal_crash(0xC0000374)


def test_heap_corruption_start_failure_is_specific():
    msg = LlamaCppBackend._classify_llama_start_failure(
        "common_init_: warming up the model with an empty run", "m.gguf", "m", 3221226356
    )
    assert "heap corruption" in msg
    assert "0xC0000374" in msg
    assert "valid GGUF" not in msg
    assert "studio update" not in msg  # reinstalls the same build
