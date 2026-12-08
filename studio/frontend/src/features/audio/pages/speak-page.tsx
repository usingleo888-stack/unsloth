// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ParamSlider } from "@/features/chat";
import { Field } from "../components/field";
import type { SpeakConnection } from "../hooks/use-speak-connection";
import { RecommendedModelPicks } from "../components/recommended-model-picks";
import { TtsOutput, TtsRailFields } from "./tts-workspace";

export function SpeakRail(
  props: Omit<ComponentProps<typeof TtsRailFields>, "musicGeneration">,
) {
  return <TtsRailFields {...props} musicGeneration={false} />;
}

export function SpeakConnectionRail({
  connection,
  prompt,
  setPrompt,
  instructions,
  setInstructions,
  setVoice,
  setSpeed,
  disabled,
}: {
  connection: SpeakConnection;
  prompt: string;
  setPrompt: (value: string) => void;
  instructions: string;
  setInstructions: (value: string) => void;
  setVoice: (value: string) => void;
  setSpeed: (value: number) => void;
  disabled: boolean;
}) {
  const t = useT();
  return (
    <>
      <Field
        label={t("audioPage.text")}
        htmlFor="audio-prompt"
        hint={t("audioPage.connectionSpeechHint", { provider: connection.providerName })}
      >
        <Textarea
          data-type-to-activate="prompt"
          id="audio-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t("audioPage.typeTheSentenceToSpeakPending")}
          className="min-h-28"
        />
      </Field>
      <Field
        label={t("audioPage.voice")}
        htmlFor="audio-connection-voice"
        hint={t("audioPage.aVoiceTheConnectionOffersEmptyUses")}
      >
        <Input
          id="audio-connection-voice"
          value={connection.voice}
          onChange={(event) => setVoice(event.target.value)}
          placeholder="alloy"
        />
      </Field>
      <Field
        label={t("audioPage.styleInstructions")}
        htmlFor="audio-instructions"
        hint={t("audioPage.optionalSentToModelsThatTakeInstructions")}
      >
        <Textarea
          id="audio-instructions"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          placeholder={t("audioPage.warmMeasuredDeliveryWithACalmConversationalPending")}
          className="min-h-24"
        />
      </Field>
      <ParamSlider
        label={t("audioPage.speed")}
        value={connection.speed}
        min={0.25}
        max={connection.maxSpeed}
        step={0.05}
        onChange={setSpeed}
        disabled={disabled}
      />
    </>
  );
}

export function SpeakOutput(
  {
    modelReady,
    recommendedModels = [],
    onPickModel,
    ...props
  }: Omit<ComponentProps<typeof TtsOutput>, "emptyText" | "emptyActions"> & {
    modelReady: boolean;
    recommendedModels?: readonly { id: string; name: string }[];
    onPickModel?: (id: string) => void;
  },
) {
  const t = useT();
  return (
    <TtsOutput
      {...props}
      emptyActions={
        modelReady ? null : (
          <RecommendedModelPicks models={recommendedModels} onPick={onPickModel} />
        )
      }
      emptyTitle={t("audioPage.generatedSpeechWillAppearHere")}
      emptyText={
        modelReady
          ? t("audioPage.typeASentenceAndPressGenerate")
          : t("audioPage.loadASpeechModelTypeASentence")
      }
    />
  );
}
