// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { formatExtraArgs } from "../model-config/llama-extra-args";
import type { TranslationKey } from "@/i18n";
import {
  type PerModelConfig,
  CACHE_RAM_MAX,
  CACHE_RAM_MIN,
  CONTEXT_LENGTH_MIN,
  CTX_CHECKPOINTS_MAX,
  CTX_CHECKPOINTS_MIN,
  KV_CACHE_DTYPES,
  LOAD_MODES,
  N_BATCH_MAX,
  N_BATCH_MIN,
  N_PARALLEL_MAX,
  N_PARALLEL_MIN,
  SPECULATIVE_TYPES,
} from "../model-config/per-model-config";
import { validSharedExtraArgs } from "./extra-args";

type Validator = (value: unknown) => boolean;

const integer = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max;
const nullable =
  (valid: Validator): Validator =>
  (value) =>
    value === null || valid(value);
const choice = (value: unknown, values: readonly unknown[]): boolean =>
  values.includes(value);
const boolean: Validator = (value) => typeof value === "boolean";

const gpuId: Validator = (value) => integer(value, 0, 255);
// Mirrors LoadRequest.engram_precision.
const ENGRAM_PRECISION = /^[A-Za-z0-9_]{1,32}$/;
const cacheType = nullable(
  (value) => value === "f16" || choice(value, KV_CACHE_DTYPES),
);

// Engine choices stay local: the recipient may not have vLLM or SGLang installed.
export type SharedConfigKey = Exclude<
  keyof PerModelConfig,
  | "chatTemplateOverride"
  | "tensorSplit"
  | "maxSeqLength"
  | "mlxKvQuant"
  | "mlxInt8Prefill"
  | "mlxAnePrefill"
  | "mlxFastVerify"
  | "mlxPreserveDtype"
  | "mlxPleOffload"
  | "mlxExpertOffload"
  | "npuPowerMode"
  | "npuPrefillChunkLen"
  | "npuImgPreResize"
  | "engine"
  | "enginePrecision"
  | "engineParallelism"
  | "engineKvCacheDtype"
  | "engineSeed"
  | "engineGpuMemoryUtilization"
  | "loadIn4bit"
  // A named drafter can be a local directory.
  | "specDraftModel"
>;
type Field = { label: TranslationKey; valid: Validator; error?: TranslationKey };

