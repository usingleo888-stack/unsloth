// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../i18n/message-format.ts";
import { resolvedSelectValue, type ResolvedControl } from "./resolved-precision.ts";

export const INT8_ATTENTION_CHOICES = ["auto", "on", "off"] as const;
export type Int8AttentionChoice = (typeof INT8_ATTENTION_CHOICES)[number];

export function int8AttentionLabel(t: Translator = translateEnglish): string {
  return t("videoPage.int8Attention");
}

export const INT8_ATTENTION_LABEL = int8AttentionLabel();

export function int8AttentionOptions(t: Translator = translateEnglish): [Int8AttentionChoice, string][] {
  return [["auto", t("videoPage.auto")], ["on", t("videoPage.on")], ["off", t("videoPage.off")]];
}

export const INT8_ATTENTION_OPTIONS = int8AttentionOptions();

export function int8AttentionHint(t: Translator = translateEnglish): string {
  return t("videoPage.int8AttentionHint");
}

export const INT8_ATTENTION_HINT = int8AttentionHint();

export function attentionSelectHint(t: Translator = translateEnglish): string {
  return t("videoPage.attentionSelectHint");
}

export const ATTENTION_SELECT_HINT = attentionSelectHint();

/** Null leaves the select alone (older backend, sd.cpp, MLX); a declined "on" snaps to "off". */
export function int8AttentionSelection(
  resolved: ResolvedControl | undefined | null,
): Int8AttentionChoice | null {
  return resolvedSelectValue(resolved, (v) => {
    const text = v.trim().toLowerCase();
    if (text === "none") return "off";
    return INT8_ATTENTION_CHOICES.find((o) => o === text) ?? null;
  });
}
