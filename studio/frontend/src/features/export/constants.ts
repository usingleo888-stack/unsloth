// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { TrainingMethod } from "@/types/training";
import { formatBytes } from "../hub/lib/format.ts";
import { translateEnglish, type Translator } from "../../i18n/message-format.ts";

export type ExportMethod = "merged" | "lora" | "gguf";

export function exportMethods(t: Translator = translateEnglish): {
  value: ExportMethod;
  title: string;
  description: string;
  tooltip: string;
  badge?: string;
}[] {
  return [
    {
      value: "merged",
      title: t("exportPage.mergedModel"),
      description: t("exportPage.full16BitModelReadyFor"),
      tooltip: t("exportPage.mergesAdapterWeightsIntoTheBase"),
    },
    {
      value: "lora",
      title: t("exportPage.loraOnly"),
      description: t("exportPage.lightweightAdapterFilesNeedsBaseModel"),
      tooltip: t("exportPage.exportsOnlyTheTrainedAdapterPair"),
    },
    {
      value: "gguf",
      title: "GGUF / Llama.cpp",
      description: t("exportPage.quantizedFormatsForLocalAiRunners"),
      tooltip: t("exportPage.convertsToGgufForLlamaCpp"),
    },
  ];
}

export const EXPORT_METHODS = exportMethods();

export const QUANT_OPTIONS: {
  value: string;
  label: string;
  recommended?: boolean;
  imatrix?: boolean; // IQ quants require an importance matrix
}[] = [
  { value: "iq2_xxs", label: "IQ2_XXS", imatrix: true },
  { value: "iq2_m", label: "IQ2_M", imatrix: true },
  { value: "iq3_xxs", label: "IQ3_XXS", imatrix: true },
  { value: "iq4_xs", label: "IQ4_XS", imatrix: true },
  { value: "q2_k_l", label: "Q2_K_L" },
  { value: "q3_k_m", label: "Q3_K_M" },
  { value: "q4_0", label: "Q4_0" },
  { value: "q4_1", label: "Q4_1" },
  { value: "q4_k_m", label: "Q4_K_M", recommended: true },
  { value: "q5_k_m", label: "Q5_K_M" },
  { value: "q6_k", label: "Q6_K" },
  { value: "q8_0", label: "Q8_0" },
  { value: "bf16", label: "BF16" },
  { value: "f16", label: "F16" },
];

/**
 * Merged-export backends: "plain" (16-bit), "compressed" (compressed-tensors, NVIDIA only),
 * "torchao" (portable FP8/INT8). `needsNvidia` entries are hidden elsewhere.
 */
export type MergedBackend = "plain" | "compressed" | "torchao";

export type MergedFormatOption = {
  value: string;
  label: string;
  bits: number;
  backend: MergedBackend;
  group: string;
  common: boolean;
  needsNvidia: boolean;
  needsCalibration?: boolean;
  hint: string;
  formatType?: string;
};

/** Kept as a string alias for back-compat with callers that typed the old union. */
export type MergedFormat = string;

