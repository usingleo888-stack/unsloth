// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
import type { VideoContinuationKeep, VideoStatus } from "./api.ts";

// The pipeline keeps 5 frames of the clip (two latent frames); the rest of the length is generated.
export const CONTINUATION_KEPT_FRAMES = 5;
// Mirrors the backend's CONTINUATION_MAX_SECONDS; the backend refuses a longer clip.
export const CONTINUATION_MAX_SECONDS = 15;

export const CONTINUATION_KEEP_OPTIONS: ReadonlyArray<{
  value: VideoContinuationKeep;
  labelKey: Parameters<Translator>[0];
}> = [
  { value: "last", labelKey: "videoPage.fromItsLastFrames" },
  { value: "first", labelKey: "videoPage.fromItsFirstFrames" },
];

export function supportsVideoContinuation(
  status: Pick<VideoStatus, "supports_video_continuation"> | null | undefined,
): boolean {
  return status?.supports_video_continuation === true;
}

export function continuationLengthError(numFrames: number, t: Translator = translateEnglish): string | null {
  return numFrames > CONTINUATION_KEPT_FRAMES
    ? null
    : t("videoPage.continuationLength", { frames: CONTINUATION_KEPT_FRAMES });
}

/** A note for a picked clip the backend will refuse as too long, or null (unknown durations pass). */
export function continuationDurationWarning(durationSeconds: number | undefined, t: Translator = translateEnglish): string | null {
  if (durationSeconds === undefined || durationSeconds <= CONTINUATION_MAX_SECONDS) return null;
  return t("videoPage.continuationTooLong", { duration: durationSeconds.toFixed(1), max: CONTINUATION_MAX_SECONDS });
}

export function continuationRequest(
  supported: boolean,
  clipDataUrl: string | null | undefined,
  keep: VideoContinuationKeep,
): { continuation_video?: string; continuation_keep?: VideoContinuationKeep } {
  if (!supported || !clipDataUrl) return {};
  return { continuation_video: clipDataUrl, continuation_keep: keep };
}
