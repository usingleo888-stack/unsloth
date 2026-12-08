// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type {
  ProviderModelCapabilityInfo,
  ProviderModelInfo,
} from "./api/providers-api";
import {
  sortReasoningEfforts,
  type ModelCatalogEntry,
  type ReasoningEffortLevel,
} from "./model-catalog";

export type OmlxReasoningEffort =
  | "none"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export type OmlxReasoningRequestFields = {
  enable_thinking?: boolean;
  reasoning_effort?: OmlxReasoningEffort;
};

export type OmlxReasoningCapabilities = {
  supportsReasoning: boolean;
  reasoningStyle: "enable_thinking" | "enable_thinking_effort";
  reasoningAlwaysOn: boolean;
  supportsReasoningOff: boolean;
  reasoningEffortLevels: readonly ReasoningEffortLevel[];
  defaultEffort: ReasoningEffortLevel | null;
};

/** Map oMLX's per-model status fields into the shared chat catalog shape. */
export function toOmlxCatalogCapability(
  model: ProviderModelInfo,
): ProviderModelCapabilityInfo {
  const efforts = sortReasoningEfforts(
    (model.reasoning_levels ?? []).map((level) => {
      const normalized = level.trim().toLowerCase();
      return ["off", "no_think", "no-think"].includes(normalized)
        ? "none"
        : normalized;
    }),
  );
  const hasReasoningMetadata =
    efforts.length > 0 || model.thinking_default != null;

  return {
    id: model.id,
    context_length: model.context_length,
    max_output_tokens: model.max_output_tokens,
    input_modalities:
      model.vision == null
        ? null
        : ["text", ...(model.vision ? ["image"] : [])],
    reasoning: hasReasoningMetadata
      ? {
          supported_efforts: efforts,
          mandatory:
            model.thinking_default == null && !efforts.includes("none"),
        }
      : null,
  };
}

/** Resolve only the reasoning controls present in this connection's live model metadata. */
export function resolveOmlxReasoningCapabilities(
  entry: ModelCatalogEntry | null,
): OmlxReasoningCapabilities | null {
  if (!entry?.reasoning) return null;

  const efforts = sortReasoningEfforts(
    entry.efforts.filter((effort) => effort !== "none"),
  );
  const supportsReasoningOff = !entry.mandatory;
  const reasoningEffortLevels =
    efforts.length === 0
      ? []
      : supportsReasoningOff
        ? (["none", ...efforts] as ReasoningEffortLevel[])
        : efforts;
  const defaultEffort =
    entry.defaultEffort && reasoningEffortLevels.includes(entry.defaultEffort)
      ? entry.defaultEffort
      : null;

  return {
    supportsReasoning: true,
    reasoningStyle:
      efforts.length > 0 ? "enable_thinking_effort" : "enable_thinking",
    reasoningAlwaysOn: entry.mandatory,
    supportsReasoningOff,
    reasoningEffortLevels,
    defaultEffort,
  };
}

/** Build the fields oMLX accepts for its reasoning toggle and optional effort. */
export function omlxReasoningRequestFields({
  supportsReasoning,
  enabled,
  effort,
  style,
}: {
  supportsReasoning: boolean;
  enabled: boolean;
  effort: OmlxReasoningEffort;
  style: "enable_thinking" | "enable_thinking_effort";
}): OmlxReasoningRequestFields {
  if (!supportsReasoning) return {};
  if (!enabled || effort === "none") return { enable_thinking: false };

  return {
    enable_thinking: true,
    ...(style === "enable_thinking_effort" ? { reasoning_effort: effort } : {}),
  };
}

/** Unknown oMLX model status must not be advertised as image support. */
export function omlxModelSupportsVision(
  vision: boolean | null | undefined,
): boolean {
  return vision === true;
}
