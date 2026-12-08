// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
// No app imports: the node test runner loads this directly.

import type { AudioSourceSelection } from "./audio-run-request";
import type { AudioModelContext, AudioRunPatch } from "./tools/types";

type ReferenceTextField = "required" | "optional" | "hidden";

export function referenceTextField(
  ctx: Pick<AudioModelContext, "referenceTextMode">,
  patch: Pick<AudioRunPatch, "referenceTextMode">,
): ReferenceTextField {
  if (patch.referenceTextMode) return patch.referenceTextMode;
  switch (ctx.referenceTextMode) {
    case "required":
      return "required";
    case "unused":
      return "hidden";
    default:
      return "optional";
  }
}

/** Qwen3-TTS spellings; the backend maps them for other clone families. */
export const QWEN3_LANGUAGE_NAMES = [
  "Chinese",
  "English",
  "Japanese",
  "Korean",
  "German",
  "French",
  "Russian",
  "Portuguese",
  "Spanish",
  "Italian",
] as const;

const SPEAKER_LINE = /^\s*Speaker\s*\d+\s*:/im;

export function formatVibeVoiceScript(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || SPEAKER_LINE.test(trimmed)) return trimmed;
  return `Speaker 1: ${trimmed}`;
}

/** Order matters: it is the runtime's vector order. */
export const INDEX_TTS2_EMOTIONS = [
  { key: "happy", label: "Happy" },
  { key: "angry", label: "Angry" },
  { key: "sad", label: "Sad" },
  { key: "afraid", label: "Afraid" },
  { key: "disgusted", label: "Disgusted" },
  { key: "melancholic", label: "Melancholic" },
  { key: "surprised", label: "Surprised" },
  { key: "calm", label: "Calm" },
] as const;

export function emotionVectorString(vector: readonly number[]): string {
  return INDEX_TTS2_EMOTIONS.map((_, index) => {
    const value = vector[index];
    const clamped =
      typeof value === "number" && Number.isFinite(value)
        ? Math.min(1, Math.max(0, value))
        : 0;
    return String(Number(clamped.toFixed(2)));
  }).join(",");
}

type CloneBlockerKind =
  | "reference"
  | "reference-busy"
  | "reference-expired"
  | "reference-error"
  | "reference-text"
  | "text"
  | "panel";

interface CloneBlockerInput {
  reference: AudioSourceSelection | null;
  referenceBusy: boolean;
  referenceExpired: boolean;
  referenceError: string | null;
  referenceText: string;
  referenceTextField: ReferenceTextField;
  text: string;
  panelError: string | null;
}

export function cloneBlocker(
  input: CloneBlockerInput,
  t: Translator = translateEnglish,
): { kind: CloneBlockerKind; reason: string } | null {
  if (input.referenceExpired) {
    return {
      kind: "reference-expired",
      reason: t("audioPage.thisReferenceExpired"),
    };
  }
  if (input.referenceBusy) {
    return {
      kind: "reference-busy",
      reason: t("audioPage.waitingForTheReferenceToFinishUploading"),
    };
  }
  // A failed replacement hides the kept clip, so Generate waits until it is dismissed.
  if (input.referenceError) {
    return { kind: "reference-error", reason: input.referenceError };
  }
  if (!input.reference) {
    return {
      kind: "reference",
      reason: t("audioPage.needsAShortClipOfTheVoice"),
    };
  }
  if (input.referenceTextField === "required" && !input.referenceText.trim()) {
    return {
      kind: "reference-text",
      reason: t("audioPage.thisModelNeedsWhatSSaidIn"),
    };
  }
  if (!input.text.trim()) {
    return { kind: "text", reason: t("audioPage.typeTheTextToSpeak") };
  }
  if (input.panelError) return { kind: "panel", reason: input.panelError };
  return null;
}

/** Transcribe the reference by itself: only for a model that needs its words, a blank field,
 *  a usable clip, an STT model on disk, and once per reference. */
export function shouldAutoTranscribeReference(input: {
  mode: ReferenceTextField;
  referenceText: string;
  referenceId: string | null;
  referenceBusy: boolean;
  referenceExpired: boolean;
  sttReady: boolean;
  doneFor: string | null;
}): boolean {
  return (
    input.mode === "required" &&
    !input.referenceText.trim() &&
    input.referenceId !== null &&
    !input.referenceBusy &&
    !input.referenceExpired &&
    input.sttReady &&
    input.referenceId !== input.doneFor
  );
}

const seconds = (value: number) =>
  `${Number(value.toFixed(1)).toLocaleString("en-US")} s`;

/** The line under a reference clip within the length cap; null when its length is fine. */
export function referenceLengthHint(
  durationS: number | null,
  ideal: readonly [number, number],
  t: Translator = translateEnglish,
): string | null {
  if (durationS === null || !Number.isFinite(durationS)) return null;
  const [low, high] = ideal;
  if (durationS < low)
    return t("audioPage.referenceShorterThanIdeal", { duration: seconds(durationS), low: low, high: high });
  if (durationS > high)
    return t("audioPage.referenceLongerThanIdeal", { low: low, high: high });
  return null;
}
