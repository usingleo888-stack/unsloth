// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type Translator } from "../../i18n/message-format.ts";

export interface SttCapabilities {
  engine: string | null;
  family: string | null;
  /** on_request: only when asked (Qwen3-ASR with its aligner); always: every run has them. */
  timestamps: "on_request" | "always" | "unsupported";
  speakers: boolean;
  /** Whether a speaker accent hint reaches the model; missing from an older backend. */
  accent_hint?: boolean;
  aligner: {
    downloaded: boolean;
    size_bytes: number;
    id?: string;
    variant?: string;
  } | null;
  cpu_only: boolean;
  /** The longest audio this model takes; missing from an older backend. */
  max_seconds?: number | null;
}

export interface TranscribeSwitch {
  checked: boolean;
  disabled: boolean;
  hint: string;
  suggestSpeakersModel?: boolean;
  always?: boolean;
}

export interface TranscribeAccent {
  disabled: boolean;
  hint: string;
}

export interface TranscribeSwitches {
  timestamps: TranscribeSwitch;
  speakers: TranscribeSwitch;
  accent: TranscribeAccent;
  notice: string | null;
  request: { timestamps: boolean; speakers: boolean; speakerAccent: string };
  sourceHint: string;
}

const ACCENT_HINT =
  "Describe how the speaker sounds. The transcript stays in the spoken language, and the hint may not always help.";

const ACCENT_UNSUPPORTED =
  "This model cannot use an accent hint, so none is sent.";

function accentFor(
  supported: boolean,
  speakerAccent: string,
  t: Translator,
): { accent: TranscribeAccent; speakerAccent: string } {
  if (!supported)
    return {
      accent: { disabled: true, hint: t("audioPage.accentUnsupported") },
      speakerAccent: "",
    };
  return {
    accent: { disabled: false, hint: t("audioPage.accentHint") },
    speakerAccent: speakerAccent.trim().replace(/\s+/g, " ").slice(0, 200),
  };
}

export const SPEAKERS_MODEL_NAME = "MOSS-Transcribe-Diarize";

function lengthWords(seconds: number, t: Translator): string {
  if (seconds >= 3600 && seconds % 3600 === 0) {
    const hours = seconds / 3600;
    return hours === 1 ? t("audioPage.label1Hour") : t("audioPage.durationHours", { count: hours });
  }
  return t("audioPage.durationMinutes", { count: Math.floor(seconds / 60) });
}

/** The source card's hint; without a model's limit it keeps the 30 minutes every engine takes. */
export function transcribeSourceHint(maxSeconds?: number | null, t: Translator = translateEnglish): string {
  if (maxSeconds == null)
    return t("audioPage.upTo30MinutesDropAFile");
  return t("audioPage.transcribeSourceMaxDuration", { duration: lengthWords(maxSeconds, t) });
}

/** The aligner download a timestamped run needs first, staged like any other quant so it shows in
 *  the Downloads panel; null when the run can start now. */
export function alignerDownloadEntry(
  caps: SttCapabilities | null,
  timestamps: boolean,
): {
  repoId: string;
  files: string[];
  bytes: number;
  ggufVariant: string;
} | null {
  const aligner = caps?.aligner;
  if (!timestamps || !aligner || aligner.downloaded) return null;
  if (!aligner.id || !aligner.variant) return null;
  return {
    repoId: aligner.id,
    files: [],
    bytes: aligner.size_bytes,
    ggufVariant: aligner.variant,
  };
}

