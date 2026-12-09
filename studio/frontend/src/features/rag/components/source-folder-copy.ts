// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translate } from "@/i18n";

export function sourceFolderDescription(): string {
  return translate("chatWorkspace.sourceFoldersDescription");
}

export function sourceFolderUnavailableMessage(isDesktop: boolean): string {
  return translate(
    isDesktop
      ? "ragUi.sourceFolders.unavailableDesktop"
      : "ragUi.sourceFolders.openDesktop",
  );
}

export function folderSyncHelp(): string {
  return translate("ragUi.sourceFolders.syncHelp");
}

/** Null before the scan counts the folder; processedFiles would stop short of the total. */
export function folderSyncProgress(job: {
  discoveredFiles?: number | null;
  syncedFiles?: number | null;
}): { synced: number; discovered: number } | null {
  const discovered = job.discoveredFiles ?? 0;
  if (job.syncedFiles == null || discovered <= 0) return null;
  return { synced: Math.min(job.syncedFiles, discovered), discovered };
}

export function folderSyncLabel(synced: number, discovered: number): string {
  return discovered === 1
    ? translate("ragUi.sourceFolders.syncOneFile", { synced, discovered })
    : translate("ragUi.sourceFolders.syncFiles", { synced, discovered });
}

export function linkedFolderDocumentsSummary(
  name: string,
  total: number,
  indexing: number,
): { label: string; title: string } {
  const files = (n: number) =>
    n === 1
      ? translate("ragUi.sourceFolders.oneFile")
      : translate("ragUi.sourceFolders.files", { count: n });
  if (indexing <= 0) {
    return {
      label: files(total),
      title: translate("ragUi.sourceFolders.linkedFolderSummary", {
        name,
        files: files(total),
      }),
    };
  }
  const ready = total - indexing;
  return {
    label: translate("ragUi.sourceFolders.linkedFolderProgressLabel", {
      ready,
      total,
      indexing,
    }),
    title: translate("ragUi.sourceFolders.linkedFolderProgressTitle", {
      name,
      ready,
      total: files(total),
      indexing,
    }),
  };
}

/** Floored so a chip still indexing never reads 100%. */
export function runningPercent(progress: number): number {
  const value = progress <= 1 ? progress * 100 : progress;
  return Math.max(0, Math.min(99, Math.floor(value)));
}

/** Only while documents are still embedding; failed and legacy empty rows count on neither side. */
export function embeddedSummary(kb: { indexedCount?: number; indexingCount?: number }): string {
  const indexing = kb.indexingCount ?? 0;
  if (!indexing || kb.indexedCount == null) return "";
  const total = kb.indexedCount + indexing;
  return translate("ragUi.knowledgeBases.embeddedSummary", {
    indexed: kb.indexedCount,
    total,
    percent: Math.floor((kb.indexedCount * 100) / total),
  });
}
