// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../../i18n/message-format.ts";

export const H3_REFERENCE_MIN_SECONDS = 2;
export const H3_REFERENCE_MAX_SECONDS = 15;
// Matches validate_h3_reference_trim's slack: 2.3 - 0.3 is 1.9999999999999998.
const DURATION_EPSILON = 1e-6;

export interface ReferenceVideoTrimFeedback {
  message: string;
  invalid: boolean;
}

export interface ReferenceVideoTrim {
  start: number | null;
  end: number | null;
}

export function defaultReferenceVideoTrim(
  sourceDuration?: number,
): ReferenceVideoTrim {
  return sourceDuration !== undefined &&
    sourceDuration > H3_REFERENCE_MAX_SECONDS
    ? { start: 0, end: H3_REFERENCE_MAX_SECONDS }
    : { start: null, end: null };
}

export function referenceVideoTrimError(
  label: string,
  start: number | null,
  end: number | null,
  sourceDuration?: number,
  t: Translator = translateEnglish,
): string | null {
  if (
    sourceDuration !== undefined &&
    sourceDuration + DURATION_EPSILON < H3_REFERENCE_MIN_SECONDS
  ) {
    return t("videoPage.trimClipTooShort", { label });
  }
  if ((start === null) !== (end === null)) {
    return t("videoPage.trimNeedsBothTimes", { label });
  }
  if (start === null || end === null) {
    return sourceDuration !== undefined &&
      sourceDuration > H3_REFERENCE_MAX_SECONDS
      ? t("videoPage.trimNeedsSection", { label })
      : null;
  }
  const duration = end - start;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end <= start ||
    duration + DURATION_EPSILON < H3_REFERENCE_MIN_SECONDS ||
    duration - DURATION_EPSILON > H3_REFERENCE_MAX_SECONDS ||
    (sourceDuration !== undefined && end > sourceDuration + DURATION_EPSILON)
  ) {
    return t("videoPage.trimInvalidSection", { label });
  }
  return null;
}

export function referenceVideoTrimFeedback(
  label: string,
  start: number | null,
  end: number | null,
  sourceDuration?: number,
  t: Translator = translateEnglish,
): ReferenceVideoTrimFeedback {
  const source =
    sourceDuration !== undefined
      ? t("videoPage.trimSourceDuration", { seconds: sourceDuration.toFixed(1) })
      : "";
  const error = referenceVideoTrimError(label, start, end, sourceDuration, t);
  if (error) {
    return { message: t("videoPage.trimErrorMessage", { source, error }), invalid: true };
  }
  if (start !== null && end !== null) {
    if (
      sourceDuration !== undefined &&
      sourceDuration > H3_REFERENCE_MAX_SECONDS &&
      start === 0 &&
      end === H3_REFERENCE_MAX_SECONDS
    ) {
      return {
        message: t("videoPage.trimAutomaticSection", { source, seconds: H3_REFERENCE_MAX_SECONDS.toFixed(1) }),
        invalid: false,
      };
    }
    return {
      message: t("videoPage.trimSelectedSection", { source, start: start.toFixed(1), end: end.toFixed(1), duration: (end - start).toFixed(1) }),
      invalid: false,
    };
  }
  return {
    message: source
      ? t("videoPage.trimOptional", { source })
      : t("videoPage.trimIsOptionalForClipsUpTo15Seconds"),
    invalid: false,
  };
}
