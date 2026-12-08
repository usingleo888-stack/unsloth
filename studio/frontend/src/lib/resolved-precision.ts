// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../i18n/message-format.ts";

/** Badges decide from both requested and engaged values, so a declined explicit request is visible. */

// Shared by image and video status payloads; declared here to avoid importing either feature.
export interface ResolvedControl {
  value: string | boolean | null;
  // Absent on older backends.
  requested?: string | boolean | null;
  source: "auto" | "explicit";
  // "applied" | "fell_back" | "unsupported". Absent on older backends, which only ever applied.
  status?: string;
  reason: string;
  // int8_attention: whether Studio's INT8 attention kernel engaged (boolean), which build, how many modules.
  // attention_backend: the backend the modules run, its module count (null if uncountable), `routed` counts.
  engaged?: boolean | string;
  impl?: string | null;
  modules?: number | null;
  routed?: Record<string, number>;
}

export type ResolvedBadgeTone = "auto" | "warn";

export interface ResolvedBadgeInfo {
  label: string;
  tone: ResolvedBadgeTone;
  tooltip: string;
}

// Toast title for an explicit precision the backend refuses (409 or load-progress error).
export const PRECISION_REFUSAL_TITLE_KEY = "videoPage.precisionUnavailable";
export const PRECISION_REFUSAL_TITLE = translateEnglish(PRECISION_REFUSAL_TITLE_KEY);

/** Mirrors the backend constant. */
export const DENSE_QUANT_KINDS = ["gguf", "pipeline"] as const;

export function isDenseQuantKind(kind: string | null | undefined): boolean {
  return (DENSE_QUANT_KINDS as readonly string[]).includes(
    (kind ?? "").trim().toLowerCase(),
  );
}

export function isPrecisionRefusal(message: string): boolean {
  return /_quant='[^']*' could not be used/.test(message);
}

function isOff(value: string | boolean | null | undefined): boolean {
  if (value === null || value === undefined || value === false) return true;
  if (value === true) return false;
  const text = String(value).trim().toLowerCase().replace(/-/g, "_");
  return text === "" || text === "none" || text === "off" || text === "0";
}

const ENGINE_LABELS: Record<string, string> = { diffusers: "Diffusers", mlx: "MLX" };

/** The engaged value of a resolved Advanced control, formatted for its badge. */
export function formatResolvedValue(key: string, value: string | boolean | null | undefined, t: Translator = translateEnglish): string {
  if (key === "cpu_offload") return value ? t("videoPage.on") : t("videoPage.off");
  if (key === "engine" && typeof value === "string") {
    return value === "sd_cpp" ? t("videoPage.native") : (ENGINE_LABELS[value] ?? value.toUpperCase());
  }
  if (value === null || value === undefined || value === "") return t("videoPage.off");
  if (typeof value === "boolean") return value ? t("videoPage.on") : t("videoPage.off");
  if (value === "_native_cudnn" || value.toLowerCase() === "cudnn") return "cuDNN";
  if (value === "sage_hub") return "SAGE";
  if (value === "unsloth_int8") return "INT8";
  // Deferred speed auto: the dense pipe compiles on the 3rd image.
  if (value === "deferred") return t("videoPage.onFromThirdImage");
  return value.toUpperCase();
}

/**
 * `status` is authoritative, since some controls report in a different vocabulary than requested.
 * Only explicit decline statuses count, so an unknown newer status is not shown as a failure.
 * Older backends without `status` fall back to comparing requested and engaged values.
 */
export function isResolvedHonored(resolved: ResolvedControl | undefined | null): boolean {
  if (!resolved) return true;
  if (resolved.source === "auto") return true;
  if (resolved.status) return resolved.status !== "fell_back" && resolved.status !== "unsupported";
  const requested = resolved.requested;
  if (requested === undefined || requested === null) return true;
  if (isOff(requested) && isOff(resolved.value)) return true;
  return (
    String(requested).trim().toLowerCase().replace(/-/g, "_") ===
    String(resolved.value ?? "").trim().toLowerCase().replace(/-/g, "_")
  );
}

/** Null when the caller set it and got it. A declined request shows both, e.g. "FP8 -> OFF". */
export function resolvedBadge(
  key: string,
  resolved: ResolvedControl | undefined | null,
  t: Translator = translateEnglish,
): ResolvedBadgeInfo | null {
  if (!resolved) return null;
  const engaged = formatResolvedValue(key, resolved.value, t);
  if (!isResolvedHonored(resolved)) {
    const asked = formatResolvedValue(key, resolved.requested ?? null, t);
    return {
      label: `${asked} → ${engaged}`,
      tone: "warn",
      tooltip: resolved.reason
        ? t("videoPage.precisionFallbackReason", { requested: asked, engaged, reason: resolved.reason })
        : resolved.status === "unsupported"
          ? t("videoPage.precisionFallbackUnsupported", { requested: asked, engaged })
          : t("videoPage.precisionFallbackUnapplied", { requested: asked, engaged }),
    };
  }
  if (resolved.source !== "auto") return null;
  return { label: t("videoPage.autoResolved", { value: engaged }), tone: "auto", tooltip: resolved.reason };
}

/** A declined explicit request maps to the engaged value, so the select stops showing a stale ask. */
export function resolvedSelectValue<T extends string>(
  resolved: ResolvedControl | undefined | null,
  toOption: (value: string) => T | null,
): T | null {
  if (!resolved) return null;
  if (resolved.source === "auto") return toOption("auto");
  const source = isResolvedHonored(resolved) ? resolved.requested : resolved.value;
  if (source === undefined) return null;
  if (source === null) return toOption("none");
  if (typeof source === "boolean") return toOption(source ? "on" : "none");
  return toOption(String(source));
}

