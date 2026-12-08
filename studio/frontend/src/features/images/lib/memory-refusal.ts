// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish } from "../../../i18n/message-format.ts";

/** Backend: diffusion_memory.IMAGE_REFUSAL_HEADER. */
export const MEMORY_REFUSAL_HEADER = "X-Unsloth-Refusal";
export const MEMORY_REFUSAL_KIND = "memory-estimate";

/** The backend quotes this label in the refusal text; keep the two identical. */
export const ALLOW_OVERSIZED_LABEL = translateEnglish("imagesPage.allowOversized");
export const ALLOW_OVERSIZED_HINT = translateEnglish("imagesPage.allowOversizedHint");
export const MEMORY_REFUSAL_TITLE = translateEnglish("imagesPage.memoryRefusalTitle");
export const GENERATE_ANYWAY_LABEL = translateEnglish("imagesPage.generateAnyway");

export class MemoryEstimateRefusalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MemoryEstimateRefusalError";
  }
}

export function isMemoryEstimateRefusal(
  status: number,
  refusalHeader: string | null | undefined,
): boolean {
  return (
    status === 400 &&
    (refusalHeader ?? "").trim().toLowerCase() === MEMORY_REFUSAL_KIND
  );
}

export function shouldOfferGenerateAnyway(input: {
  error: unknown;
  allowOversizedSent: boolean;
}): boolean {
  return (
    input.error instanceof MemoryEstimateRefusalError && !input.allowOversizedSent
  );
}

export function allowOversizedField(
  persistedSetting: boolean,
  oneShot: boolean,
): true | undefined {
  return persistedSetting || oneShot ? true : undefined;
}

export function shouldRunQueuedOversizedRetry(input: {
  queued: boolean;
  busy: unknown;
}): boolean {
  return input.queued && input.busy === null;
}