function formatSize(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

const TRANSCRIBE_MODEL_ID =
  /whisper|transcri|parakeet|voxtral-mini|(?:^|[\W_])(?:asr|stt)(?:[\W_]|$)/i;
// OpenAI's catalog in Studio keeps only chat models.
const OPENAI_TRANSCRIBE_MODELS = [
  "whisper-1",
  "gpt-4o-transcribe",
  "gpt-4o-mini-transcribe",
];

// Azure and other OpenAI-typed endpoints name models by deployment (as speak-connection-models.ts).
function isOpenAIApi(connection: { providerType: string; baseUrl?: string }): boolean {
  if (connection.providerType !== "openai") return false;
  if (!connection.baseUrl) return true;
  try {
    return new URL(connection.baseUrl).hostname.toLowerCase() === "api.openai.com";
  } catch {
    return false;
  }
}

export function connectionTranscribeModels(
  connection: {
    providerType: string;
    baseUrl?: string;
    models: readonly string[];
    availableModels?: readonly string[];
    sharedByOwner?: boolean;
  },
  dictationModel?: string,
): string[] {
  const ids = [
    ...(isOpenAIApi(connection) ? OPENAI_TRANSCRIBE_MODELS : []),
    ...connection.models,
    ...(connection.availableModels ?? []),
  ].filter((id) => TRANSCRIBE_MODEL_ID.test(id) && !/tts/i.test(id));
  if (dictationModel) ids.push(dictationModel);
  // An owner-shared connection refuses any model outside the list the owner allowed (403).
  const allowed = connection.sharedByOwner ? new Set(connection.models) : null;
  return [...new Set(ids)].filter((id) => !allowed || allowed.has(id));
}

// OpenAI takes timestamp_granularities from whisper-1 only, so every GPT transcription model is untimed:
// the aliases, their dated snapshots (gpt-4o-mini-transcribe-2025-12-15), gpt-transcribe and -diarize.
const OPENAI_UNTIMED_MODEL = /^gpt-(?:[\w.]+-)*transcribe(?:-[\w-]+)?$/i;

export function connectionTranscribeSwitches(
  prefs: { timestamps: boolean; speakerAccent?: string },
  model: string,
  t: Translator = translateEnglish,
): TranscribeSwitches {
  const untimed = OPENAI_UNTIMED_MODEL.test(model);
  // Mirrors connection_takes_accent_hint in stt_capabilities.py.
  const { accent, speakerAccent } = accentFor(
    !/diarize|whisper/i.test(model),
    prefs.speakerAccent ?? "",
    t,
  );
  return {
    timestamps: untimed
      ? {
          checked: false,
          disabled: true,
          hint: t("audioPage.thisModelReturnsTextOnlyUseWhisper"),
        }
      : {
          checked: prefs.timestamps,
          disabled: false,
          hint: t("audioPage.asksTheConnectionForTheTimeOf"),
        },
    speakers: {
      checked: false,
      disabled: true,
      hint: t("audioPage.aConnectionReturnsNoSpeakerLabels"),
    },
    accent,
    notice: null,
    request: {
      timestamps: !untimed && prefs.timestamps,
      speakers: false,
      speakerAccent,
    },
    sourceHint: transcribeSourceHint(null, t),
  };
}

export function transcribeSwitches(
  caps: SttCapabilities | null,
  prefs: { timestamps: boolean; speakers: boolean; speakerAccent?: string },
  state: { loading: boolean; hasModel: boolean },
  t: Translator = translateEnglish,
): TranscribeSwitches {
  if (!caps) {
    const hint = state.loading
      ? t("audioPage.checkingWhatThisModelSupportsPending")
      : state.hasModel
        ? t("audioPage.couldNotCheckWhatThisModelSupports")
        : t("audioPage.pickModelToCheckCapabilities");
    const off = { checked: false, disabled: true, hint };
    return {
      timestamps: off,
      speakers: off,
      accent: { disabled: true, hint },
      notice: null,
      request: { timestamps: false, speakers: false, speakerAccent: "" },
      sourceHint: transcribeSourceHint(null, t),
    };
  }

  const onRequest = caps.timestamps === "on_request";
  const size =
    onRequest && caps.aligner && !caps.aligner.downloaded
      ? formatSize(caps.aligner.size_bytes)
      : null;
  const timestamps: TranscribeSwitch =
    caps.timestamps === "always"
      ? {
          checked: true,
          disabled: true,
          always: true,
          hint: t("audioPage.thisModelAlwaysAddsTimestamps"),
        }
      : onRequest
        ? {
            checked: prefs.timestamps,
            disabled: false,
            hint: t("audioPage.timestampAlignerHint", { download: size ? t("audioPage.firstRunAlignerDownload", { size }) : "" }),
          }
        : {
            checked: false,
            disabled: true,
            // No model names: the catalog grows.
            hint: t("audioPage.thisModelReturnsPlainTextTimestampsNeed"),
            suggestSpeakersModel: true,
          };
  const speakers: TranscribeSwitch = caps.speakers
    ? {
        checked: prefs.speakers,
        disabled: false,
        hint: t("audioPage.labelsWhoIsSpeakingYouCanRename"),
      }
    : {
        checked: false,
        disabled: true,
        hint: t("audioPage.thisModelCannotTellSpeakersApartSpeaker"),
        suggestSpeakersModel: true,
      };
  const { accent, speakerAccent } = accentFor(
    caps.accent_hint === true,
    prefs.speakerAccent ?? "",
    t,
  );
  const request = {
    timestamps: onRequest && prefs.timestamps,
    speakers: speakers.checked,
    speakerAccent,
  };
  const aligner = !request.timestamps
    ? null
    : size
      ? t("audioPage.downloadAlignerAndReload", { size: size })
      : t("audioPage.reloadsTheModelWithItsTimingAligner");
  const notice = !caps.cpu_only
    ? aligner
    : aligner
      ? t("audioPage.alignerUsesCpu", { aligner: aligner })
      : t("audioPage.thisModelRunsOnTheCpu");
  return {
    timestamps,
    speakers,
    accent,
    notice,
    request,
    sourceHint: transcribeSourceHint(caps.max_seconds, t),
  };
}
