// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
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
import type { ModelOption } from "@/features/model-picker/components/model-selector/types";
import { PillTabs } from "@/features/model-picker/components/model-selector/pill-tabs";
import { ClosedCaptionIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentProps, useEffect, useState } from "react";
import { type AudioGalleryClip, fetchAudioBlob } from "../api";
import { audioModelLabel } from "../audio-workspace-utils";
import { sourceFileUrl } from "../audio-run-request";
import { ABCompare } from "../components/convert-ab-compare";
import { Field, FieldLabel, FieldTag } from "../components/field";
import {
  AudioHistoryProvider,
  AudioSourceInput,
} from "../components/audio-source-input";
import {
  CONVERT_SOURCE_TEXT_FIELD_ID,
  type ConvertGeneration,
} from "../hooks/use-convert-generation";
import { useAudioConvertStore } from "../stores/audio-convert-store";
import { AudioToolPanels } from "../tools/tool-panel-host";
import { RecommendedModelPicks } from "../components/recommended-model-picks";
import { TtsFooter, TtsOutput, TtsRailFields } from "./tts-workspace";

type RailProps = Omit<
  ComponentProps<typeof TtsRailFields>,
  | "musicGeneration"
  | "prompt"
  | "setPrompt"
  | "toolPanels"
  | "inputs"
  | "claimedOptions"
  | "audioOptionSpecs"
>;

