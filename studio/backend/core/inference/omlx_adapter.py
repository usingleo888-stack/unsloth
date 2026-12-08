# SPDX-License-Identifier: AGPL-3.0-only
# Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"""oMLX-specific request fields and model-status normalization."""

from typing import Any, Optional


class OmlxProtocolAdapter:
    """Translate between Unsloth's chat contract and oMLX's OpenAI-compatible API."""

    model_status_path = "/models/status"
    _non_chat_model_types = frozenset(
        {
            "embedding",
            "reranker",
            "decision",
            "audio_stt",
            "audio_tts",
            "audio_sts",
            "markitdown",
        }
    )

    @staticmethod
    def apply_sampling_options(body: dict[str, Any], *, seed: Optional[int]) -> None:
        if seed is not None:
            body["seed"] = seed

    @staticmethod
    def apply_reasoning_options(
        body: dict[str, Any],
        *,
        enable_thinking: Optional[bool],
        reasoning_effort: Optional[str],
    ) -> None:
        effort = (reasoning_effort or "").strip().lower()
        if enable_thinking is False or effort in {"none", "off", "no_think"}:
            body["enable_thinking"] = False
            body.pop("reasoning_effort", None)
            return

        if enable_thinking is True or effort:
            body["enable_thinking"] = True
        if effort:
            body["reasoning_effort"] = effort

    @staticmethod
    def index_model_status(payload: Any) -> dict[str, dict[str, Any]]:
        rows = payload.get("models") if isinstance(payload, dict) else None
        if not isinstance(rows, list):
            return {}
        return {
            name: row
            for row in rows
            if isinstance(row, dict)
            for name in (row.get("id"), row.get("model_alias"))
            if isinstance(name, str) and name
        }

    @classmethod
    def filter_chat_models(cls, models: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [
            model for model in models if model.get("model_type") not in cls._non_chat_model_types
        ]

    @staticmethod
    def model_vision(status: Optional[dict[str, Any]]) -> Optional[bool]:
        model_type = status.get("model_type") if isinstance(status, dict) else None
        if model_type in ("llm", "vlm"):
            return model_type == "vlm"
        return None

    @staticmethod
    def model_capability_fields(
        model: dict[str, Any],
        status: Optional[dict[str, Any]],
    ) -> dict[str, Any]:
        status = status if isinstance(status, dict) else {}
        model_type = model.get("model_type") or status.get("model_type")
        reasoning_levels = status.get("reasoning_efforts")
        if not isinstance(reasoning_levels, list):
            # Older oMLX builds and normalized responses use this spelling.
            reasoning_levels = status.get("reasoning_levels")

        return {
            "context_length": (
                model.get("context_length")
                or model.get("context_window")
                or model.get("max_model_len")
                or status.get("max_context_window")
            ),
            "max_output_tokens": model.get("max_output_tokens") or status.get("max_tokens"),
            "vision": (
                model_type == "vlm" if model_type in ("llm", "vlm") else None
            ),
            "reasoning_levels": (
                [level for level in reasoning_levels if isinstance(level, str)]
                if isinstance(reasoning_levels, list)
                else None
            ),
            "thinking_default": (
                status.get("thinking_default")
                if isinstance(status.get("thinking_default"), bool)
                else None
            ),
        }


OMLX_ADAPTER = OmlxProtocolAdapter()