export function mergedFormats(t: Translator = translateEnglish): MergedFormatOption[] {
  return [
    {
      value: "16-bit",
      label: t("exportPage.text16Bit"),
      bits: 16,
      backend: "plain",
      group: "16-bit",
      common: true,
      needsNvidia: false,
      hint: t("exportPage.fullPrecisionRunsAnywhere"),
      formatType: "16-bit (FP16)",
    },
    {
      value: "fp8",
      label: "FP8",
      bits: 8,
      backend: "compressed",
      group: "FP8",
      common: true,
      needsNvidia: true,
      hint: t("exportPage.dynamicPerTokenFp8W8a8For"),
    },
    {
      value: "torchao_fp8",
      label: t("exportPage.fp8Portable"),
      bits: 8,
      backend: "torchao",
      group: "Portable",
      common: true,
      needsNvidia: false,
      hint: t("exportPage.deviceAgnosticFp8TorchaoProducesOn"),
    },
    {
      value: "w8a8",
      label: "INT8 (W8A8)",
      bits: 8,
      backend: "compressed",
      group: "INT",
      common: true,
      needsNvidia: true,
      hint: t("exportPage.text8BitWeightsAnd8Bit"),
    },
    {
      value: "torchao_int8",
      label: t("exportPage.int8Portable"),
      bits: 8,
      backend: "torchao",
      group: "Portable",
      common: true,
      needsNvidia: false,
      hint: t("exportPage.deviceAgnosticInt8TorchaoProducesOn"),
    },
    {
      value: "fp8_static",
      label: t("exportPage.fp8Static"),
      bits: 8,
      backend: "compressed",
      group: "FP8",
      common: false,
      needsNvidia: true,
      needsCalibration: true,
      hint: t("exportPage.staticPerTensorFp8CalibratesOn"),
    },
    {
      value: "w8a16",
      label: "INT8 (W8A16)",
      bits: 8,
      backend: "compressed",
      group: "INT",
      common: false,
      needsNvidia: true,
      hint: t("exportPage.text8BitWeightOnlyDataFree"),
    },
    {
      value: "mxfp8",
      label: "MXFP8",
      bits: 8,
      backend: "compressed",
      group: "MXFP",
      common: false,
      needsNvidia: true,
      hint: t("exportPage.microscalingFp8NeedsANewerCompressed"),
    },
    {
      value: "w4a16",
      label: "INT4 (W4A16)",
      bits: 4,
      backend: "compressed",
      group: "INT",
      common: true,
      needsNvidia: true,
      hint: t("exportPage.text4BitWeightOnlyGptqStyle"),
    },
    {
      value: "mxfp4",
      label: "MXFP4",
      bits: 4,
      backend: "compressed",
      group: "MXFP",
      common: true,
      needsNvidia: true,
      hint: t("exportPage.microscalingFp4W4a4ForVllmData"),
    },
    {
      value: "nvfp4",
      label: "NVFP4",
      bits: 4,
      backend: "compressed",
      group: "FP4",
      common: true,
      needsNvidia: true,
      needsCalibration: true,
      hint: t("exportPage.nvidiaFp4W4a4ForVllmCalibrates"),
    },
  ];
}

export const MERGED_FORMATS = mergedFormats();

export function findMergedFormat(value: string): MergedFormatOption | undefined {
  return MERGED_FORMATS.find((f) => f.value === value);
}

export function mergedFormatPayload(value: string): {
  formatType: string;
  compressedMethod: string | null;
} {
  const opt = findMergedFormat(value);
  if (!opt || opt.backend === "plain") {
    return {
      formatType: opt?.formatType ?? "16-bit (FP16)",
      compressedMethod: null,
    };
  }
  return { formatType: "16-bit (FP16)", compressedMethod: opt.value };
}

export const Q4NX_SOURCE_QUANTS = ["q4_0", "q4_1", "q4_k_m"];

/** Approximate llama.cpp bits per weight; GGUF size ~= fp16_bytes * bpw / 16. */
export const GGUF_BPW: Record<string, number> = {
  iq2_xxs: 2.06,
  iq2_m: 2.7,
  iq3_xxs: 3.06,
  iq4_xs: 4.25,
  q2_k_l: 3.35,
  q3_k_m: 3.91,
  q4_0: 4.5,
  q4_1: 5.0,
  q4_k_m: 4.83,
  q5_k_m: 5.67,
  q6_k: 6.56,
  q8_0: 8.5,
  bf16: 16,
  f16: 16,
};

const FP16_BPW = 16;

export function estimateQuantBytes(
  fp16Bytes: number | null | undefined,
  quant: string,
): number | null {
  if (!fp16Bytes || fp16Bytes <= 0) {
    return null;
  }
  const bpw = GGUF_BPW[quant];
  if (bpw == null) {
    return null;
  }
  return fp16Bytes * (bpw / FP16_BPW);
}

export function formatQuantSize(
  fp16Bytes: number | null | undefined,
  quant: string,
): string {
  const bytes = estimateQuantBytes(fp16Bytes, quant);
  return bytes == null ? "" : `~${formatBytes(bytes)}`;
}

export function buildQuantSizeLabels(
  fp16Bytes: number | null | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of QUANT_OPTIONS) {
    out[q.value] = formatQuantSize(fp16Bytes, q.value);
  }
  return out;
}

export const MOE_GGUF_ADAPTER_HINT =
  translateEnglish("exportPage.moeGgufAdapterHint");

export interface AdapterSizeInfo {
  params?: number | null;
  bytes?: number | null;
  rank?: number | null;
  ggufOuttype?: string | null;
}

