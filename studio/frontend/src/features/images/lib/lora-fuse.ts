// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator, type TranslationKey } from "../../../i18n/message-format.ts";

import { resolvedSelectValue, type ResolvedControl } from "../../../lib/resolved-precision.ts";

/** Per-load "Merge LoRA for speed" choice; auto follows UNSLOTH_DIFFUSION_LORA_FUSE, else off. */
export const LORA_FUSE_CHOICES = ["auto", "on", "off"] as const;
export type LoraFuseChoice = (typeof LORA_FUSE_CHOICES)[number];

export const LORA_FUSE_CONTROL_LABEL = translateEnglish("imagesPage.loraFuseLabel");

export function loraFuseOptions(localize: Translator = translateEnglish): [LoraFuseChoice, string][] {
  return [
    ["auto", localize("imagesPage.auto")],
    ["on", localize("imagesPage.on")],
    ["off", localize("imagesPage.off")],
  ];
}

export const LORA_FUSE_OPTIONS = loraFuseOptions();

export const LORA_FUSE_CONTROL_HINT = translateEnglish("imagesPage.loraFuseHint");

/** Null leaves the select alone (older backend, sd.cpp, MLX). */
export function loraFuseSelection(
  resolved: ResolvedControl | undefined | null,
): LoraFuseChoice | null {
  return resolvedSelectValue(resolved, (v) => {
    const text = v.trim().toLowerCase();
    return LORA_FUSE_CHOICES.find((o) => o === text) ?? null;
  });
}

/** Loaded build row for the backend's `lora_fuse` status: whether the attached LoRA set is folded into the weights. */
// Folding rounds the merged weights once to the denoiser's dtype, so the output is close to, not bit for bit, the
// unfused one.
const LORA_FUSE_KEYS: Record<string, { label: TranslationKey; detail: TranslationKey }> = {
  fused: {
    label: "imagesPage.loraFuseState1",
    detail: "imagesPage.loraFuseStateDetail1",
  },
  baked: {
    label: "imagesPage.loraFuseState2",
    detail: "imagesPage.loraFuseStateDetail2",
  },
  side_branch: {
    label: "imagesPage.loraFuseState3",
    detail: "imagesPage.loraFuseStateDetail3",
  },
  pending: {
    label: "imagesPage.loraFuseState4",
    detail: "imagesPage.loraFuseStateDetail4",
  },
  disabled: {
    label: "imagesPage.loraFuseState5",
    detail: "imagesPage.loraFuseStateDetail5",
  },
  bit_exact: {
    label: "imagesPage.loraFuseState6",
    detail: "imagesPage.loraFuseStateDetail6",
  },
  offload: {
    label: "imagesPage.loraFuseState7",
    detail: "imagesPage.loraFuseStateDetail7",
  },
  quantized: {
    label: "imagesPage.loraFuseState8",
    detail: "imagesPage.loraFuseStateDetail8",
  },
  unsupported: {
    label: "imagesPage.loraFuseState9",
    detail: "imagesPage.loraFuseStateDetail9",
  },
};

export function loraFuseLabel(
  status: string | null | undefined,
  localize: Translator = translateEnglish,
): { label: string; detail: string } | null {
  if (!status || !Object.hasOwn(LORA_FUSE_KEYS, status)) return null;
  const keys = LORA_FUSE_KEYS[status];
  return { label: localize(keys.label), detail: localize(keys.detail) };
}
