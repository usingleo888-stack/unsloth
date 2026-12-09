// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { InterpolationValues, TranslationKey } from "@/i18n";

type Translate = (
  key: TranslationKey,
  values?: InterpolationValues,
) => string;

export interface PlannedDownloadEntry {
  repoId: string;
  files?: string[];
  bytes: number;
  checkpoint?: boolean;
}

/** Includes unsized entries: zero is not proof of a cache hit. */
export function additionalAssetDownloads<T extends PlannedDownloadEntry>(
  entries: readonly T[],
): T[] {
  return entries.filter((entry) => entry.checkpoint === false);
}
export function downloadBytes(
  entries: readonly PlannedDownloadEntry[],
): number {
  return entries.reduce((sum, entry) => sum + Math.max(0, entry.bytes), 0);
}
export function selectDownloadEntries<T extends PlannedDownloadEntry>(
  entries: readonly T[],
  includeAssets: boolean,
): T[] {
  return entries.filter((entry) => includeAssets || entry.checkpoint !== false);
}
export function formatDownloadBytes(bytes: number, t: Translate): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return t("hubCatalogUi.downloads.sizeUnknown");
  }
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)} TB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${Math.ceil(bytes / 1e3)} KB`;
}
export function assetLabel(
  entry: PlannedDownloadEntry,
  t: Translate,
  fallback: string = entry.repoId.split("/").pop() ||
    t("hubCatalogUi.downloads.requiredFiles"),
): string {
  const files = entry.files ?? [];
  const weights = files.filter((f) =>
    /\.(safetensors|gguf|bin|pt|pth|ckpt)$/i.test(f),
  );
  const encoder = weights.some((f) => /text_encoder|clip|t5|qwen.*vl/i.test(f));
  const decoder = weights.some((f) => /vae|decoder|codec/i.test(f));
  if (encoder && decoder) return t("hubCatalogUi.downloads.encoderAndDecoder");
  if (encoder) return t("hubCatalogUi.downloads.textEncoder");
  if (decoder) return t("hubCatalogUi.downloads.decoderAndConfiguration");
  return fallback;
}

export function checkpointFirst<T extends { checkpoint?: boolean }>(
  entries: readonly T[],
): T[] {
  return [
    ...entries.filter((e) => e.checkpoint !== false),
    ...entries.filter((e) => e.checkpoint === false),
  ];
}

export interface ImageCheckpointFile {
  filename: string;
  bytes: number | null;
}

/** Reopening the card should show the active transfer, including a scoped job adopted after reload. */
export function imageCheckpointSelection(
  repoId: string,
  files: readonly ImageCheckpointFile[] | undefined,
  picked: string | undefined,
  queued: string | undefined,
  transferring: readonly string[] | undefined,
) {
  const active = files?.find((file) => transferring?.includes(file.filename)) ??
    files?.find((file) => file.filename === queued);
  const repoFilename = repoId.split("/").pop()?.toLowerCase() + ".safetensors";
  const selected = active ??
    files?.find((file) => file.filename === picked) ??
    files?.find((file) => file.filename.toLowerCase() === repoFilename) ??
    files?.[0];
  return { active, selected };
}
