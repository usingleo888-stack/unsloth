// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish } from "../../../i18n/message-format.ts";

const MLX_DRAFTER_LABEL_KEYS: Record<
  string,
  | "chatRunSettings.modelConfig.specMtp"
  | "chatRunSettings.modelConfig.specDflash"
  | "chatRunSettings.modelConfig.specDspark"
  | "chatRunSettings.modelConfig.specEagle3"
> = {
  mtp: "chatRunSettings.modelConfig.specMtp",
  dflash: "chatRunSettings.modelConfig.specDflash",
  dspark: "chatRunSettings.modelConfig.specDspark",
  eagle3: "chatRunSettings.modelConfig.specEagle3",
};

type MlxFallbackTranslationKey =
  | "chatRunSettings.mlxFallbackDrafterNotFound"
  | "chatRunSettings.mlxFallbackDrafterIncompatible"
  | "chatRunSettings.mlxFallbackDrafterNoMemory"
  | "chatRunSettings.mlxFallbackRuntimeError"
  | "chatRunSettings.mlxFallbackAutoContextCost"
  | "chatRunSettings.mlxFallbackOutcomeNone"
  | "chatRunSettings.mlxFallbackOutcomeNgram"
  | "chatRunSettings.mlxFallbackOutcomeDrafter"
  | "chatRunSettings.modelConfig.specMtp"
  | "chatRunSettings.modelConfig.specDflash"
  | "chatRunSettings.modelConfig.specDspark"
  | "chatRunSettings.modelConfig.specEagle3";

type MlxFallbackTranslate = (
  key: MlxFallbackTranslationKey,
  values?: Record<string, string | number | boolean | null | undefined>,
) => string;

/** Copy for an MLX load's spec_fallback_reason, or null for a code MLX does not report. Several
 *  backend paths share each code, so the copy states only what every one of them implies, and the
 *  outcome follows what runs: the reason can name a drafter passed over while another attached. */
export function mlxSpecFallbackMessage(
  reason: string,
  drafterKind: string | null,
  t: MlxFallbackTranslate = translateEnglish,
): string | null {
  const drafterLabelKey =
    drafterKind == null ? undefined : MLX_DRAFTER_LABEL_KEYS[drafterKind];
  const drafter =
    drafterKind == null
      ? undefined
      : drafterLabelKey
        ? t(drafterLabelKey)
        : drafterKind;
  const outcome =
    drafterKind == null
      ? t("chatRunSettings.mlxFallbackOutcomeNone")
      : drafterKind === "ngram"
        ? t("chatRunSettings.mlxFallbackOutcomeNgram")
        : t("chatRunSettings.mlxFallbackOutcomeDrafter", {
            drafter,
          });
  switch (reason) {
    case "drafter_not_found":
      return t("chatRunSettings.mlxFallbackDrafterNotFound", { outcome });
    case "drafter_incompatible":
      return t("chatRunSettings.mlxFallbackDrafterIncompatible", { outcome });
    case "drafter_no_memory":
      return t("chatRunSettings.mlxFallbackDrafterNoMemory", { outcome });
    case "runtime_error":
      return t("chatRunSettings.mlxFallbackRuntimeError", { outcome });
    case "auto_context_cost":
      return t("chatRunSettings.mlxFallbackAutoContextCost", { outcome });
    default:
      return null;
  }
}
