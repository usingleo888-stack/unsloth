// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { EDIT_DIFF_MAX_WORDS } from "./edit-diff";
import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
import {
  type AudioSourceSelection,
  EDIT_SOURCE_MAX_SECONDS,
  EDIT_SOURCE_SLACK_SECONDS,
} from "./audio-run-request";
import {
  type EditDelivery,
  type EditMode,
} from "./edit-adapters";
import { countChanges } from "./edit-diff";

export function editCopy(t: Translator) {
  return {
    recordingLabel: t("audioPage.editCopy.recordingLabel"),
    recordingHint: t("audioPage.editCopy.recordingHint"),
    transcriptLabel: t("audioPage.editCopy.transcriptLabel"),
    transcriptHint: t("audioPage.editCopy.transcriptHint"),
    changesLabel: t("audioPage.editCopy.changesLabel"),
    changesPlaceholder: t("audioPage.editCopy.changesPlaceholder"),
    changesHint: t("audioPage.editCopy.changesHint"),
    resetLabel: t("audioPage.editCopy.resetLabel"),
    wordsTab: t("audioPage.editCopy.wordsTab"),
    deliveryTab: t("audioPage.editCopy.deliveryTab"),
    speedLabel: t("audioPage.editCopy.speedLabel"),
    pitchLabel: t("audioPage.editCopy.pitchLabel"),
    deliveryLabel: t("audioPage.editCopy.deliveryLabel"),
    pitchHint: t("audioPage.editCopy.pitchHint"),
    howItEditsTitle: t("audioPage.editCopy.howItEditsTitle"),
    vevo2SwitchNote: t("audioPage.editCopy.vevo2SwitchNote"),
    emptyText: t("audioPage.editCopy.emptyText"),
  };
}

export const EDIT_COPY = editCopy(translateEnglish);

export const EDIT_NO_SOURCE = translateEnglish("audioPage.editBlocker.noSource");
export const EDIT_SOURCE_BUSY = translateEnglish("audioPage.editBlocker.sourceBusy");
export const EDIT_SOURCE_EXPIRED = translateEnglish("audioPage.recordingExpired");
export const EDIT_SOURCE_TOO_LONG = translateEnglish("audioPage.editBlocker.sourceTooLong", { count: EDIT_SOURCE_MAX_SECONDS });
export const EDIT_TRANSCRIBING = translateEnglish("audioPage.editBlocker.transcribing");
export const EDIT_TRANSCRIPT_EMPTY = translateEnglish("audioPage.editBlocker.emptyTranscript");
export const EDIT_NO_CHANGES = translateEnglish("audioPage.editBlocker.noChanges");
export const EDIT_CHANGES_EMPTY = translateEnglish("audioPage.editBlocker.changesEmpty");
export const EDIT_DELIVERY_EMPTY = translateEnglish("audioPage.editBlocker.deliveryEmpty");

export type EditBlockerActionId =
  | "add-recording"
  | "choose-recording"
  | "transcribe"
  | "type-transcript"
  | "focus-changes";

interface EditBlockerAction {
  id: EditBlockerActionId;
  label: string;
}

interface EditBlocker {
  kind: string;
  reason: string;
  actions: readonly EditBlockerAction[];
}

interface EditBlockerInput {
  source: AudioSourceSelection | null;
  sourceBusy: boolean;
  sourceExpired: boolean;
  sourceError?: string | null;
  sourceDurationS: number | null;
  transcribing: boolean;
  transcript: string;
  edited: string;
  mode: EditMode;
  delivery: EditDelivery;
  panelError: string | null;
}

const blocker = (
  kind: string,
  reason: string,
  actions: EditBlockerAction[] = [],
): EditBlocker => ({ kind, reason, actions });

/** The first missing page input, in rail order. Model blockers come from the host first;
 *  Delivery reads no words, so the transcript steps apply to Words only. */
export function editBlocker(input: EditBlockerInput, t: Translator = translateEnglish): EditBlocker | null {
  if (!input.source && !input.sourceBusy) {
    return blocker("source", input.sourceError || t("audioPage.editBlocker.noSource"), [
      { id: "add-recording", label: t("audioPage.addRecording") },
    ]);
  }
  if (input.sourceBusy) return blocker("source-busy", t("audioPage.editBlocker.sourceBusy"));
  if (input.sourceExpired) {
    return blocker("source-expired", t("audioPage.recordingExpired"), [
      { id: "add-recording", label: t("audioPage.addItAgain") },
    ]);
  }
  if (
    typeof input.sourceDurationS === "number" &&
    input.sourceDurationS > EDIT_SOURCE_MAX_SECONDS + EDIT_SOURCE_SLACK_SECONDS
  ) {
    return blocker("source-too-long", t("audioPage.editBlocker.sourceTooLong", { count: EDIT_SOURCE_MAX_SECONDS }), [
      { id: "choose-recording", label: t("audioPage.chooseAnother") },
    ]);
  }
  if (input.mode === "words") {
    if (input.transcribing) return blocker("transcribing", t("audioPage.editBlocker.transcribing"));
    if (!input.transcript.trim()) {
      return blocker("transcript", t("audioPage.editBlocker.emptyTranscript"), [
        { id: "transcribe", label: t("audioPage.transcribeIt") },
        { id: "type-transcript", label: t("audioPage.typeTranscript") },
      ]);
    }
    if (!input.edited.trim()) {
      return blocker("changes-empty", t("audioPage.editBlocker.changesEmpty"), [
        { id: "focus-changes", label: t("audioPage.goToStep2") },
      ]);
    }
    const changes = countChanges(input.transcript, input.edited);
    if (changes === null) return blocker("too-long", t("audioPage.editBlocker.transcriptTooLong", { count: EDIT_DIFF_MAX_WORDS }));
    if (changes === 0) {
      return blocker("changes", t("audioPage.editBlocker.noChanges"), [
        { id: "focus-changes", label: t("audioPage.goToStep2") },
      ]);
    }
  }
  if (input.panelError) return blocker("panel", input.panelError);
  if (
    input.mode === "delivery" &&
    Math.abs(input.delivery.speed - 1) < 1e-6 &&
    !(input.delivery.pitchSteps > 0)
  ) {
    return blocker("delivery", t("audioPage.editBlocker.deliveryEmpty"));
  }
  return null;
}
