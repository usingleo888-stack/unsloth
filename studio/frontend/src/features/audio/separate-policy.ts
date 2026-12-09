// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// Free of app imports so the node test runner can load it directly.

import type { SeparationGoal } from "./audio-cpp-catalog";
import type { AudioGenerationPresentation } from "./audio-page-policy";
import type { AudioSourceSelection } from "./audio-run-request";
import type { AudioToolPanel } from "./tools/types";
import { translateEnglish, type TranslationKey, type Translator } from "../../i18n/message-format.ts";

export const SEPARATE_EXPIRED_MESSAGE = "This recording expired. Add it again.";

/** Mirrors SEPARATE_MAX_SECONDS in studio/backend/routes/inference.py. */
export const SEPARATE_MAX_SECONDS = 600;

export const ROFORMER_FAMILIES: ReadonlySet<string> = new Set([
  "bs_roformer",
  "mel_band_roformer",
]);

export type SeparateBlockerKind =
  | "source"
  | "source-busy"
  | "source-expired"
  | "source-error"
  | "too-long";

export interface SeparateBlocker {
  kind: SeparateBlockerKind;
  reason: string;
}

function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function separateBlocker({
  source,
  sourceBusy,
  sourceExpired,
  sourceError,
}: {
  source: AudioSourceSelection | null;
  sourceBusy: boolean;
  sourceExpired: boolean;
  sourceError: string | null;
}, t: Translator = translateEnglish): SeparateBlocker | null {
  if (sourceBusy) {
    return {
      kind: "source-busy",
      reason: t("audioPage.separateBlocker.uploading"),
    };
  }
  if (sourceError) return { kind: "source-error", reason: sourceError };
  if (!source) return { kind: "source", reason: t("audioPage.separateBlocker.sourceMissing") };
  if (sourceExpired) {
    return {
      kind: "source-expired",
      reason: t("audioPage.separateBlocker.sourceExpired"),
    };
  }
  if (
    source.durationS !== null &&
    source.durationS > SEPARATE_MAX_SECONDS + 0.5
  ) {
    return {
      kind: "too-long",
      reason: t("audioPage.separateBlocker.sourceTooLong", { duration: clock(source.durationS) }),
    };
  }
  return null;
}

// GPU seconds per second of audio, measured on the pinned runtime (180 s track).
const GPU_SECONDS_PER_SECOND: Record<string, number> = {
  htdemucs: 0.032,
  htdemucs_6stems: 0.036,
  bs_roformer: 0.056,
  mel_band_roformer: 0.056,
};
const ROFORMER_NO_OVERLAP_SECONDS_PER_SECOND = 0.016;

export function estimateSeparateSeconds(
  family: string | null | undefined,
  durationS: number | null | undefined,
  overlap: boolean,
): number | null {
  if (!family || !durationS || durationS <= 0) return null;
  const rate =
    ROFORMER_FAMILIES.has(family) && !overlap
      ? ROFORMER_NO_OVERLAP_SECONDS_PER_SECOND
      : GPU_SECONDS_PER_SECOND[family];
  if (rate === undefined) return null;
  return Math.max(1, Math.round(rate * durationS + durationS / 60));
}

/** RoFormers on the CPU take minutes for seconds of audio (142 s for an 8 s clip). */
export function separateCpuWarning(
  family: string | null | undefined,
  device: string | null | undefined,
  t: Translator = translateEnglish,
): string | null {
  if (device !== "cpu" || !family) return null;
  if (ROFORMER_FAMILIES.has(family)) {
    return t("audioPage.separateCpuWarning.roformer");
  }
  return Object.hasOwn(GPU_SECONDS_PER_SECOND, family)
    ? t("audioPage.separateCpuWarning.slow")
    : t("audioPage.separateCpuWarning.generic");
}

export interface OverlapValue {
  overlap: boolean;
}

export function overlapRequest(value: OverlapValue | undefined): {
  options?: { num_overlap: number };
} {
  return value?.overlap === false ? { options: { num_overlap: 1 } } : {};
}

export function overlapReloads(
  lastOverlap: boolean | undefined,
  overlap: boolean,
): boolean {
  return (lastOverlap ?? true) !== overlap;
}

const GOAL_COPY: Record<
  SeparationGoal,
  { verb: TranslationKey; emptyTitle: TranslationKey; oneFile: boolean }
> = {
  stems: { verb: "audioPage.separateGoal.stems", emptyTitle: "audioPage.separateGoal.stemsEmpty", oneFile: false },
  voice: {
    verb: "audioPage.separateGoal.voice",
    emptyTitle: "audioPage.separateGoal.voiceEmpty",
    oneFile: true,
  },
  restore: {
    verb: "audioPage.separateGoal.restore",
    emptyTitle: "audioPage.separateGoal.restoreEmpty",
    oneFile: true,
  },
  speakers: {
    verb: "audioPage.separateGoal.speakers",
    emptyTitle: "audioPage.separateGoal.speakersEmpty",
    oneFile: false,
  },
};

const goalCopy = (goal: SeparationGoal | null | undefined) =>
  GOAL_COPY[goal ?? "stems"];

export function separateVerb(
  goal: SeparationGoal | null | undefined,
  t: Translator = translateEnglish,
): string {
  return t(goalCopy(goal).verb);
}

export function separateEmptyTitle(
  goal: SeparationGoal | null | undefined,
  t: Translator = translateEnglish,
): string {
  return t(goalCopy(goal).emptyTitle);
}

/** Spec options an s2s model takes, over any tool panel's; undefined when there are none. */
export function separateRunOptions<T>(
  toolOptions: Readonly<Record<string, T>> | undefined,
  specOptions: Readonly<Record<string, T>>,
): Record<string, T> | undefined {
  const merged = { ...(toolOptions ?? {}), ...specOptions };
  return Object.keys(merged).length > 0 ? merged : undefined;
}

export function separateAnnouncement(files: number, t: Translator = translateEnglish): string {
  if (files === 1) return t("audioPage.separateAnnouncement.one");
  return t("audioPage.separateAnnouncement.many", { count: files });
}

export function separatePresentation(
  presentation: AudioGenerationPresentation | null,
  phase: string | null,
  reloading: boolean,
  goal: SeparationGoal | null = null,
  t: Translator = translateEnglish,
): AudioGenerationPresentation | null {
  if (!presentation) return null;
  const verb = separateVerb(goal, t);
  switch (phase) {
    case "preparing":
      return { ...presentation, status: t("audioPage.separateStatus.preparing") };
    case "generating":
      return {
        ...presentation,
        status: reloading
          ? t("audioPage.separateStatus.reloading", { action: verb.toLowerCase() })
          : t("audioPage.separateStatus.running", { action: verb }),
      };
    case "finishing":
      return {
        ...presentation,
        status: t(goalCopy(goal).oneFile ? "audioPage.separateStatus.saving" : "audioPage.separateStatus.savingStems"),
      };
    case "stopping":
      return { ...presentation, status: t("audioPage.separateStatus.stopping") };
    default:
      return presentation;
  }
}

/** Overlap is a load-time setting, so changing it reloads the model. */
export const roformerOverlapLogic: Omit<
  AudioToolPanel<OverlapValue>,
  "Component"
> = {
  id: "roformer-overlap",
  families: [...ROFORMER_FAMILIES],
  workflows: ["separate"],
  title: "Overlap",
  claims: [],
  initial: () => ({ overlap: true }),
  toRequest: (value) => overlapRequest(value),
};
