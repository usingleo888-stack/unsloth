// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { Translator } from "@/i18n/message-format";
import type { TourStep } from "@/features/tour";
import type { AudioWorkflowId } from "../workflows";

export function buildAudioTourSteps({
  workflow,
}: {
  workflow: AudioWorkflowId;
}, t: Translator): TourStep[] {
  const modeStep: TourStep = {
    id: "mode",
    target: "audio-mode",
    title: t("audioPage.tourPickPage"),
    body: t("audioPage.tourPickPageHelp"),
  };

  const mainSlot = t("audioPage.tourMainSlot");

  const modelStepBody: Record<AudioWorkflowId, string> = {
    speak: t("audioPage.tourModelSpeak", { mainSlot: mainSlot }),
    clone: t("audioPage.tourModelClone", { mainSlot: mainSlot }),
    edit: t("audioPage.tourModelEdit", { mainSlot: mainSlot }),
    convert: t("audioPage.tourModelConvert", { mainSlot: mainSlot }),
    music: t("audioPage.tourModelMusic", { mainSlot: mainSlot }),
    separate: t("audioPage.tourModelSeparate", { mainSlot: mainSlot }),
    transcribe:
      t("audioPage.tourModelTranscribe"),
  };

  function modelStep(workflow: AudioWorkflowId): TourStep {
    return {
      id: "model",
      target: "audio-model",
      title: t("audioPage.tourPickModel"),
      body: modelStepBody[workflow],
    };
  }

  const outputStep: TourStep = {
    id: "output",
    target: "audio-output",
    title: t("audioPage.tourOutput"),
    body: t("audioPage.tourOutputHelp"),
  };

  if (workflow === "transcribe") {
    return [
      modeStep,
      modelStep(workflow),
      {
        id: "record",
        target: "audio-record",
        title: t("audioPage.tourRecordOrUpload"),
        body: t("audioPage.tourRecordOrUploadHelp"),
      },
      outputStep,
    ];
  }

  if (workflow === "separate") {
    return [
      modeStep,
      modelStep(workflow),
      {
        id: "source",
        target: "audio-separate-source",
        title: t("audioPage.tourTrack"),
        body: t("audioPage.tourTrackHelp"),
      },
      {
        id: "output",
        target: "audio-output",
        title: t("audioPage.tourStems"),
        body: t("audioPage.tourStemsHelp"),
      },
    ];
  }

  if (workflow === "clone") {
    return [
      modeStep,
      modelStep(workflow),
      {
        id: "reference",
        target: "audio-clone-reference",
        title: t("audioPage.tourReference"),
        body: t("audioPage.tourReferenceHelp"),
      },
      {
        id: "transcript",
        target: "audio-clone-transcript",
        title: t("audioPage.whatSSaidInTheClip"),
        body: t("audioPage.tourReferenceTranscriptHelp"),
      },
      {
        id: "text",
        target: "audio-clone-text",
        title: t("audioPage.textToSpeak"),
        body: t("audioPage.tourCloneTextHelp"),
      },
      outputStep,
    ];
  }

  if (workflow === "convert") {
    return [
      modeStep,
      modelStep(workflow),
      {
        id: "source",
        target: "audio-convert-source",
        title: t("audioPage.recording"),
        body: t("audioPage.tourConvertSourceHelp"),
      },
      {
        id: "target",
        target: "audio-convert-target",
        title: t("audioPage.targetVoice"),
        body: t("audioPage.tourConvertTargetHelp"),
      },
      {
        ...outputStep,
        body: t("audioPage.tourConvertOutputHelp"),
      },
    ];
  }

  if (workflow === "edit") {
    return [
      modeStep,
      modelStep(workflow),
      {
        id: "recording",
        target: "audio-edit-recording",
        title: t("audioPage.recording"),
        body: t("audioPage.tourEditRecordingHelp"),
      },
      {
        id: "transcript",
        target: "audio-edit-transcript",
        title: t("audioPage.tourEditTranscript"),
        body: t("audioPage.tourEditTranscriptHelp"),
      },
      {
        id: "changes",
        target: "audio-edit-changes",
        title: t("audioPage.tourEditChanges"),
        body: t("audioPage.tourEditChangesHelp"),
      },
      outputStep,
    ];
  }

  return [
    modeStep,
    modelStep(workflow),
    {
      id: "settings",
      target: "audio-settings",
      title: t("audioPage.tourSettings"),
      body:
        workflow === "music" ? t("audioPage.tourMusicSettingsHelp") : t("audioPage.tourSpeakSettingsHelp"),
    },
    outputStep,
  ];
}
