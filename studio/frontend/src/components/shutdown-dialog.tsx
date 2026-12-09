// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { authFetch } from "@/features/auth";
import { toastError } from "@/shared/toast";
import { useState } from "react";
import { useT } from "@/i18n";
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

interface ShutdownDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Lets callers remove beforeunload so closing the last tab does not prompt. */
  onAfterShutdown?: () => void;
}

export function ShutdownDialog({
  open,
  onOpenChange,
  onAfterShutdown,
}: ShutdownDialogProps) {
  const t = useT();
  const [stopping, setStopping] = useState(false);

  const handleStop = async () => {
    setStopping(true);
    let accepted = false;
    try {
      const res = await authFetch("/api/shutdown", { method: "POST" });
      accepted = res.ok;
      if (!accepted) {
        toastError(t("shutdownDialog.failedToShutDown"));
        setStopping(false);
        return;
      }
    } catch {
      toastError(t("shutdownDialog.couldNotReachServer"));
      setStopping(false);
      return;
    }

    onAfterShutdown?.();
    const status = document.createElement("div");
    status.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;gap:12px";
    const stopped = document.createElement("p");
    stopped.style.cssText =
      "font-size:calc(1.1rem * var(--ui-font-scale, 1));font-weight:600;margin:0";
    stopped.textContent = t("shutdownDialog.stopped");
    const closeTab = document.createElement("p");
    closeTab.style.cssText =
      "font-size:calc(0.9rem * var(--ui-font-scale, 1));color:#888;margin:0";
    closeTab.textContent = t("shutdownDialog.closeTab");
    status.append(stopped, closeTab);
    document.body.replaceChildren(status);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("shutdownDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("shutdownDialog.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              // Keep the dialog open so the error path can retry; success replaces the body.
              event.preventDefault();
              void handleStop();
            }}
            disabled={stopping}
            variant="destructive"
          >
            {stopping
              ? t("shutdownDialog.stopping")
              : t("shutdownDialog.stopServer")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