export const SHARED_CONFIG_FIELDS: Record<SharedConfigKey, Field> = {
  customContextLength: {
    label: "runConfigSharing.fields.context",
    valid: nullable((value) =>
      integer(value, CONTEXT_LENGTH_MIN, 2_147_483_647),
    ),
  },
  kvCacheDtype: { label: "runConfigSharing.fields.kvCacheType", valid: cacheType },
  speculativeType: {
    label: "runConfigSharing.fields.speculativeDecoding",
    valid: nullable((value) => choice(value, SPECULATIVE_TYPES)),
  },
  specDraftNMax: {
    label: "runConfigSharing.fields.draftTokens",
    valid: nullable((value) => integer(value, 1, 16)),
  },
  specDraftCacheDtype: { label: "runConfigSharing.fields.draftKvCacheType", valid: cacheType },
  nParallel: {
    label: "runConfigSharing.fields.parallelSlots",
    valid: nullable((value) => integer(value, N_PARALLEL_MIN, N_PARALLEL_MAX)),
  },
  reasoningBudget: {
    label: "runConfigSharing.fields.reasoningBudget",
    valid: (value) => integer(value, -1, 2_147_483_647),
  },
  reasoningBudgetMessage: {
    label: "runConfigSharing.fields.reasoningBudgetMessage",
    valid: (value) => value === "",
    error:
      "runConfigSharing.fields.reasoningBudgetMessageCannotBeShared",
  },
  nBatch: {
    label: "runConfigSharing.fields.batchSize",
    valid: nullable((value) => integer(value, N_BATCH_MIN, N_BATCH_MAX)),
  },
  nUbatch: {
    label: "runConfigSharing.fields.microBatchSize",
    valid: nullable((value) => integer(value, N_BATCH_MIN, N_BATCH_MAX)),
  },
  loadMode: {
    label: "runConfigSharing.fields.loadMode",
    valid: nullable((value) => choice(value, LOAD_MODES)),
  },
  ctxCheckpoints: {
    label: "runConfigSharing.fields.contextCheckpoints",
    valid: nullable((value) =>
      integer(value, CTX_CHECKPOINTS_MIN, CTX_CHECKPOINTS_MAX),
    ),
  },
  cacheRam: {
    label: "runConfigSharing.fields.promptCacheRam",
    valid: nullable((value) => integer(value, CACHE_RAM_MIN, CACHE_RAM_MAX)),
  },
  tensorParallel: { label: "runConfigSharing.fields.tensorParallel", valid: boolean },
  disableVision: { label: "runConfigSharing.fields.disableVision", valid: boolean },
  engramPrecision: {
    label: "runConfigSharing.fields.engramTable",
    // A link spells null as "null", which must not read as a precision of that name.
    valid: nullable(
      (value) =>
        typeof value === "string" &&
        value !== "null" &&
        ENGRAM_PRECISION.test(value),
    ),
  },
  llamaExtraArgs: {
    label: "runConfigSharing.fields.extraArguments",
    valid: nullable(validSharedExtraArgs),
    error:
      "runConfigSharing.fields.extraArgumentsCannotBeShared",
  },
  gpuMemoryMode: {
    label: "runConfigSharing.fields.gpuMemoryMode",
    valid: (value) => value === "auto" || value === "manual",
  },
  gpuLayers: {
    label: "runConfigSharing.fields.gpuLayers",
    valid: (value) => integer(value, -1, 2_147_483_647),
  },
  nCpuMoe: {
    label: "runConfigSharing.fields.cpuMoeLayers",
    valid: (value) => integer(value, 0, 2_147_483_647),
  },
  selectedGpuIds: {
    label: "runConfigSharing.fields.gpuDevices",
    valid: nullable(
      (value) =>
        Array.isArray(value) &&
        value.length > 0 &&
        value.length <= 256 &&
        value.every(gpuId) &&
        new Set(value).size === value.length,
    ),
  },
  selectedGpuIndexKind: {
    label: "runConfigSharing.fields.gpuDeviceIndexType",
    valid: nullable(
      (value) =>
        value === "physical" || value === "vulkan" || value === "cuda_device",
    ),
  },
};

export const SHARED_CONFIG_KEYS = Object.keys(
  SHARED_CONFIG_FIELDS,
) as SharedConfigKey[];

export function isSharedConfigKey(key: string): key is SharedConfigKey {
  return Object.hasOwn(SHARED_CONFIG_FIELDS, key);
}

export function formatSharedConfigValue(
  key: SharedConfigKey,
  config: Partial<PerModelConfig>,
  t: (key: TranslationKey) => string,
): string {
  if (key === "llamaExtraArgs") {
    return formatExtraArgs(config.llamaExtraArgs) || t("runConfigSharing.noExtraArguments");
  }
  const value = config[key];
  return value == null
    ? t("chatRunSettings.modelConfig.default")
    : typeof value === "string" && value !== ""
      ? value
      : JSON.stringify(value);
}

export function mergeSharedRunConfig(
  defaults: PerModelConfig,
  patch: Partial<PerModelConfig>,
): PerModelConfig {
  const provided = Object.fromEntries(
    SHARED_CONFIG_KEYS.filter((key) => Object.hasOwn(patch, key))
      .map((key) => [key, patch[key]] as const)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, Array.isArray(value) ? [...value] : value]),
  );
  const gpuSelectionChanged = (
    ["selectedGpuIds", "selectedGpuIndexKind"] as const
  ).some(
    (key) =>
      Object.hasOwn(provided, key) &&
      JSON.stringify(provided[key] ?? null) !==
        JSON.stringify(defaults[key] ?? null),
  );
  if (
    gpuSelectionChanged ||
    provided.gpuMemoryMode === "auto" ||
    provided.gpuLayers === -1
  ) {
    provided.tensorSplit = null;
  }
  return { ...defaults, ...provided };
}
