// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { TransportConflictInfo } from "@/features/hub/download-manager";
import { useT } from "@/i18n";

export type { TransportConflictInfo } from "@/features/hub/download-manager";

export function TransportConflictDialog({
  conflict,
  onCancel,
  onKeepTransport,
  onSwitchTransport,
}: {
  conflict: TransportConflictInfo | null;
  onCancel: () => void;
  // Keep the partial's transport (may resume); switching transport always restarts.
  onKeepTransport: () => void;
  onSwitchTransport: () => void;
}) {
  const t = useT();
  const previousLabel = conflict?.previous.toUpperCase() ?? "";
  const nextLabel = conflict?.next.toUpperCase() ?? "";
  const description = conflict?.resumable
    ? t("hubCatalogUi.transportConflict.resumableDescription", {
        previous: previousLabel,
        next: nextLabel,
      })
    : t("hubCatalogUi.transportConflict.restartDescription", {
        previous: previousLabel,
        next: nextLabel,
      });
  const primaryLabel = conflict?.resumable
    ? t("hubCatalogUi.transportConflict.resumeWith", {
        transport: previousLabel,
      })
    : t("hubCatalogUi.transportConflict.restartWith", {
        transport: previousLabel,
      });
  const secondaryLabel = t("hubCatalogUi.transportConflict.restartWith", {
    transport: nextLabel,
  });
  return (
    <AlertDialog
      open={conflict !== null}
      onOpenChange={(o) => {
        if (!o) onCancel();
      }}
    >
      <AlertDialogContent className="sm:!max-w-[calc(22rem*var(--ui-space-scale,1))]">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("hubCatalogUi.transportConflict.title")}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="!flex !flex-col gap-2 sm:!flex-col sm:!justify-stretch">
          <AlertDialogAction
            className="w-full"
            onClick={(e) => {
              e.preventDefault();
              onKeepTransport();
            }}
          >
            {primaryLabel}
          </AlertDialogAction>
          <AlertDialogAction
            variant="outline"
            className="w-full !bg-transparent hover:!bg-transparent"
            onClick={(e) => {
              e.preventDefault();
              onSwitchTransport();
            }}
          >
            {secondaryLabel}
          </AlertDialogAction>
          <AlertDialogCancel className="w-full !bg-transparent hover:!bg-transparent">
            {t("common.cancel")}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
