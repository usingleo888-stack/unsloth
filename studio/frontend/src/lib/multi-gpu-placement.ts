// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../i18n/message-format.ts";
import type { TranslationKey } from "../i18n/message-format.ts";

/** The backend's `multi_gpu` status (diffusion_multigpu.placement_status), the parts the Loaded build row reads. */
export interface MultiGpuStatus {
  decision?: {
    chosen?: string | null;
    summary?: string | null;
    primary?: string | null;
    rejected?: { kind?: string | null; reason?: string | null }[] | null;
  } | null;
  cfg_parallel?: {
    armed?: boolean | null;
    declined?: string | null;
    placement?: { chosen?: string | null; reason?: string | null } | null;
  } | null;
  [key: string]: unknown;
}

const CHOSEN_LABELS: Partial<Record<string, TranslationKey>> = {
  companion_split: "videoPage.multiGpuCompanion",
  layer_split: "videoPage.multiGpuLayer",
  cfg_replica: "videoPage.multiGpuGuidance",
  tensor_parallel: "videoPage.multiGpuTensor",
  one_card: "videoPage.multiGpuOneCard",
  offload: "videoPage.multiGpuOneCardOffload",
};

/** Component placement and the guidance split match one card exactly; a batch split does not (diffusion_multigpu). */
export function multiGpuBatchNote(t: Translator = translateEnglish): string {
  return t("videoPage.multiGpuBatchNote");
}

export const MULTI_GPU_BATCH_NOTE = multiGpuBatchNote();

function stripPrefix(text: string): string {
  return text.replace(/^placement:\s*/, "").trim();
}

/**
 * Loaded build row for a multi-card load: what the placement chose and why, with the batch-split note. null when the
 * load had one card to use (no decision recorded) or an older backend sent nothing.
 */
export function multiGpuPlacementRow(
  status: MultiGpuStatus | null | undefined,
  t: Translator = translateEnglish,
): { label: string; detail: string } | null {
  const decision = status?.decision;
  const chosen = (decision?.chosen ?? "").trim();
  if (!decision || !chosen) return null;
  const parts: string[] = [];
  const summary = stripPrefix(decision.summary ?? "");
  if (summary) parts.push(`${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`);
  // The CFG replica verdict (chosen + reason) when the planner weighed one and the summary does not already say it.
  const replica = status?.cfg_parallel?.placement;
  const replicaReason = (replica?.reason ?? "").trim();
  if (replicaReason && !summary.includes(stripPrefix(replicaReason))) {
    parts.push(
      replica?.chosen === "cfg_replica"
        ? t("videoPage.multiGpuGuidanceReason", { reason: stripPrefix(replicaReason) })
        : t("videoPage.multiGpuNoGuidanceReason", { reason: stripPrefix(replicaReason) }),
    );
  }
  const rejected = (decision.rejected ?? [])
    .map((r) => (r?.reason ?? "").trim())
    .filter((r) => r && !parts.some((p) => p.includes(r)));
  if (rejected.length) parts.push(t("videoPage.multiGpuRejected", { reasons: rejected.join("; ") }));
  parts.push(multiGpuBatchNote(t));
  const label = CHOSEN_LABELS[chosen];
  return { label: label ? t(label) : chosen.replace(/_/g, " "), detail: parts.join(" ") };
}
