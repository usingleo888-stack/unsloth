// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { InterpolationValues, TranslationKey } from "@/i18n";

/** A denied folder looks like an empty one, so the row must say which and where to fix it. */

export type ScanFolderStatus =
  | "ok"
  | "permission_denied"
  | "missing"
  | "unreadable"
  | "partial"
  | "slow";

export interface ScanFolderStatusCopy {
  title: string;
  hint: string;
}

function hostPlatform(userAgent: string): "mac" | "windows" | "other" {
  if (/Mac|iPhone|iPad/i.test(userAgent)) return "mac";
  if (/Win/i.test(userAgent)) return "windows";
  return "other";
}

function permissionHintKey(userAgent: string): TranslationKey {
  switch (hostPlatform(userAgent)) {
    case "mac":
      return "hubCatalogUi.folders.permissionHintMac";
    case "windows":
      return "hubCatalogUi.folders.permissionHintWindows";
    default:
      return "hubCatalogUi.folders.permissionHintOther";
  }
}

type Translate = (
  key: TranslationKey,
  values?: InterpolationValues,
) => string;

export function scanFolderStatusCopy(
  status: ScanFolderStatus | undefined,
  t: Translate,
  userAgent: string = typeof navigator === "undefined" ? "" : navigator.userAgent,
): ScanFolderStatusCopy | null {
  switch (status) {
    case "permission_denied":
      return {
        title: t("hubCatalogUi.folders.permissionDeniedTitle"),
        hint: t(permissionHintKey(userAgent)),
      };
    case "partial":
      return {
        title: t("hubCatalogUi.folders.partialReadTitle"),
        hint: t(permissionHintKey(userAgent)),
      };
    case "missing":
      return {
        title: t("hubCatalogUi.folders.missingTitle"),
        hint: t("hubCatalogUi.folders.missingHint"),
      };
    case "unreadable":
      return {
        title: t("hubCatalogUi.folders.unreadableTitle"),
        hint: t("hubCatalogUi.folders.unreadableHint"),
      };
    case "slow":
      return {
        title: t("hubCatalogUi.folders.slowTitle"),
        hint: t("hubCatalogUi.folders.slowHint"),
      };
    default:
      return null;
  }
}
