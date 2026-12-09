// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// Free of app imports so the node test runner can load it directly.

import { formatSeconds } from "../audio/components/waveform-peaks";
import { orderStems, stemLabel } from "../audio/separation-stems";
import { AUDIO_WORKFLOWS, audioWorkflowText } from "../audio/workflows";
import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
import type { LibraryItem } from "./api";

export { audioWorkflowText };

export type LibraryAudioWorkflow = (typeof AUDIO_WORKFLOWS)[number];

export function audioWorkflow(item: LibraryItem): LibraryAudioWorkflow | null {
  const id = item.audio?.workflow;
  return AUDIO_WORKFLOWS.find((workflow) => workflow.id === id) ?? null;
}

export function audioDetail(item: LibraryItem, t: Translator = translateEnglish): string | null {
  const audio = item.audio;
  if (!audio) return null;
  if (audio.workflow === "separate") return audio.role ? stemLabel(audio.role, t) : null;
  if (audio.workflow !== "music") return null;
  const kind = audio.role === "edit"
    ? t("library.audio.detail.edit")
    : audio.mode === "sfx"
      ? t("library.audio.detail.soundEffect")
      : t("library.audio.detail.song");
  return audio.variation
    ? t("library.audio.detail.variation", { kind, variation: audio.variation })
    : kind;
}

export function audioSummary(item: LibraryItem, t: Translator = translateEnglish): string[] {
  const audio = item.audio;
  if (!audio) return [];
  const workflow = audioWorkflow(item);
  const what = audioDetail(item, t) ?? (workflow ? audioWorkflowText(workflow.id, t).label : null);
  return [audio.durationS ? formatSeconds(audio.durationS) : null, what ?? null].filter(
    (part): part is string => part !== null,
  );
}

/** A run's clips in Audio page order; empty outside a run. */
export function runSiblings(items: readonly LibraryItem[], item: LibraryItem): LibraryItem[] {
  const groupId = item.audio?.groupId;
  if (!groupId) return [];
  const run = items.filter((other) => other.audio?.groupId === groupId);
  const stems = orderStems(run.map((other) => other.audio?.role ?? ""));
  const rank = (other: LibraryItem) =>
    other.audio?.workflow === "separate"
      ? stems.indexOf(other.audio.role ?? "")
      : (other.audio?.variation ?? 0);
  return run.sort((a, b) => rank(a) - rank(b));
}

export function audioWorkflowOptions(items: readonly LibraryItem[]): LibraryAudioWorkflow[] {
  const present = new Set(items.map((item) => item.audio?.workflow));
  return AUDIO_WORKFLOWS.filter((workflow) => present.has(workflow.id));
}