// lora_A always quantizes to Q8_0; lora_B (rank-long rows) only when rank is a multiple of 32.
function loraGgufBytesPerParam(outtype: string, rank: number | null | undefined): number | null {
  switch (outtype.toLowerCase()) {
    case "q8_0":
      return rank != null && rank % 32 === 0 ? 34 / 32 : (34 / 32 + 2) / 2;
    case "f16":
    case "bf16":
      return 2;
    case "f32":
      return 4;
    default:
      return null;
  }
}

export function estimateAdapterBytes(adapter: AdapterSizeInfo | null | undefined): number | null {
  if (!adapter) {
    return null;
  }
  if (adapter.ggufOuttype) {
    const perParam = loraGgufBytesPerParam(adapter.ggufOuttype, adapter.rank);
    return perParam != null && adapter.params && adapter.params > 0
      ? Math.round(adapter.params * perParam)
      : null;
  }
  return adapter.bytes && adapter.bytes > 0 ? adapter.bytes : null;
}

export function getEstimatedSize(
  method: ExportMethod | null,
  quantLevels: string[],
  fp16Bytes: number | null | undefined,
  adapter?: AdapterSizeInfo | null,
): string {
  if (method === "gguf" && quantLevels.length > 0) {
    const perQuant = quantLevels.map((q) => estimateQuantBytes(fp16Bytes, q));
    if (perQuant.some((b) => b == null)) {
      return "";
    }
    let total = 0;
    for (const b of perQuant) {
      total += b ?? 0;
    }
    const label = `~${formatBytes(total)}`;
    return quantLevels.length === 1
      ? label
      : `${label} (${quantLevels.length} files)`;
  }
  if (method === "merged") {
    return fp16Bytes && fp16Bytes > 0 ? `~${formatBytes(fp16Bytes)}` : "";
  }
  if (method === "lora") {
    const adapterBytes = estimateAdapterBytes(adapter);
    if (adapterBytes != null) {
      return `~${formatBytes(adapterBytes)}`;
    }
    return "~100 MB";
  }
  return "";
}

export const METHOD_LABELS: Record<TrainingMethod, string> = {
  qlora: "QLoRA",
  lora: "LoRA",
  full: "Full Fine-tune",
  cpt: "Continued Pretraining",
};

export function exportGuideSteps(t: Translator = translateEnglish) {
  return [
    t("exportPage.guideSelectCheckpoint"),
    t("exportPage.guideChooseMethod"),
    t("exportPage.guideChooseQuant"),
    t("exportPage.guideExport"),
    t("exportPage.guideCompare"),
  ] as const;
}

export const GUIDE_STEPS = exportGuideSteps();


/** A null value means unverified (e.g. full_state without a weight probe). */
export interface AdapterFeatures {
  dora?: boolean | null;
  full_state?: boolean | null;
  moe_target_parameters?: boolean | null;
  non_uniform?: boolean | null;
}

export type AdapterFormat = "mlx" | "peft";

/** vLLM rejects DoRA / modules_to_save and ignores per-module rank, so require verified LoRA. */
export function adapterCompatibilityTip(
  format: AdapterFormat,
  features: AdapterFeatures | null | undefined,
  t: Translator = translateEnglish,
): string {
  if (format === "mlx") {
    return t(features?.non_uniform ? "exportPage.mlxRequiresUnsloth" : "exportPage.mlxCompatibility");
  }
  if (features?.dora || features?.full_state) return t("exportPage.peftNoVllm");
  if (features?.moe_target_parameters) return t("exportPage.peftMoeCompatibility");
  if (features?.non_uniform) return t("exportPage.peftPerModuleRanks");
  const verifiedPlain =
    features?.dora === false &&
    features.full_state === false &&
    features.moe_target_parameters === false &&
    features.non_uniform === false;
  return t(verifiedPlain ? "exportPage.peftVllmCompatibility" : "exportPage.peftCompatibility");
}

// The image LoRA route reports a path relative to the exports folder unless the user typed an absolute one.
export function savedLabel(path: string): string {
  return /^([a-zA-Z]:[\\/]|[\\/])/.test(path) ? path : `exports/${path}`;
}

export type ExportTab = "llm" | "diffusion-lora" | "q4nx";

export function resolveExportTab(tab: ExportTab, hasNpu: boolean): ExportTab {
  return tab === "q4nx" && !hasNpu ? "llm" : tab;
}
