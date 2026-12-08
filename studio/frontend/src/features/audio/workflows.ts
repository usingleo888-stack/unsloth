// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// Free of app imports so the node test runner and the sidebar can load it directly.

import {
  ArrowReloadHorizontalIcon,
  ClosedCaptionIcon,
  Copy02Icon,
  Edit03Icon,
  MusicThreeIcon,
  SplitIcon,
} from "@hugeicons/core-free-icons";
import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
import type { IconSvgElement } from "@hugeicons/react";
import { TextToSpeechIcon } from "../../lib/hugeicons-derived.ts";
import { AUDIO_CPP_MUSIC_AUDIO_TYPE } from "./audio-cpp-catalog.ts";

export type AudioWorkflowId =
  | "speak"
  | "clone"
  | "edit"
  | "convert"
  | "music"
  | "separate"
  | "transcribe";

export type AudioWorkflowSlot = "speak" | "transcribe";

const WORKFLOW_DEFINITIONS: ReadonlyArray<{
  id: AudioWorkflowId;
  icon: IconSvgElement;
  slot: AudioWorkflowSlot;
  createTrain: boolean;
}> = [
  {
    id: "speak",
    icon: TextToSpeechIcon,
    slot: "speak",
    createTrain: true,
  },
  {
    id: "clone",
    icon: Copy02Icon,
    slot: "speak",
    createTrain: true,
  },
  {
    id: "edit",
    icon: Edit03Icon,
    slot: "speak",
    createTrain: false,
  },
  {
    id: "convert",
    icon: ArrowReloadHorizontalIcon,
    slot: "speak",
    createTrain: false,
  },
  {
    id: "music",
    icon: MusicThreeIcon,
    slot: "speak",
    createTrain: false,
  },
  {
    id: "separate",
    icon: SplitIcon,
    slot: "speak",
    createTrain: false,
  },
  {
    id: "transcribe",
    icon: ClosedCaptionIcon,
    slot: "transcribe",
    createTrain: true,
  },
];

export function audioWorkflowText(id: AudioWorkflowId, t: Translator) {
  return {
    label: t(`audioPage.workflowLabel.${id}`),
    heading: t(`audioPage.workflowHeading.${id}`),
    hint: t(`audioPage.workflowHint.${id}`),
  };
}

export const AUDIO_WORKFLOWS = WORKFLOW_DEFINITIONS.map((workflow) => ({
  ...workflow,
  ...audioWorkflowText(workflow.id, translateEnglish),
}));

/** Mirrors MUSIC_AUDIO_TYPES in studio/backend/core/inference/audio_workflows.py. */
export const MUSIC_AUDIO_TYPES: ReadonlySet<string> = new Set([
  "minimax_music3",
  AUDIO_CPP_MUSIC_AUDIO_TYPE,
]);

export function isAudioWorkflowId(value: unknown): value is AudioWorkflowId {
  return AUDIO_WORKFLOWS.some((tab) => tab.id === value);
}

export function audioWorkflowTab(id: AudioWorkflowId, t?: Translator) {
  const workflow = AUDIO_WORKFLOWS.find((tab) => tab.id === id) ?? AUDIO_WORKFLOWS[0];
  return t ? { ...workflow, ...audioWorkflowText(workflow.id, t) } : workflow;
}

export function slotForWorkflow(id: AudioWorkflowId): AudioWorkflowSlot {
  return audioWorkflowTab(id).slot;
}

export function audioWorkflowForTask(
  task: string | null | undefined,
): AudioWorkflowId | null {
  switch (task) {
    case "text-to-speech":
      return "speak";
    case "automatic-speech-recognition":
      return "transcribe";
    case "text-to-audio":
      return "music";
    default:
      return null;
  }
}

export function audioWorkflowForAudioType(
  audioType: string | null | undefined,
): "speak" | "music" {
  return audioType && MUSIC_AUDIO_TYPES.has(audioType) ? "music" : "speak";
}

export function clipWorkflow(clip: {
  workflow?: string | null;
  audio_type?: string | null;
}): "speak" | "clone" | "edit" | "convert" | "music" | "separate" {
  if (
    clip.workflow === "speak" ||
    clip.workflow === "clone" ||
    clip.workflow === "edit" ||
    clip.workflow === "convert" ||
    clip.workflow === "music" ||
    clip.workflow === "separate"
  ) {
    return clip.workflow;
  }
  return audioWorkflowForAudioType(clip.audio_type);
}

export function workflowForLoadedModel({
  current,
  audioWorkflows,
  music,
}: {
  current: AudioWorkflowId;
  audioWorkflows: readonly string[] | null | undefined;
  music: boolean;
}): AudioWorkflowId {
  const runnable = (audioWorkflows ?? []).filter(
    (id): id is AudioWorkflowId =>
      isAudioWorkflowId(id) && slotForWorkflow(id) === "speak",
  );
  if (runnable.includes(current)) return current;
  if (runnable.length > 0) return runnable[0];
  return music ? "music" : "speak";
}

/** Older backends send no list: the audio type picks Music or Speak, and nothing clones. */
export function loadedModelRunsWorkflow({
  workflow,
  audioWorkflows,
  music,
}: {
  workflow: AudioWorkflowId;
  audioWorkflows: readonly string[] | null | undefined;
  music: boolean;
}): boolean {
  if (audioWorkflows && audioWorkflows.length > 0) {
    return audioWorkflows.includes(workflow);
  }
  return workflow === (music ? "music" : "speak");
}
