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
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { useHfTokenWarningStore } from "./store";
import { useHfTokenRejectedToast } from "./use-hf-token-rejected-toast";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

export function HfTokenWarningDialog() {
  const t = useT();
  useHfTokenRejectedToast();
  const open = useHfTokenWarningStore((state) => state.open);
  const allowAnonymous = useHfTokenWarningStore(
    (state) => state.allowAnonymous,
  );
  const resolve = useHfTokenWarningStore((state) => state.resolve);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resolve("cancel");
      }}
    >
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <HugeiconsIcon icon={Alert02Icon} className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <AlertDialogTitle>
                {t("hfTokenWarningDialog.title")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {allowAnonymous
                  ? t("hfTokenWarningDialog.anonymousDescription")
                  : t("hfTokenWarningDialog.requiredDescription")}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-between">
          <AlertDialogCancel onClick={() => resolve("cancel")}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {allowAnonymous ? (
              <Button variant="outline" onClick={() => resolve("anonymous")}>
                {t("hfTokenWarningDialog.continueWithoutToken")}
              </Button>
            ) : null}
            <AlertDialogAction onClick={() => resolve("replace")}>
              {t("hfTokenWarningDialog.replaceToken")}
            </AlertDialogAction>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
