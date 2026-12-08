// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { type ReactNode, useState } from "react";
import { AdvancedDisclosure } from "@/components/advanced-disclosure";
import {
  GalleryItemMenu,
  GalleryPinBadge,
} from "@/components/gallery-item-menu";
import { StripDropLine } from "@/components/gallery-strip-reorder";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ParamSlider } from "@/features/chat";
import { formatRelativeShort } from "@/features/hub/lib/format";
import { PillTabs } from "@/features/model-picker/components/model-selector/pill-tabs";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  DiceFaces03Icon,
  FloppyDiskIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { Copy01Icon } from "@/lib/copy-icon";
import { PauseIcon, StopIcon } from "@/lib/media-control-icons";
import { PlayIcon } from "lucide-react";
import { AiSpeechIcon } from "@/lib/hugeicons-derived";
import { HugeiconsIcon } from "@hugeicons/react";
import { addAudioClipToProject, type AudioGalleryClip } from "../api";
import { AudioOptionFields } from "../audio-options-fields";
import {
  type audioGenerationPresentation,
  MINIMAX_MUSIC_DEFAULT_SECONDS,
  MINIMAX_MUSIC_FRAMES_PER_SECOND,
  MOSS_TTS_DEFAULT_SECONDS,
  MOSS_TTS_FRAMES_PER_SECOND,
} from "../audio-page-policy";
import {
  speechTextExamples,
  TTS_MAX_TOKENS,
} from "../audio-workspace-constants";
import { audioModelLabel, formatClipDuration } from "../audio-workspace-utils";
import {
  ClipCard,
  type ClipSendHandlers,
  ClipSendToMenu,
  PendingClipCard,
} from "../components/clip-card";
import { Field } from "../components/field";
import {
  CLIPS_LIST,
  CLIP_ROW,
  CLIP_ROW_DURATION,
  CLIP_ROW_ICON,
  CLIP_ROW_MENU,
  CLIP_ROW_PIN,
  CLIP_ROW_SELECT,
  CLIP_ROW_TILE,
  ClipsCard,
  ClipsDeleteAll,
  ClipsCardEmpty,
} from "../components/clips-card";
import { PromptExamples } from "../components/prompt-examples";
import { MusicSendToMenuItems } from "../components/music-send-to";
import {
  VariationChips,
  VariationGroupRow,
} from "../components/variation-history";
import type { AudioHostState } from "../hooks/audio-host-state";
import type { AudioGallery } from "../hooks/use-audio-gallery";
import type { AudioModelSlot } from "../hooks/use-audio-model-slot";
import type { SpeechGeneration } from "../hooks/use-speech-generation";
import { useRowPreview } from "../hooks/use-row-preview";
import { historyRows, variationSiblings } from "../music/variation-groups";
import { type AudioWorkflowId, audioWorkflowTab, clipWorkflow } from "../workflows";

export interface GenerateAction {
  label: string;
  onClick: () => void;
}

export interface GenerateBlocker {
  reason: string;
  actions?: GenerateAction[];
}

export function GenerateActions({ actions }: { actions?: GenerateAction[] }) {
  const t = useT();
  if (!actions?.length) return null;
  return (
    <>
      {actions.map((action, index) => (
        <span key={action.label}>
          {index === 0 ? " " : t("audioPage.orJoiner")}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-ui-11p5 font-medium text-foreground"
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        </span>
      ))}
    </>
  );
}

export const AUDIO_ACTION_BUTTON =
  "relative z-10 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100";
export const AUDIO_GO_BUTTON =
  "h-11 px-8 text-ui-14 bg-control-accent text-control-accent-foreground hover:bg-control-accent/85";
export const AUDIO_STOP_BUTTON = "text-ui-13 hover:bg-muted dark:hover:bg-muted";
export const AUDIO_NOTE_SLOT = "min-h-[1lh] text-ui-12 leading-normal";

