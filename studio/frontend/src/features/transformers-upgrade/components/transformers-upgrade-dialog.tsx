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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { ArrowDown01Icon, PackageIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  upgradeDialogActions,
  upgradeInstallVersion,
} from "../lib/upgrade-dialog-actions";
import { useTransformersUpgradeDialogStore } from "../stores/transformers-upgrade-dialog-store";

function modelDisplayName(modelName: string | null, fallback: string): string {
  if (!modelName) return fallback;
  return modelName.split("/").pop() || modelName;
}

export function TransformersUpgradeDialog() {
  const t = useT();
  const open = useTransformersUpgradeDialogStore((s) => s.open);
  const modelName = useTransformersUpgradeDialogStore((s) => s.modelName);
  const upgrade = useTransformersUpgradeDialogStore((s) => s.upgrade);
  const phase = useTransformersUpgradeDialogStore((s) => s.phase);
  const errorMessage = useTransformersUpgradeDialogStore((s) => s.errorMessage);
  const autoInstallNotice = useTransformersUpgradeDialogStore(
    (s) => s.autoInstallNotice,
  );
  const installBlocked = useTransformersUpgradeDialogStore(
    (s) => s.installBlocked,
  );
  const trustRemoteCodeFallback = useTransformersUpgradeDialogStore(
    (s) => s.trustRemoteCodeFallback,
  );
  const install = useTransformersUpgradeDialogStore((s) => s.install);
  const resolve = useTransformersUpgradeDialogStore((s) => s.resolve);

  const displayName = modelDisplayName(
    modelName,
    t("transformersUpgradeDialog.thisModel"),
  );
  const modelType = upgrade?.model_type ?? "unknown";
  const version = upgradeInstallVersion(upgrade);
  const { installable, fromMain, devOnly, customCode } = upgradeDialogActions({
    upgrade,
    phase,
    trustRemoteCodeFallback,
    installBlocked,
  });
  const installing = phase === "installing";

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // Escape/overlay dismiss must not abandon an in-flight install.
        if (!next && !installing) resolve(false);
      }}
    >
      {/* A plain max-w loses to the size rule, whose 28rem can't fit a dev version's button row. */}
      <AlertDialogContent className="sm:!max-w-[calc(34rem*var(--ui-space-scale,1))]">
        <AlertDialogHeader className="min-w-0">
          <div className="flex w-full min-w-0 items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <HugeiconsIcon icon={PackageIcon} className="size-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="space-y-1">
                <AlertDialogTitle>
                  {t("transformersUpgradeDialog.title")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  <span className="font-medium text-foreground">
                    {displayName}
                  </span>{" "}
                  {t("transformersUpgradeDialog.uses")} {" "}
                  <span className="font-mono text-foreground">{modelType}</span>
                  {installable ? (
                    t("transformersUpgradeDialog.needsVersion", {
                      version,
                      developmentBuild: fromMain
                        ? t("transformersUpgradeDialog.developmentBuild")
                        : "",
                    })
                  ) : installBlocked ? (
                    t("transformersUpgradeDialog.needsNewerRelease")
                  ) : devOnly ? (
                    t("transformersUpgradeDialog.developmentOnly")
                  ) : (
                    t("transformersUpgradeDialog.unsupported")
                  )}
                  {customCode && !installable
                    ? t("transformersUpgradeDialog.customCodeFallback")
                    : null}
                </AlertDialogDescription>
              </div>

              {autoInstallNotice && phase !== "error" ? (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                  {autoInstallNotice}
                </p>
              ) : null}

              {phase === "error" && errorMessage ? (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  {errorMessage}
                </p>
              ) : null}

              {installing ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Spinner className="size-3.5" />
                  {t("transformersUpgradeDialog.installing", { version })}
                </p>
              ) : null}
            </div>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter className="sm:flex-wrap">
          <AlertDialogCancel disabled={installing}>
            {t("common.cancel")}
          </AlertDialogCancel>
          {installable ? (
            <>
              {customCode ? (
                // Installing forces 16-bit, so this is a 4-bit run's only path; the code scan follows.
                <DropdownMenu>
                  <DropdownMenuTrigger asChild={true}>
                    <Button variant="outline">
                      {t("transformersUpgradeDialog.other")}
                      <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        className="size-4"
                      />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto">
                    <DropdownMenuItem onSelect={() => resolve(true)}>
                      {t("transformersUpgradeDialog.continueWithCustomCode")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
              <AlertDialogAction
                disabled={installing}
                className={cn(installing && "pointer-events-none")}
                onClick={(event) => {
                  // Keep the dialog open; the store closes it on success.
                  event.preventDefault();
                  void install();
                }}
              >
                {installing ? (
                  <>
                    <Spinner className="size-4" />
                    {t("transformersUpgradeDialog.updating")}
                  </>
                ) : phase === "error" ? (
                  t("transformersUpgradeDialog.retryUpdate")
                ) : (
                  t("transformersUpgradeDialog.updateTo", { version })
                )}
              </AlertDialogAction>
            </>
          ) : customCode ? (
            <AlertDialogAction onClick={() => resolve(true)}>
              {t("transformersUpgradeDialog.continueWithCustomCode")}
            </AlertDialogAction>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
