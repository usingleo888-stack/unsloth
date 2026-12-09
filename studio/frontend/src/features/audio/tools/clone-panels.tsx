// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ParamSlider } from "@/features/chat";
import { PillTabs } from "@/features/model-picker/components/model-selector/pill-tabs";
import type { ReactNode } from "react";
import { INDEX_TTS2_EMOTIONS } from "../clone-policy";
import { AudioSourceInput } from "../components/audio-source-input";
import { Field, FieldLabel } from "../components/field";
import { InstructionsField } from "../components/instructions-fields";
import {
  type CloneDescriptionValue,
  type CosyVoiceMode,
  type CosyVoiceModeValue,
  type EmotionMode,
  type EmotionValue,
  type ExpressivenessValue,
  F5_DIALECTS,
  type SpeedDialectValue,
  type TimbreOnlyValue,
  chatterboxExpressivenessLogic,
  cloneDescriptionLogic,
  cosyVoiceModeLogic,
  emotionSourceProblem,
  f5SpeedDialectLogic,
  indexTts2EmotionLogic,
  qwen3TimbreLogic,
} from "./panel-logic";
import type { AudioToolPanel } from "./types";

export function PanelSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3" aria-label={title}>
      <div className="grid gap-0.5">
        <h3 className="text-ui-13 font-medium text-foreground">{title}</h3>
        {hint ? (
          <p className="text-ui-12 leading-normal text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

const cloneDescriptionPanel: AudioToolPanel<CloneDescriptionValue> = {
  ...cloneDescriptionLogic,
  Component: ({ value, onChange, disabled }) => (
    <InstructionsField
      instructionsKind="voice"
      musicNeedsDescription={false}
      cloning={true}
      disabled={disabled}
      audioInstructions={value.instructions}
      setAudioInstructions={(instructions) =>
        onChange({ ...value, instructions })
      }
    />
  ),
};

const qwen3TimbrePanel: AudioToolPanel<TimbreOnlyValue> = {
  ...qwen3TimbreLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <div className="grid gap-2">
      <FieldLabel
        htmlFor="clone-timbre-only"
        className="flex items-center justify-between gap-3 text-ui-13 font-medium text-foreground"
      >
        {t("audioPage.timbreOnly")}
        <Switch
          id="clone-timbre-only"
          checked={value.timbreOnly}
          disabled={disabled}
          onCheckedChange={(timbreOnly) => onChange({ timbreOnly })}
        />
      </FieldLabel>
      <p className="text-ui-12 leading-normal text-muted-foreground">
        {t("audioPage.copiesTheSoundOfTheVoiceWithout")}
      </p>
    </div>
    );
  },
};

const indexTts2EmotionPanel: AudioToolPanel<EmotionValue> = {
  ...indexTts2EmotionLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <PanelSection
      title={t("audioPage.emotion")}
      hint={t("audioPage.optionalLeaveItEmptyForTheReference")}
    >
      <PillTabs
        ariaLabel={t("audioPage.emotionSource")}
        value={value.mode}
        onValueChange={(mode) =>
          onChange({ ...value, mode: mode as EmotionMode })
        }
        disabled={disabled}
        fit={true}
        compact={true}
        className="[&>button]:px-3"
        tabs={[
          { value: "text", label: t("audioPage.fromText") },
          { value: "audio", label: t("audioPage.fromAudio") },
          { value: "mixer", label: t("audioPage.mixer") },
        ]}
      />
      {value.mode === "text" ? (
        <Field
          label={t("audioPage.describeTheEmotion")}
          htmlFor="clone-emotion-text"
          hint={t("audioPage.aFewWordsSuchAsExcitedAnd")}
        >
          <Textarea
            id="clone-emotion-text"
            value={value.text}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...value, text: event.target.value })
            }
            className="min-h-16"
          />
        </Field>
      ) : value.mode === "audio" ? (
        <AudioSourceInput
          id="clone-emotion-audio"
          label={t("audioPage.emotionClip")}
          hint={t("audioPage.itsMoodIsCopiedNotItsVoice")}
          value={value.source}
          onChange={(source) => onChange({ ...value, source })}
          onStatusChange={(status) => {
            const sourceProblem = emotionSourceProblem(status, t);
            if (sourceProblem !== (value.sourceProblem ?? null)) {
              onChange({ ...value, sourceProblem });
            }
          }}
          disabled={disabled}
          allowSavedVoice={false}
        />
      ) : (
        <div className="grid gap-2">
          {INDEX_TTS2_EMOTIONS.map((emotion, index) => (
            <ParamSlider
              key={emotion.key}
              label={t(`audioPage.emotionLabel.${emotion.key}`)}
              value={value.vector[index] ?? 0}
              min={0}
              max={1}
              step={0.05}
              disabled={disabled}
              inline={true}
              onChange={(next) => {
                const vector = INDEX_TTS2_EMOTIONS.map((_, i) =>
                  i === index ? next : (value.vector[i] ?? 0),
                );
                onChange({ ...value, vector });
              }}
            />
          ))}
        </div>
      )}
      <ParamSlider
        label={t("audioPage.strength")}
        value={value.alpha}
        min={0}
        max={1}
        step={0.05}
        disabled={disabled}
        info={t("audioPage.howStronglyTheEmotionColoursTheVoice")}
        onChange={(alpha) => onChange({ ...value, alpha })}
      />
    </PanelSection>
    );
  },
};