function ConvertInputs({
  convert,
  historyClips,
  disabled,
}: {
  convert: ConvertGeneration;
  historyClips: readonly AudioGalleryClip[];
  disabled: boolean;
}) {
  const t = useT();
  const store = useAudioConvertStore.getState();
  const { caps, source, pitchSupport } = convert;
  const maxMinutes = Math.round((caps?.source_max_seconds ?? 300) / 60);
  return (
    <AudioHistoryProvider value={historyClips}>
      <div data-tour="audio-convert-source">
        <AudioSourceInput
          id="convert-source"
          label={t("audioPage.recording")}
          hint={t("audioPage.convertsFirstMinutes", { minutes: maxMinutes })}
          value={source}
          onChange={store.setSource}
          disabled={disabled}
          allowSavedVoice={false}
          handleRef={convert.sourceHandle}
          onStatusChange={convert.setSourceStatus}
          usesFirstSeconds={caps?.source_max_seconds ?? 300}
          maxRecordSeconds={caps?.source_max_seconds ?? 300}
          expiredMessage={t("audioPage.recordingExpired")}
          recordHint={t("audioPage.convertRecordHint")}
        />
      </div>

      <div data-tour="audio-convert-target">
        {caps?.target === "builtin" ? (
          <Field
            label={t("audioPage.targetVoice")}
            htmlFor="convert-builtin-voice"
            hint={t("audioPage.thisModelConvertsToItsBuiltIn")}
          >
            <Select
              value={convert.builtinVoice}
              onValueChange={store.setBuiltinVoice}
              disabled={disabled}
            >
              <SelectTrigger
                id="convert-builtin-voice"
                size="sm"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {caps.builtin_voices.map((voice) => (
                  <SelectItem key={voice.id} value={voice.id}>
                    {voice.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <AudioSourceInput
            id="convert-target"
            label={t("audioPage.targetVoice")}
            hint={t("audioPage.aFewSecondsOfTheVoiceThe")}
            value={convert.target}
            onChange={store.setTarget}
            disabled={disabled}
            handleRef={convert.targetHandle}
            onStatusChange={convert.setTargetStatus}
            usesFirstSeconds={30}
            expiredMessage={t("audioPage.voiceClipExpired")}
          />
        )}
      </div>

      {caps && caps.modes.length > 1 ? (
        <div className="grid gap-2">
          <span className="text-ui-13 font-medium text-foreground">
            {t("audioPage.recordingType")}
          </span>
          <PillTabs
            ariaLabel={t("audioPage.speechOrSinging")}
            value={convert.mode}
            onValueChange={(mode) =>
              store.setMode(mode === "singing" ? "singing" : "speech")
            }
            disabled={disabled}
            fit={true}
            compact={true}
            className="[&>button]:px-3"
            tabs={[
              { value: "speech", label: t("audioPage.speech") },
              { value: "singing", label: t("audioPage.singing") },
            ]}
          />
        </div>
      ) : null}

      {pitchSupport.show ? (
        <div className="grid gap-2">
          {pitchSupport.auto ? (
            <FieldLabel
              htmlFor="convert-pitch-auto"
              className="flex items-center justify-between gap-3 text-ui-13 font-medium text-foreground"
            >
              {t("audioPage.matchTheTargetSPitch")}
              <Switch
                id="convert-pitch-auto"
                checked={convert.pitchAuto}
                disabled={disabled}
                onCheckedChange={store.setPitchAuto}
              />
            </FieldLabel>
          ) : null}
          {pitchSupport.auto &&
          convert.pitchAuto &&
          !pitchSupport.shiftWithAuto ? (
            <p className="text-ui-12 leading-normal text-muted-foreground">
              {t("audioPage.turnOffToSetThePitchShift")}
            </p>
          ) : (
            <ParamSlider
              label={
                pitchSupport.auto && convert.pitchAuto ? t("audioPage.extraShift") : t("audioPage.pitch")
              }
              value={convert.pitch}
              min={-24}
              max={24}
              step={1}
              disabled={disabled}
              format={(v) => t("audioPage.pitchShiftSemitones", { sign: v > 0 ? "+" : "", value: v })}
              info={
                pitchSupport.auto && convert.pitchAuto
                  ? t("audioPage.semitonesAddedAfterMatchingTheTargetS")
                  : t("audioPage.semitones12IsAnOctaveUpTry")
              }
              onChange={(next) => store.setPitch(Math.round(next))}
            />
          )}
        </div>
      ) : null}
    </AudioHistoryProvider>
  );
}

function SourceTextField({
  convert,
  disabled,
}: {
  convert: ConvertGeneration;
  disabled: boolean;
}) {
  const t = useT();
  const store = useAudioConvertStore.getState();
  const { transcriber, source } = convert;
  const sourceUsable =
    source !== null &&
    !convert.sourceExpired &&
    convert.sourceStatus.phase !== "uploading";
  if (convert.style !== "target") return null;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel
          htmlFor={CONVERT_SOURCE_TEXT_FIELD_ID}
          className="text-ui-13 font-medium text-foreground"
        >
          {t("audioPage.whatSSaidInTheRecording")}
          <FieldTag>
            {t("audioPage.required")}
          </FieldTag>
        </FieldLabel>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto gap-1 px-0 py-0 text-ui-12 text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
          disabled={!sourceUsable || transcriber.transcribing || disabled}
          onClick={() => void transcriber.transcribe(source)}
        >
          <HugeiconsIcon icon={ClosedCaptionIcon} className="size-[1em]" />
          {transcriber.transcribing ? t("audioPage.transcribingPending") : t("audioPage.transcribe")}
        </Button>
      </div>
      <Textarea
        id={CONVERT_SOURCE_TEXT_FIELD_ID}
        value={convert.sourceText}
        disabled={transcriber.transcribing}
        aria-busy={transcriber.transcribing}
        onChange={(event) => store.setSourceText(event.target.value)}
        placeholder={t("audioPage.typeTheWordsInTheRecordingOr")}
        className="min-h-16"
      />
      {transcriber.error ? (
        <p role="alert" className="text-ui-11p5 leading-snug text-destructive">
          {transcriber.error}{" "}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-ui-11p5 font-medium text-foreground"
            onClick={() => void transcriber.transcribe(source)}
          >
            {t("audioPage.tryAgain")}
          </Button>
        </p>
      ) : (
        <p className="text-ui-12 leading-normal text-muted-foreground">
          {t("audioPage.takingTheTargetSStyleRebuildsThe")}
        </p>
      )}
    </div>
  );
}

export function ConvertRail({
  convert,
  historyClips,
  ...props
}: RailProps & {
  convert: ConvertGeneration;
  historyClips: readonly AudioGalleryClip[];
}) {
  const disabled = props.busy === "generating";
  const ctx = { ...convert.toolContext, convertMode: convert.mode };
  return (
    <TtsRailFields
      {...props}
      musicGeneration={false}
      prompt=""
      setPrompt={() => {}}
      audioOptionSpecs={convert.advancedOptionSpecs}
      claimedOptions={convert.claimedOptions}
      inputs={
        <ConvertInputs
          convert={convert}
          historyClips={historyClips}
          disabled={disabled}
        />
      }
      toolPanels={
        <>
          <AudioToolPanels
            workflow="convert"
            ctx={ctx}
            values={convert.toolValues}
            onChange={convert.handleToolValueChange}
            specs={convert.advancedOptionSpecs}
            disabled={disabled}
            core={{
              text: "",
              referenceText: convert.sourceText,
              hasReference: convert.source !== null,
            }}
          />
          <SourceTextField convert={convert} disabled={disabled} />
        </>
      }
    />
  );
}

export function ConvertFooter({
  convert,
  ...props
}: Omit<
  ComponentProps<typeof TtsFooter>,
  | "prompt"
  | "lyricsOptional"
  | "musicNeedsDescription"
  | "audioInstructions"
  | "handleGenerate"
> & { convert: ConvertGeneration }) {
  const notice =
    props.busy === null && props.blocker === null && !props.error
      ? (convert.switchNotice?.before ?? null)
      : null;
  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      <TtsFooter
        {...props}
        prompt="convert"
        lyricsOptional={false}
        musicNeedsDescription={false}
        audioInstructions=""
        handleGenerate={convert.handleGenerate}
      />
      {notice ? (
        <p className="text-center text-ui-12 leading-normal text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

function useSourceSide(clip: AudioGalleryClip | null): {
  src?: string;
  fileUrl?: string;
  unavailable?: string;
} {
  const t = useT();
  const savedUrl = clip?.source_saved
    ? `/api/inference/audio/gallery/${encodeURIComponent(clip.id)}/source/file`
    : null;
  const sourceId = clip?.source_clip_id ?? clip?.source_input_id ?? null;
  const kind = clip?.source_clip_id ? "clip" : "input";
  const [side, setSide] = useState<{
    src?: string;
    fileUrl?: string;
    unavailable?: string;
  }>({});
  useEffect(() => {
    if (!savedUrl && !sourceId) {
      setSide({ unavailable: t("audioPage.theSourceIsNotSavedWithThis") });
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    setSide({});
    // The saved copy is the prepared (mono, resampled, capped) input: prefer the live recording.
    const original = sourceId
      ? sourceFileUrl({ kind, id: sourceId, name: "", durationS: null })
      : null;
    let fileUrl = original ?? (savedUrl as string);
    const fetchSide = (): Promise<Blob> =>
      original
        ? fetchAudioBlob(original).catch((error) => {
            if (savedUrl) {
              fileUrl = savedUrl;
              return fetchAudioBlob(savedUrl);
            }
            throw error;
          })
        : fetchAudioBlob(savedUrl as string);
    fetchSide()
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setSide({ src: url, fileUrl });
      })
      .catch(() => {
        if (!cancelled)
          setSide({
            unavailable: t("audioPage.theSourceRecordingIsNoLongerAvailable"),
          });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [t, savedUrl, sourceId, kind]);
  return side;
}

export function ConvertOutput({
  modelReady,
  recommendedModels = [],
  onPickModel,
  ...props
}: Omit<
  ComponentProps<typeof TtsOutput>,
  "emptyText" | "clipBadge" | "emptyActions" | "renderPlayer"
> & {
  modelReady: boolean;
  recommendedModels?: readonly ModelOption[];
  onPickModel?: (id: string) => void;
}) {
  const t = useT();
  const compareSide = useAudioConvertStore((state) => state.compareSide);
  const setCompareSide = useAudioConvertStore((state) => state.setCompareSide);
  const sourceSide = useSourceSide(props.selectedClip);
  return (
    <TtsOutput
      {...props}
      clipBadge={(clip, place) =>
        place === "history" ? audioModelLabel(clip.model) : null
      }
      showCopyText={false}
      renderPlayer={(clip, src, focusRef) => (
        <ABCompare
          key={clip.id}
          ariaLabel={t("audioPage.compareTheSourceAndTheConvertedVoice")}
          a={{ label: t("audioPage.source"), ...sourceSide }}
          b={{
            label: t("audioPage.converted"),
            src,
            fileUrl: `/api/inference/audio/gallery/${encodeURIComponent(clip.id)}/file`,
          }}
          side={compareSide === "source" ? "a" : "b"}
          onSideChange={(side) =>
            setCompareSide(side === "a" ? "source" : "converted")
          }
          playerRef={focusRef}
        />
      )}
      emptyActions={
        modelReady ? null : (
          <RecommendedModelPicks models={recommendedModels} onPick={onPickModel} />
        )
      }
      emptyTitle={t("audioPage.convertedRecordingsWillAppearHere")}
      emptyText={
        modelReady
          ? t("audioPage.addARecordingAndTheTargetVoice")
          : t("audioPage.convertEmptyHelp")
      }
    />
  );
}