/** The backend the attention modules actually run (not the pick); null for native SDPA. */
export function engagedAttentionBackend(status: {
  attention_backend?: string | null;
  resolved?: Record<string, ResolvedControl> | null;
}): string | null {
  const live = status.resolved?.attention_backend?.value;
  const value = typeof live === "string" && live ? live : status.attention_backend;
  return value && value !== "native" ? value : null;
}

/** Keep the user's pick on fallback: the badge says what ran, the next load retries the pick. */
export function resolvedRequestSelectValue<T extends string>(
  resolved: ResolvedControl | undefined | null,
  toOption: (value: string) => T | null,
): T | null {
  if (!resolved || resolved.source === "auto" || isResolvedHonored(resolved)) {
    return resolvedSelectValue(resolved, toOption);
  }
  const requested = resolved.requested;
  if (requested === undefined || requested === null || typeof requested === "boolean") return null;
  return toOption(String(requested));
}

/**
 * Keys only the load-time half of the record: the backend rewrites some entries at generation
 * time, which would reseed mid-session and overwrite a Precision picked but not yet loaded.
 * Attention keys only its request, since generation rewrites its `value`.
 */
export function resolvedSeedKey(
  resolved: Record<string, ResolvedControl> | null | undefined,
): string | null {
  if (!resolved) return null;
  const part = (control: ResolvedControl | undefined, withValue: boolean): string => {
    if (!control) return "";
    const engaged = withValue ? String(control.value ?? "") : "";
    return `${control.source}:${String(control.requested ?? "")}:${engaged}`;
  };
  return [
    part(resolved.transformer_quant, true),
    part(resolved.text_encoder_quant, true),
    part(resolved.memory_mode, true),
    part(resolved.attention_backend, false),
    part(resolved.int8_attention, true),
    part(resolved.family_override, true),
    // The ask, not the outcome: a reload with another lora_fuse choice reseeds the Merge LoRA select.
    part(resolved.lora_fuse, false),
  ].join("|");
}

/** sd.cpp reports `dtype: "gguf"` with no `engine`/`model_kind`. */
export function isNativeEngineStatus(status: {
  engine?: string | null;
  dtype?: string | null;
}): boolean {
  const engine = String(status.engine ?? "").trim().toLowerCase();
  if (engine) return engine.includes("sd_cpp") || engine.includes("sd.cpp") || engine === "native";
  return status.dtype === "gguf";
}

/**
 * BF16 is the last resort: GGUF and native sd.cpp loads run the checkpoint's own quantisation.
 * single_file loads are upcast to `torch_dtype`, so they read the dtype like any dense load.
 */
export function denseTransformerBuildLabel(status: {
  model_kind?: string | null;
  dtype?: string | null;
}): string {
  if (status.model_kind === "gguf" || status.dtype === "gguf") return "GGUF (as-is)";
  return denseDtypeLabel(status.dtype);
}

/** Loaded transformer precision: engaged quant, else GGUF as stored, else dense dtype; null when nothing is loaded. */
export function loadedTransformerPrecisionLabel(status: {
  loaded?: boolean;
  transformer_quant?: string | null;
  model_kind?: string | null;
  dtype?: string | null;
  gguf_variant?: string | null;
} | null | undefined): string | null {
  if (!status?.loaded) return null;
  if (!isOff(status.transformer_quant)) {
    return formatResolvedValue("transformer_quant", status.transformer_quant);
  }
  if (status.model_kind === "gguf" || status.dtype === "gguf") {
    return status.gguf_variant ? `GGUF · ${status.gguf_variant}` : "GGUF";
  }
  return denseDtypeLabel(status.dtype);
}

/** CPU, older accelerators and fp16-incompatible families load in other dtypes; unknown is BF16. */
function denseDtypeLabel(dtype: string | null | undefined): string {
  const text = String(dtype ?? "").trim().toLowerCase();
  if (text.includes("bfloat16") || text === "bf16") return "BF16";
  if (text.includes("float16") || text === "fp16") return "FP16";
  if (text.includes("float32") || text === "fp32") return "FP32";
  if (text.includes("float64")) return "FP64";
  return "BF16";
}

/** sd.cpp has no runtime TE quant, so a null there means "as stored", not BF16. */
export function denseTextEncoderBuildLabel(status: { dtype?: string | null }): string {
  return status.dtype === "gguf" ? "As in checkpoint" : denseDtypeLabel(status.dtype);
}

const DENOISER_PLACEMENTS: Record<string, { label: string; detail: string }> = {
  resident: {
    label: "Transformer on GPU",
    detail:
      "The transformer stays on the GPU, so every denoise step runs at resident speed. Only components used once per prompt, such as the text encoders, stream from CPU.",
  },
  partial: {
    label: "Transformer partly streamed",
    detail:
      "Part of the transformer stays on the GPU and the rest streams from CPU on every denoise step (slower than resident).",
  },
  streamed: {
    label: "Transformer streamed",
    detail:
      "Every transformer block streams from CPU on every denoise step (slower than resident).",
  },
};

export function denoiserPlacement(
  denoiserOffload: string | null | undefined,
): { label: string; detail: string } | null {
  return (denoiserOffload && DENOISER_PLACEMENTS[denoiserOffload]) || null;
}

/** sd.cpp never runs the memory planner, so an absent `memory_mode` reports the offload alone. */
export function memoryRecipeValue(
  memoryMode: string | null | undefined,
  offloadPolicy: string | null | undefined,
): string {
  const offloading = offloadPolicy != null && offloadPolicy !== "" && offloadPolicy !== "none";
  if (!offloading) return memoryMode ?? "";
  if (!memoryMode) return `${offloadPolicy} offload`;
  return `${memoryMode} (${offloadPolicy} offload)`;
}
