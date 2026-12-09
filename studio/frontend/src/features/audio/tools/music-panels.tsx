// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translate, useT, type TranslationKey } from "@/i18n";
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
import { Field, FieldLabel } from "../components/field";
import { PanelSection } from "./clone-panels";
import {
  ACE_STEP_BPM,
  ACE_STEP_KEYS,
  ACE_STEP_TIME_SIGNATURES,
  type AceStepMusicalValue,
  STABLE_AUDIO_SAMPLERS,
  type StableAudioSamplerValue,
  YUE_COT_OPTIONS,
  type YueCompositionValue,
  type YueCot,
  aceStepMusicalLogic,
  stableAudioSamplerLogic,
  stepsRange,
  yueCompositionLogic,
} from "./music-panel-logic";
import type { AudioToolPanel } from "./types";

/** Radix forbids an empty item value. */
const AUTO = "auto";

const YUE_COT_TRANSLATION_KEYS: Record<
  YueCot,
  { label: TranslationKey; hint: TranslationKey }
> = {
  off: {
    label: "audioPage.yueOff",
    hint: "audioPage.yueOffHint",
  },
  melody: {
    label: "audioPage.yueMelody",
    hint: "audioPage.yueMelodyHint",
  },
  full: {
    label: "audioPage.yueFull",
    hint: "audioPage.yueFullHint",
  },
};

function aceStepKeyLabel(key: string, t: ReturnType<typeof useT>): string {
  const match = /^(.*) (major|minor)$/.exec(key);
  if (!match) return key;
  const [, note, mode] = match;
  return t(
    mode === "major" ? "audioPage.musicKeyMajor" : "audioPage.musicKeyMinor",
    { note },
  );
}

function AutoSelect({
  id,
  value,
  onChange,
  options,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly { value: string; label: string }[];
  disabled: boolean;
}) {
  const t = useT();
  return (
    <Select
      value={value || AUTO}
      onValueChange={(next) => onChange(next === AUTO ? "" : next)}
      disabled={disabled}
    >
      <SelectTrigger id={id} size="sm" className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={AUTO}>{t("audioPage.auto")}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const aceStepMusicalPanel: AudioToolPanel<AceStepMusicalValue> = {
  ...aceStepMusicalLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <PanelSection
      title={t("audioPage.musicalControls")}
      hint={t("audioPage.optionalAnythingLeftOnAutoIsChosen")}
    >
      <div className="grid gap-2">
        <FieldLabel
          htmlFor="music-bpm-auto"
          className="flex items-center justify-between gap-3 text-ui-13 font-medium text-foreground"
        >
          {t("audioPage.setTheTempo")}
          <Switch
            id="music-bpm-auto"
            checked={value.bpm !== null}
            disabled={disabled}
            onCheckedChange={(on) =>
              onChange({ ...value, bpm: on ? ACE_STEP_BPM.default : null })
            }
          />
        </FieldLabel>
        {value.bpm !== null ? (
          <ParamSlider
            label={t("audioPage.bpm")}
            value={value.bpm}
            min={ACE_STEP_BPM.min}
            max={ACE_STEP_BPM.max}
            step={1}
            valueSize={4}
            disabled={disabled}
            onChange={(bpm) => onChange({ ...value, bpm })}
          />
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("audioPage.key")} htmlFor="music-key">
          <AutoSelect
            id="music-key"
            value={value.keyscale}
            onChange={(keyscale) => onChange({ ...value, keyscale })}
            options={ACE_STEP_KEYS.map((key) => ({
              value: key,
              label: aceStepKeyLabel(key, t),
            }))}
            disabled={disabled}
          />
        </Field>
        <Field label={t("audioPage.timeSignature")} htmlFor="music-time-signature">
          <AutoSelect
            id="music-time-signature"
            value={value.timesignature}
            onChange={(timesignature) => onChange({ ...value, timesignature })}
            options={ACE_STEP_TIME_SIGNATURES}
            disabled={disabled}
          />
        </Field>
      </div>
      <Field
        label={t("audioPage.keepOut")}
        htmlFor="music-avoid"
        hint={t("audioPage.soundsOrStylesToAvoidSuchAs")}
      >
        <Textarea
          id="music-avoid"
          value={value.avoid}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...value, avoid: event.target.value })
          }
          className="min-h-12"
        />
      </Field>
      <Field label={t("audioPage.sampler")} htmlFor="music-ace-sampler">
        <AutoSelect
          id="music-ace-sampler"
          value={value.sampler}
          onChange={(sampler) => onChange({ ...value, sampler })}
          options={[
            { value: "euler", label: t("audioPage.eulerFaster") },
            { value: "heun", label: t("audioPage.heunSmootherSlower") },
          ]}
          disabled={disabled}
        />
      </Field>
    </PanelSection>
    );
  },
};

export const yueCompositionPanel: AudioToolPanel<YueCompositionValue> = {
  ...yueCompositionLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <PanelSection
      title={t("audioPage.planning")}
      hint={t(YUE_COT_TRANSLATION_KEYS[value.cot].hint)}
    >
      <PillTabs
        ariaLabel={t("audioPage.planning")}
        value={value.cot}
        onValueChange={(cot) => onChange({ cot: cot as YueCot })}
        disabled={disabled}
        fit={true}
        compact={true}
        className="[&>button]:px-3"
        tabs={YUE_COT_OPTIONS.map((cot) => ({
          value: cot,
          label: t(YUE_COT_TRANSLATION_KEYS[cot].label),
        }))}
      />
    </PanelSection>
    );
  },
};

export const stableAudioSamplerPanel: AudioToolPanel<StableAudioSamplerValue> =
  {
    ...stableAudioSamplerLogic,
    Component: ({ value, onChange, disabled, specs }) => {
      const steps = stepsRange(specs);
      return (
        <PanelSection
          title={translate("audioPage.sampler")}
          hint={translate("audioPage.optionalMoreStepsCanSoundCleanerAnd")}
        >
          <Field label={translate("audioPage.method")} htmlFor="music-sa-sampler">
            <AutoSelect
              id="music-sa-sampler"
              value={value.sampler}
              onChange={(sampler) => onChange({ ...value, sampler })}
              options={STABLE_AUDIO_SAMPLERS}
              disabled={disabled}
            />
          </Field>
          <ParamSlider
            label={translate("audioPage.steps")}
            value={value.steps ?? steps.default}
            min={steps.min}
            max={steps.max}
            step={1}
            valueSize={4}
            disabled={disabled}
            onChange={(next) => onChange({ ...value, steps: next })}
          />
        </PanelSection>
      );
    },
  };

export const MUSIC_TOOL_PANELS = [
  aceStepMusicalPanel,
  yueCompositionPanel,
  stableAudioSamplerPanel,
] as const;