/** Under Generate: why it is off, then the fixes. One alternative sits inline; several share a menu. */
export function BlockerNote({
  id,
  blocker,
}: {
  id: string;
  blocker: GenerateBlocker;
}) {
  const t = useT();
  const [first, ...rest] = blocker.actions ?? [];
  if (!first) {
    return (
      <p id={id} className="text-center text-ui-11p5 leading-normal text-muted-foreground">
        {blocker.reason}
      </p>
    );
  }
  const link =
    "h-auto p-0 text-ui-11p5 font-normal text-muted-foreground underline underline-offset-2 decoration-foreground/25 hover:text-foreground";
  return (
    <div
      id={id}
      className="grid justify-items-center gap-0.5 text-center text-ui-11p5 leading-normal text-muted-foreground"
    >
      <span>{blocker.reason}</span>
      <span className="flex flex-wrap items-center justify-center gap-x-1.5">
        <Button type="button" variant="link" className={link} onClick={first.onClick}>
          {first.label}
        </Button>
        {rest.length === 1 ? (
          <>
            <span>{t("audioPage.or")}</span>
            <Button
              type="button"
              variant="link"
              className={link}
              onClick={rest[0].onClick}
            >
              {rest[0].label}
            </Button>
          </>
        ) : rest.length > 1 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild={true}>
              <Button
                type="button"
                variant="link"
                className={link}
              >
                {t("audioPage.orAnotherOption")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center">
              {rest.map((action) => (
                <DropdownMenuItem key={action.label} onSelect={action.onClick}>
                  {action.label.charAt(0).toUpperCase() + action.label.slice(1)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </span>
    </div>
  );
}

export function TtsRailFields({
  musicGeneration,
  prompt,
  setPrompt,
  toolPanels,
  audioDevice,
  busy,
  status,
  setAudioDeviceState,
  ttsLoaded,
  handleEject,
  samplingControls,
  audioOptionSpecs: allAudioOptionSpecs,
  advancedOpen,
  setAdvancedOpen,
  temperature,
  mossFrameLimit,
  handleTemperatureChange,
  musicSeconds,
  musicRange,
  setMinimaxMaxSeconds,
  cudaMusicGeneration,
  mossMaxSeconds,
  mossMaxSecondsLimit,
  setMossMaxSeconds,
  maxTokens,
  setMaxTokens,
  audioOptionValues,
  handleAudioOptionChange,
  handleAudioOptionsReset,
  inputs,
  claimedOptions,
}: Pick<
  SpeechGeneration,
  | "prompt"
  | "setPrompt"
  | "samplingControls"
  | "audioOptionSpecs"
  | "temperature"
  | "mossFrameLimit"
  | "handleTemperatureChange"
  | "musicSeconds"
  | "musicRange"
  | "setMinimaxMaxSeconds"
  | "cudaMusicGeneration"
  | "mossMaxSeconds"
  | "mossMaxSecondsLimit"
  | "setMossMaxSeconds"
  | "maxTokens"
  | "setMaxTokens"
  | "audioOptionValues"
  | "handleAudioOptionChange"
  | "handleAudioOptionsReset"
  | "ttsLoaded"
> &
  Pick<AudioHostState, "audioDevice" | "busy" | "status" | "setAdvancedOpen"> &
  Pick<AudioModelSlot, "handleEject"> & {
    musicGeneration: boolean;
    toolPanels: ReactNode;
    setAudioDeviceState: (next: string) => void;
    advancedOpen: boolean;
    inputs?: ReactNode;
    claimedOptions?: ReadonlySet<string>;
  }) {
  const t = useT();
  const audioOptionSpecs = claimedOptions?.size
    ? allAudioOptionSpecs.filter((spec) => !claimedOptions.has(spec.name))
    : allAudioOptionSpecs;
  return (
    <>
      {inputs ?? (
        <Field
          label={musicGeneration ? t("audioPage.lyrics") : t("audioPage.text")}
          htmlFor="audio-prompt"
          hint={
            musicGeneration
              ? t("audioPage.lyricsMayUseSectionsSuchAsVerse")
              : undefined
          }
        >
          <Textarea
            data-type-to-activate="prompt"
            id="audio-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={
              musicGeneration
                ? t("audioPage.verseMorningLightThroughThePines")
                : t("audioPage.typeTheSentenceToSpeakPending")
            }
            className="min-h-28"
          />
          {musicGeneration ? null : (
            <PromptExamples
              label={t("audioPage.exampleSentences")}
              examples={speechTextExamples(t)}
              empty={!prompt.trim()}
              onPick={setPrompt}
              disabled={busy === "generating"}
            />
          )}
        </Field>
      )}
      {toolPanels}
      {/* Always shown: where the model loads is an advanced choice on every audio page. */}
      <AdvancedDisclosure
        flush={true}
        classNames={{
          root: "gap-1 pb-0",
          body: "gap-5",
          description: "text-ui-12 leading-normal",
        }}
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        description={
          musicGeneration
            ? t("audioPage.generationLengthAndModelOptionsChangesApply")
            : samplingControls
              ? t("audioPage.generationSamplingChangesApplyToTheNext")
              : audioOptionSpecs.length > 0
                ? t("audioPage.modelOptionsChangesApplyToTheNext")
                : t("audioPage.whereTheModelLoadsChangesApplyTo")
        }
      >
        {/* Fields keep the rail's own spacing; the shared disclosure packs its children tighter. */}
        <div className="flex flex-col gap-6">
          {/* Field inlined: its label needs a form control, and PillTabs is a tablist. */}
          <div className="grid gap-2">
            <span className="text-ui-13 font-medium text-foreground">
              {t("audioPage.loadModelInto")}
            </span>
            <PillTabs
              ariaLabel={t("audioPage.loadModelInto")}
              value={audioDevice === "cpu" ? "cpu" : "auto"}
              disabled={busy !== null}
              onValueChange={(value) => {
                const next = value === "cpu" ? "cpu" : "auto";
                if (next === audioDevice) return;
                // MiniMax needs CUDA; the backend refusal cannot save an already-ejected model.
                if (next === "cpu" && status?.audio_type === "minimax_music3") {
                  toast.info(
                    t("audioPage.minimaxMusic3NeedsAGpuSo"),
                  );
                  return;
                }
                setAudioDeviceState(next);
                if (ttsLoaded) handleEject();
              }}
              fit={true}
              className="h-[calc(30px*var(--ui-space-scale,1))] self-start [&>button]:h-[calc(30px*var(--ui-space-scale,1))] [&>button]:px-6"
              tabs={[
                { value: "auto", label: t("audioPage.gpuWhenAvailable") },
                { value: "cpu", label: t("audioPage.cpuRam") },
              ]}
            />
            {/* Phrased as the next load: another client may have loaded the model on the other device. */}
            <p className="text-ui-12 leading-normal text-muted-foreground">
              {audioDevice === "cpu"
                ? t("audioPage.newLoadsGoIntoSystemRamInstead")
                : t("audioPage.newLoadsUseTheGpuWhenThere")}
            </p>
          </div>
          {!musicGeneration && samplingControls ? (
            <ParamSlider
              label={t("audioPage.temperature")}
              value={temperature}
              min={0}
              max={mossFrameLimit !== null ? 2 : 1.5}
              step={0.05}
              onChange={handleTemperatureChange}
            />
          ) : null}
          {musicGeneration ? (
            <ParamSlider
              label={t("audioPage.maxDurationSeconds")}
              value={musicSeconds}
              min={musicRange.min}
              max={musicRange.max}
              step={1 / MINIMAX_MUSIC_FRAMES_PER_SECOND}
              onChange={setMinimaxMaxSeconds}
              valueSize={8}
              info={
                cudaMusicGeneration
                  ? t("audioPage.minimaxDurationHint", { seconds: MINIMAX_MUSIC_DEFAULT_SECONDS, frames: MINIMAX_MUSIC_FRAMES_PER_SECOND, max: musicRange.max })
                  : t("audioPage.musicDurationHint", { seconds: MINIMAX_MUSIC_DEFAULT_SECONDS, min: musicRange.min, max: musicRange.max })
              }
            />
          ) : mossFrameLimit !== null ? (
            <ParamSlider
              label={t("audioPage.maxDurationSeconds")}
              value={mossMaxSeconds}
              min={1}
              max={mossMaxSecondsLimit}
              step={1 / MOSS_TTS_FRAMES_PER_SECOND}
              onChange={setMossMaxSeconds}
              valueSize={8}
              info={`Starts at ${MOSS_TTS_DEFAULT_SECONDS} seconds. This model reports ${mossFrameLimit?.toLocaleString()} frames (${mossMaxSecondsLimit.toLocaleString(undefined, { maximumFractionDigits: 2 })} seconds); the prompt uses part of that context.`}
            />
          ) : samplingControls ? (
            <ParamSlider
              label={t("audioPage.maxTokens")}
              value={maxTokens}
              min={256}
              max={TTS_MAX_TOKENS}
              step={256}
              onChange={setMaxTokens}
            />
          ) : null}
          {audioOptionSpecs.length > 0 ? (
            <>
              <AudioOptionFields
                specs={audioOptionSpecs}
                values={audioOptionValues}
                onChange={handleAudioOptionChange}
                disabled={busy === "generating"}
                family={status?.audio_family}
              />
              {Object.keys(audioOptionValues).length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={handleAudioOptionsReset}
                >
                  {t("audioPage.resetModelOptions")}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </AdvancedDisclosure>
    </>
  );
}

export function TtsFooter({
  busy,
  generationPresentation,
  handleStopGeneration,
  handleGenerate,
  ttsLoaded,
  prompt,
  lyricsOptional,
  musicNeedsDescription,
  audioInstructions,
  blocker,
  shortcutLabel,
  error,
  elapsedSeconds,
  secondaryAction,
  loadNote = null,
}: Pick<
  SpeechGeneration,
  | "handleGenerate"
  | "ttsLoaded"
  | "prompt"
  | "lyricsOptional"
  | "musicNeedsDescription"
  | "audioInstructions"
> &
  Pick<AudioHostState, "busy" | "handleStopGeneration"> & {
    generationPresentation: ReturnType<typeof audioGenerationPresentation>;
    blocker: GenerateBlocker | null;
    shortcutLabel: string;
    error: GenerateBlocker | null;
    elapsedSeconds: number | null;
    secondaryAction?: ReactNode;
    loadNote?: string | null;
  }) {
  const t = useT();
  return (
    <div className="flex w-full flex-col gap-2.5">
      {busy === "generating" && generationPresentation ? (
        <>
          <output
            aria-live="polite"
            aria-atomic="true"
            className="text-center text-ui-12 text-muted-foreground"
          >
            {generationPresentation.status}
            {elapsedSeconds !== null ? (
              <span className="ml-1.5 font-mono tabular-nums">
                {formatClipDuration(elapsedSeconds)}
              </span>
            ) : null}
          </output>
          <Progress
            indeterminate
            aria-label={t("audioPage.audioTaskInProgress")}
            className="h-1.5"
          />
        </>
      ) : null}
      {loadNote && !generationPresentation ? (
        <p className="text-center text-ui-12 leading-normal text-muted-foreground">
          {loadNote}
        </p>
      ) : null}
      <div className="flex items-center justify-center gap-2">
        {secondaryAction}
        <Button
          className={cn(
            AUDIO_ACTION_BUTTON,
            generationPresentation ? AUDIO_STOP_BUTTON : AUDIO_GO_BUTTON,
          )}
          onClick={
            generationPresentation?.canStop
              ? handleStopGeneration
              : handleGenerate
          }
          disabled={
            generationPresentation
              ? !generationPresentation.canStop
              : busy !== null ||
                !ttsLoaded ||
                (!prompt.trim() && !lyricsOptional) ||
                (musicNeedsDescription && !audioInstructions.trim()) ||
                blocker !== null
          }
          variant={generationPresentation ? "outline" : "primary"}
          aria-describedby={blocker ? "audio-generate-blocker" : undefined}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          title={
            generationPresentation ? undefined : t("audioPage.generateShortcut", { shortcut: shortcutLabel })
          }
        >
          {generationPresentation?.canStop ? (
            <>
              <HugeiconsIcon icon={StopIcon} className="mr-2 size-4" />
              {t("audioPage.stop")}
            </>
          ) : generationPresentation ? (
            <>
              <Spinner className="mr-2 size-4" />
              {generationPresentation.actionLabel}
            </>
          ) : (
            t("audioPage.generate")
          )}
        </Button>
      </div>
      <div className={AUDIO_NOTE_SLOT}>
        {blocker && !generationPresentation ? (
          <BlockerNote id="audio-generate-blocker" blocker={blocker} />
        ) : error && !generationPresentation ? (
          <p
            role="alert"
            className="text-center text-ui-11p5 leading-snug text-destructive"
          >
            {error.reason}
            <GenerateActions actions={error.actions} />
          </p>
        ) : null}
      </div>
    </div>
  );
}

function HistoryRowMeta({
  model,
  time,
  badge,
}: {
  model: string;
  time: string;
  badge: string | null | undefined;
}) {
  const extra = badge && badge !== model ? badge : null;
  // Only model · time shows; anything extra (Clone's reference clip) is in the tooltip.
  return (
    <span
      className="truncate text-ui-11p5 text-muted-foreground"
      title={extra ?? undefined}
    >
      {model} · {time}
    </span>
  );
}

export function TtsOutput({
  clips,
  selectedClip,
  selectedClipSrc,
  retryClipSrc,
  srcById,
  peaksById,
  handleDownloadClip,
  handleDeleteClip,
  fallbackClip,
  handleDownloadFallbackClip,
  emptyTitle,
  emptyText,
  emptyActions,
  handleClearGallery,
  historyReorder,
  hasMore,
  loadMore,
  selectedId,
  selectClip,
  handleTogglePin,
  active,
  handleArchiveClip,
  handleDownloadClipById,
  onUseTextAgain,
  onReuseSeed,
  handleCopyPrompt,
  sendHandlersFor,
  onSaveVoice,
  pending,
  freshClipId,
  onFreshClipFocused,
  announcement,
  clipBadge,
  renderPlayer,
  selectedPlayer,
  useAgainLabel,
  showCopyText = true,
  workflow,
}: Pick<
  AudioGallery,
  | "srcById"
  | "peaksById"
  | "retryClipSrc"
  | "handleDownloadClip"
  | "handleDeleteClip"
  | "fallbackClip"
  | "handleDownloadFallbackClip"
  | "historyReorder"
  | "hasMore"
  | "loadMore"
  | "selectedId"
  | "selectClip"
  | "handleTogglePin"
  | "handleArchiveClip"
  | "handleDownloadClipById"
  | "handleCopyPrompt"
> &
  Pick<AudioHostState, "active"> & {
    workflow: AudioWorkflowId;
    clips: AudioGalleryClip[];
    selectedClip: AudioGalleryClip | null;
    selectedClipSrc: string | undefined;
    handleClearGallery: () => Promise<void>;
    onUseTextAgain: (clip: AudioGalleryClip) => void;
    /** Puts the seed a clip was made with into the next take. */
    onReuseSeed?: (seed: number) => void;
    sendHandlersFor: (clip: AudioGalleryClip) => ClipSendHandlers;
    onSaveVoice: (clip: AudioGalleryClip) => void;
    pending: {
      title: string;
      status: string;
      elapsedSeconds: number | null;
      canStop: boolean;
      onStop: () => void;
    } | null;
    emptyTitle?: string;
    emptyText: string;
    emptyActions?: ReactNode;
    freshClipId: string | null;
    onFreshClipFocused: () => void;
    announcement: string;
    /** short tag after a clip's text, such as the voice a clone used. */
    clipBadge?: (
      clip: AudioGalleryClip,
      place: "selected" | "history",
    ) => string | null;
    renderPlayer?: (
      clip: AudioGalleryClip,
      src: string,
      focusRef: ((element: HTMLElement | null) => void) | undefined,
    ) => ReactNode;
    useAgainLabel?: string;
    showCopyText?: boolean;
    selectedPlayer?: (
      clip: AudioGalleryClip,
      src: string,
      focusRef: ((element: HTMLElement | null) => void) | undefined,
    ) => ReactNode;
  }) {
  const t = useT();
  const focusFreshClip = (element: HTMLElement | null) => {
    if (!element) return;
    element.focus();
    onFreshClipFocused();
  };
  const customPlayer =
    selectedClip && selectedClipSrc && selectedPlayer
      ? selectedPlayer(
          selectedClip,
          selectedClipSrc,
          selectedClip.id === freshClipId ? focusFreshClip : undefined,
        )
      : null;
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const toggleGroup = (groupId: string) =>
    setOpenGroups((open) => {
      const next = new Set(open);
      if (!next.delete(groupId)) next.add(groupId);
      return next;
    });
  const siblings = variationSiblings(clips, selectedClip?.id ?? null);
  const tab = audioWorkflowTab(workflow, t);
  // The player is the selected clip's expanded row, so the list below leaves it out.
  const listRows = historyRows(clips, openGroups).filter(
    ({ clip, header }) => header || !selectedClip || clip.id !== selectedClip.id,
  );
  const rowPreview = useRowPreview(
    srcById,
    active,
    listRows.flatMap(({ clip, header }) => (header ? [] : [clip.id])),
  );
  const clipMenu = (clip: AudioGalleryClip, variant: "row" | "toolbar") => (
    <GalleryItemMenu
      variant={variant}
      noun="clip"
      active={active}
      pinned={Boolean(clip.pinned)}
      archived={false}
      onTogglePin={() => void handleTogglePin(clip.id, !clip.pinned)}
      onToggleArchive={() => void handleArchiveClip(clip.id)}
      onDelete={() => void handleDeleteClip(clip.id)}
      onDownload={() => void handleDownloadClipById(clip)}
      onAddToProject={(projectId) => addAudioClipToProject(clip.id, projectId)}
      leadingItems={
        <>
          <ClipSendToMenu handlers={sendHandlersFor(clip)} />
          {/* A song is not a voice to speak in. */}
          {clipWorkflow(clip) === "music" ? null : (
            <DropdownMenuItem onClick={() => onSaveVoice(clip)}>
              <HugeiconsIcon
                icon={FloppyDiskIcon}
                strokeWidth={1.75}
                className="size-icon"
              />
              {t("audioPage.saveAsVoicePending")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => onUseTextAgain(clip)}>
            <HugeiconsIcon
              icon={SparklesIcon}
              strokeWidth={1.75}
              className="size-icon"
            />
            {useAgainLabel ?? t("audioPage.useTextAgain")}
          </DropdownMenuItem>
          {onReuseSeed && typeof clip.settings?.seed === "number" ? (
            <DropdownMenuItem
              onClick={() => onReuseSeed(Number(clip.settings?.seed))}
            >
              <HugeiconsIcon
                icon={DiceFaces03Icon}
                strokeWidth={1.75}
                className="size-icon"
              />
              {t("audioPage.reuseSeed")}
            </DropdownMenuItem>
          ) : null}
          {showCopyText ? (
            <DropdownMenuItem onClick={() => void handleCopyPrompt(clip.prompt)}>
              <HugeiconsIcon
                icon={Copy01Icon}
                strokeWidth={1.75}
                className="size-icon"
              />
              {t("audioPage.copyText")}
            </DropdownMenuItem>
          ) : null}
          <MusicSendToMenuItems clip={clip} />
        </>
      }
    />
  );
  return (
    <>
      <output aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </output>
      <ClipsCard
        label={clips.length > 0 ? t("audioPage.clips") : tab.heading}
        title={t("audioPage.clips")}
        bare={clips.length === 0 && !pending && !selectedClip && !fallbackClip}
        count={clips.length}
        countMore={hasMore}
        action={
          clips.length > 0 ? (
            <ClipsDeleteAll noun={t("audioPage.listNounClips")} active={active} onConfirm={handleClearGallery} />
          ) : null
        }
      >
        {pending ? (
          <PendingClipCard {...pending} />
        ) : selectedClip ? (
          <div
            className="flex w-full shrink-0 flex-col gap-2"
            onErrorCapture={(event) => {
              // Only this clip's link: source players and a previous selection's late errors are not ours to retry.
              const media = event.target;
              if (
                selectedClipSrc &&
                media instanceof HTMLMediaElement &&
                media.getAttribute("src") === selectedClipSrc
              ) {
                retryClipSrc(selectedClip, selectedClipSrc);
              }
            }}
          >
            <ClipCard
              // Keyed per clip: a reused player kept the old clip's position.
              key={selectedClip.id}
              variations={
                <VariationChips
                  siblings={siblings}
                  selectedId={selectedClip.id}
                  onSelect={selectClip}
                />
              }
              title={selectedClip.prompt}
              model={selectedClip.model}
              createdAt={selectedClip.created_at}
              durationS={selectedClip.duration_s}
              src={selectedClipSrc ?? null}
              peaks={peaksById.get(selectedClip.id) ?? null}
              onDownload={
                srcById[selectedClip.id]
                  ? () => handleDownloadClip(selectedClip)
                  : null
              }
              menu={clipMenu(selectedClip, "toolbar")}
              player={
                customPlayer ??
                (renderPlayer && selectedClipSrc
                  ? renderPlayer(
                      selectedClip,
                      selectedClipSrc,
                      selectedClip.id === freshClipId ? focusFreshClip : undefined,
                    )
                  : undefined)
              }
              status={clipBadge?.(selectedClip, "selected") ?? undefined}
              focusOnMount={selectedClip.id === freshClipId}
              onFocused={onFreshClipFocused}
            />
          </div>
        ) : fallbackClip ? (
          <ClipCard
            title={fallbackClip.prompt}
            model={fallbackClip.model}
            durationS={null}
            src={fallbackClip.url}
            peaks={null}
            onDownload={handleDownloadFallbackClip}
            status={
              fallbackClip.saved
                ? t("audioPage.savedWaitingForTheGallery")
                : t("audioPage.notSavedToTheGallery")
            }
          />
        ) : (
          <ClipsCardEmpty
            icon={tab.icon}
            title={emptyTitle}
            text={emptyText}
            actions={emptyActions}
          />
        )}
      {listRows.length > 0 ? (
          <div
            {...historyReorder.stripProps}
            className={CLIPS_LIST}
            onScroll={(event) => {
              const el = event.currentTarget;
              if (
                hasMore &&
                el.scrollTop + el.clientHeight >= el.scrollHeight - 40
              ) {
                void loadMore();
              }
            }}
          >
            {listRows.map(({ clip, header, nested }) =>
              header ? (
                <VariationGroupRow
                  key={`group:${header.groupId}`}
                  clips={header.clips}
                  open={header.open}
                  selected={header.clips.some((item) => item.id === selectedId)}
                  onToggle={() => toggleGroup(header.groupId)}
                />
              ) : (
                // Shell, not a button: the pin badge and dots menu are buttons and cannot nest.
                <div
                  key={clip.id}
                  {...historyReorder.tileProps(clip.id)}
                  className={cn(
                    CLIP_ROW,
                    clip.id === selectedId && "bg-wash-3 hover:bg-wash-3",
                    historyReorder.draggingId === clip.id && "opacity-40",
                    nested && "ml-4",
                  )}
                >
                  {historyReorder.cue?.id === clip.id && (
                    <StripDropLine axis="y" edge={historyReorder.cue.edge} />
                  )}
                  <button
                    type="button"
                    title={rowPreview.playingId === clip.id ? t("audioPage.pause") : t("audioPage.playHere")}
                    aria-label={
                      rowPreview.playingId === clip.id
                        ? t("audioPage.pause2", { prompt: clip.prompt })
                        : t("audioPage.play2", { prompt: clip.prompt })
                    }
                    onClick={() => void rowPreview.toggle(clip.id)}
                    className={cn(
                      CLIP_ROW_TILE,
                      "group/play relative transition-colors hover:bg-wash-8 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    {rowPreview.playingId === clip.id ? (
                      <HugeiconsIcon
                        icon={PauseIcon}
                        className="size-4 text-foreground"
                      />
                    ) : (
                      <>
                        <HugeiconsIcon
                          icon={AiSpeechIcon}
                          strokeWidth={1.75}
                          className={cn(
                            CLIP_ROW_ICON,
                            "transition-opacity group-hover:opacity-0 group-focus-visible/play:opacity-0 pointer-coarse:opacity-0",
                            clip.id === selectedId && "text-foreground",
                          )}
                        />
                        <PlayIcon className="absolute ml-0.5 size-4 fill-current opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible/play:opacity-100 pointer-coarse:opacity-100" />
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectClip(clip.id)}
                    aria-current={clip.id === selectedId ? "true" : undefined}
                    className={CLIP_ROW_SELECT}
                  >
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span
                        title={clip.prompt}
                        className={cn(
                          "truncate text-ui-13",
                          clip.id === selectedId && "font-medium",
                        )}
                      >
                        {clip.prompt}
                      </span>
                      <HistoryRowMeta
                        model={audioModelLabel(clip.model)}
                        time={formatRelativeShort(clip.created_at)}
                        badge={clipBadge?.(clip, "history")}
                      />
                    </span>
                    <span className={CLIP_ROW_DURATION}>
                      {formatClipDuration(clip.duration_s)}
                    </span>
                  </button>
                  {clip.pinned && (
                    <GalleryPinBadge
                      noun={t("audioPage.clip")}
                      className={CLIP_ROW_PIN}
                      onUnpin={() => void handleTogglePin(clip.id, false)}
                    />
                  )}
                  <span className={CLIP_ROW_MENU}>
                    {clipMenu(clip, "row")}
                  </span>
                </div>
              ),
            )}
          </div>
      ) : null}
      </ClipsCard>
    </>
  );
}
