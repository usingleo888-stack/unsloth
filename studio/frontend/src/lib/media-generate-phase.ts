// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../i18n/message-format.ts";

export interface MediaGeneratePhaseProgress {
  // enhance, encode, denoise, decode, export (video); absent or null (sd.cpp) means denoise.
  phase?: string | null;
  step: number;
  total: number;
  eta_seconds?: number | null;
}

export function generatePhaseLabel(
  p: MediaGeneratePhaseProgress,
  opts: { hasAudio?: boolean; formatEta?: (seconds: number) => string; t?: Translator } = {},
): string {
  const t = opts.t ?? translateEnglish;
  if (p.phase === "enhance") return t("videoPage.phaseEnhancing");
  if (p.phase === "encode") return t("videoPage.phaseEncodingPrompt");
  if (p.phase === "decode") return opts.hasAudio ? t("videoPage.phaseDecodingVideoAudio") : t("videoPage.phaseDecoding");
  if (p.phase === "export") return t("videoPage.phaseEncodingVideo");
  const base = t("videoPage.phaseDenoising");
  // Step 0 is still running (compile warmup included), so no 0/N is shown.
  if (p.step <= 0 || p.total <= 0) return base;
  const fmt = opts.formatEta ?? ((seconds: number) => `${Math.max(0, Math.round(seconds))}s`);
  const eta = p.eta_seconds != null ? fmt(p.eta_seconds) : "";
  // Bullet separator matches ModelLoadDescription's line split; one line truncated in the 18rem card.
  return t("videoPage.phaseDenoisingProgress", { phase: base, step: p.step, total: p.total, eta: eta ? ` · ~${eta}` : "" });
}

export function sameGenerateProgress(
  a: { step: number; eta_seconds?: number | null; phase?: string | null; preview_seq?: number },
  b: { step: number; eta_seconds?: number | null; phase?: string | null; preview_seq?: number },
): boolean {
  return (
    a.step === b.step &&
    a.eta_seconds === b.eta_seconds &&
    a.phase === b.phase &&
    (a.preview_seq ?? 0) === (b.preview_seq ?? 0)
  );
}
