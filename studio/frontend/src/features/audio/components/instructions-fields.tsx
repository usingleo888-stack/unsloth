// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { NativeAudioInstructionsKind } from "../audio-page-policy";
import { Field } from "./field";

export function InstructionsField({
  instructionsKind,
  musicNeedsDescription,
  voiceRequired = false,
  cloning = false,
  disabled = false,
  audioInstructions,
  setAudioInstructions,
}: {
  instructionsKind: NativeAudioInstructionsKind;
  musicNeedsDescription: boolean;
  voiceRequired?: boolean;
  /** Clone's copy: the description shapes the cloned voice's delivery. */
  cloning?: boolean;
  disabled?: boolean;
  audioInstructions: string;
  setAudioInstructions: (value: string) => void;
}) {
  const t = useT();
  return (
    <Field
      label={
        instructionsKind === "music"
          ? t("audioPage.musicDescription")
          : instructionsKind === "scene"
            ? t("audioPage.sceneDescription")
            : instructionsKind === "voice"
              ? t("audioPage.voiceOrStyleDescription")
              : t("audioPage.styleInstructions")
      }
      hint={
        instructionsKind === "music"
          ? musicNeedsDescription
            ? t("audioPage.describeGenreTempoMoodVocalsAndArrangement")
            : t("audioPage.optionalGenreTempoMoodVocalsAndArrangement")
          : instructionsKind === "scene"
            ? t("audioPage.optionalHiggsTts2SceneGuidanceSuch")
            : instructionsKind === "voice"
              ? cloning
                ? t("audioPage.optionalHowTheClonedVoiceShouldDeliver")
                : voiceRequired
                  ? t("audioPage.requiredByThisModelDescribeTheVoice")
                  : t("audioPage.optionalUsedByQwen3TtsVoicedesignQwen3")
              : t("audioPage.optionalMossLocalGuidanceSuchAsSpeaking")
      }
      htmlFor="audio-instructions"
    >
      <Textarea
        id="audio-instructions"
        value={audioInstructions}
        disabled={disabled}
        onChange={(event) =>
          setAudioInstructions(event.target.value)
        }
        placeholder={
          instructionsKind === "music"
            ? t("audioPage.acousticPop96BpmWarmFemaleLeadPending")
            : instructionsKind === "scene"
              ? t("audioPage.closeMicStudioRecordingInAQuietPending")
              : instructionsKind === "voice"
                ? cloning
                  ? t("audioPage.calmAndWarmSpeakingALittleSlowlyPending")
                  : t("audioPage.aWarmLowFemaleVoiceSpeakingSlowlyPending")
                : t("audioPage.warmMeasuredDeliveryWithACalmConversationalPending")
        }
        className="min-h-24"
      />
    </Field>
  );
}

export function MossLanguageField({
  audioLanguage,
  setAudioLanguage,
}: {
  audioLanguage: string;
  setAudioLanguage: (value: string) => void;
}) {
  const t = useT();
  return (
    <Field
      label={t("audioPage.language")}
      htmlFor="audio-language"
      hint={t("audioPage.optionalButMossLocalV15Recommends")}
    >
      <Input
        id="audio-language"
        value={audioLanguage}
        onChange={(event) => setAudioLanguage(event.target.value)}
        placeholder={t("audioPage.english")}
      />
    </Field>
  );
}
