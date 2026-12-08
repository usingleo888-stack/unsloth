// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// Own module: importing from the page would pull it into the eager bundle via __root.tsx.

import type { ApiMonitorEntry } from "@/features/chat/types/api";
import { translate } from "@/i18n";

export function isLifecycleEntry(entry: ApiMonitorEntry): boolean {
  return entry.kind === "lifecycle";
}

export function lifecycleLabel(entry: ApiMonitorEntry): string {
  if (entry.event === "unload") {
    return entry.reason === "idle" ? translate("apiMonitorPage.modelUnloadedIdle") : translate("apiMonitorPage.modelUnloaded");
  }
  if (entry.event === "download") {
    if (entry.status === "running") {
      const pct = entry.progress;
      return typeof pct === "number"
        ? translate("apiMonitorPage.downloadingModel2", { value1: Math.round(pct) })
        : translate("apiMonitorPage.downloadingModel");
    }
    if (entry.status === "completed") {
      return translate("apiMonitorPage.modelDownloaded");
    }
    // A cancel is deliberate, so calling it a failure misreads the user's action.
    return entry.status === "cancelled"
      ? translate("apiMonitorPage.modelDownloadCancelled")
      : translate("apiMonitorPage.modelDownloadFailed");
  }
  if (entry.status === "running") {
    return translate("apiMonitorPage.loadingModel");
  }
  if (entry.status === "completed") {
    return translate("apiMonitorPage.modelLoaded");
  }
  return translate("apiMonitorPage.modelLoadFailed2");
}
