// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

/** What the Restyle tab shows about setup, from /video/restyle/status. Pure, so it is testable. */

import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
import type { TranslationKey } from "../../i18n/message-format.ts";
export interface RestyleSetupProgress {
  active: boolean;
  phase: string | null;
  weights?: "bf16" | "q8_0" | null;
  bytes_done?: number | null;
  bytes_total?: number | null;
  error?: string | null;
  cancelling?: boolean;
}

export interface RestyleStatusLike {
  available: boolean;
  reason: string | null;
  missing?: string[];
  can_setup?: boolean;
  refusal?: string | null;
  weights?: "bf16" | "q8_0" | null;
  vram_gib?: number | null;
  setup?: RestyleSetupProgress | null;
}

export type RestyleSetupView =
  | { kind: "ready" }
  | { kind: "refused"; message: string }
  | { kind: "blocked"; message: string }
  | { kind: "offer"; message: string; error: string | null }
  | {
      kind: "running";
      label: string;
      percent: number | null;
      cancelling: boolean;
    };

const PHASE_LABEL: Partial<Record<string, TranslationKey>> = {
  engine: "videoPage.restyleInstallingEngine",
  download: "videoPage.downloadingCosmos3NanoSimTransfer",
  merge: "videoPage.mergingTheTransformerIntoOneFile",
  vae: "videoPage.preparingTheWan22Vae",
  quantize: "videoPage.makingThe8BitCopyForThisGpu",
};

function gb(bytes: number): string {
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

export function restyleSetupView(
  status: RestyleStatusLike | null,
  t: Translator = translateEnglish,
): RestyleSetupView | null {
  if (status === null) return null;
  const setup = status.setup;
  if (setup?.active) {
    const done = setup.bytes_done ?? null;
    const total = setup.bytes_total ?? null;
    const percent =
      done != null && total
        ? Math.min(100, Math.round((done / total) * 100))
        : null;
    const phaseKey = PHASE_LABEL[setup.phase ?? ""];
    const base = t(phaseKey ?? "videoPage.settingUpRestyle");
    const label =
      done != null && total ? t("videoPage.restyleSetupProgress", { phase: base, done: gb(done), total: gb(total) }) : base;
    return {
      kind: "running",
      label,
      percent,
      cancelling: setup.cancelling === true,
    };
  }
  if (status.available) return { kind: "ready" };
  if (status.refusal) return { kind: "refused", message: status.refusal };
  if (!status.can_setup) {
    return {
      kind: "blocked",
      message: status.reason ?? t("videoPage.restyleIsNotSetUpHereAlt"),
    };
  }
  const missing = status.missing ?? [];
  const parts: string[] = [];
  if (missing.includes("engine"))
    parts.push(t("videoPage.installsTheStableDiffusionCppServer"));
  if (missing.includes("weights")) {
    parts.push(
      status.weights === "q8_0"
        ? t("videoPage.restyleDownloadingQuantizedWeights")
        : t("videoPage.restyleDownloadingWeights"),
    );
  }
  const message = t("videoPage.restyleSetupOffer", { steps: parts.join(t("videoPage.restyleSetupStepSeparator")) });
  const error =
    setup?.phase === "error" ? (setup.error ?? t("videoPage.restyleSetupFailed")) : null;
  return { kind: "offer", message, error };
}