const chatterboxExpressivenessPanel: AudioToolPanel<ExpressivenessValue> = {
  ...chatterboxExpressivenessLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <PanelSection
      title={t("audioPage.expressiveness")}
      hint={t("audioPage.theFirstRunWithANewVoice")}
    >
      <ParamSlider
        label={t("audioPage.intensity")}
        value={value.exaggeration}
        min={0}
        max={2}
        step={0.05}
        disabled={disabled}
        info={t("audioPage.higherIsMoreDramatic05Is")}
        onChange={(exaggeration) => onChange({ ...value, exaggeration })}
      />
      <ParamSlider
        label={t("audioPage.guidance")}
        value={value.guidance}
        min={0}
        max={5}
        step={0.05}
        disabled={disabled}
        info={t("audioPage.howCloselyTheDeliveryFollowsTheReference")}
        onChange={(guidance) => onChange({ ...value, guidance })}
      />
    </PanelSection>
    );
  },
};

const cosyVoiceModePanel: AudioToolPanel<CosyVoiceModeValue> = {
  ...cosyVoiceModeLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <PanelSection
      title={t("audioPage.mode")}
      hint={
        value.mode === "zero_shot"
          ? t("audioPage.sameLanguageSpeaksInTheClipS")
          : value.mode === "cross_lingual"
            ? t("audioPage.crossLingualSpeaksAnotherLanguageInThe")
            : t("audioPage.instructTheSameVoiceDeliveredTheWay")
      }
    >
      <PillTabs
        ariaLabel={t("audioPage.mode")}
        value={value.mode}
        onValueChange={(mode) =>
          onChange({ ...value, mode: mode as CosyVoiceMode })
        }
        disabled={disabled}
        fit={true}
        compact={true}
        className="[&>button]:px-3"
        tabs={[
          { value: "zero_shot", label: t("audioPage.sameLanguage") },
          { value: "cross_lingual", label: t("audioPage.crossLingual") },
          { value: "instruct", label: t("audioPage.instruct") },
        ]}
      />
      {value.mode === "instruct" ? (
        <Field label={t("audioPage.instruction")} htmlFor="clone-instruction">
          <Textarea
            id="clone-instruction"
            value={value.instruction}
            disabled={disabled}
            placeholder={t("audioPage.speakSlowlyInACalmAndWarm")}
            onChange={(event) =>
              onChange({ ...value, instruction: event.target.value })
            }
            className="min-h-16"
          />
        </Field>
      ) : null}
    </PanelSection>
    );
  },
};

const f5SpeedDialectPanel: AudioToolPanel<SpeedDialectValue> = {
  ...f5SpeedDialectLogic,
  Component: ({ value, onChange, disabled, specs }) => {
    const t = useT();
    return (
    <PanelSection title={t("audioPage.speedAndDialect")}>
      <ParamSlider
        label={t("audioPage.speed")}
        value={value.speed}
        min={0.5}
        max={2}
        step={0.05}
        disabled={disabled}
        format={(v) => `${v.toFixed(2)}×`}
        onChange={(speed) => onChange({ ...value, speed })}
      />
      {specs.some((spec) => spec.name === "dialect") ? (
        <div className="grid gap-2">
          <FieldLabel
            htmlFor="clone-dialect"
            className="text-ui-13 font-medium text-foreground"
          >
            {t("audioPage.dialect")}
          </FieldLabel>
          <Select
            value={value.dialect}
            onValueChange={(dialect) => onChange({ ...value, dialect })}
            disabled={disabled}
          >
            <SelectTrigger id="clone-dialect" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {F5_DIALECTS.map((dialect) => (
                <SelectItem key={dialect.value} value={dialect.value}>
                  {t(dialect.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </PanelSection>
    );
  },
};

export const CLONE_TOOL_PANELS = [
  cloneDescriptionPanel,
  qwen3TimbrePanel,
  indexTts2EmotionPanel,
  chatterboxExpressivenessPanel,
  cosyVoiceModePanel,
  f5SpeedDialectPanel,
] as const;
