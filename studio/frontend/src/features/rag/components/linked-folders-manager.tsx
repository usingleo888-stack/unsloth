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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { isTauri } from "@/lib/api-base";
import { useT } from "@/i18n";
import {
  folderSyncHelp,
  folderSyncLabel,
  folderSyncProgress,
  sourceFolderDescription,
  sourceFolderUnavailableMessage,
} from "./source-folder-copy";
import { RefreshGlyph } from "@/lib/refresh-icon";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { FolderAddIcon, FolderSyncIcon } from "@/lib/folder-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import type {
  FolderSyncJob,
  LinkedFolder,
  LinkedFolderScope,
  LinkedFolderSkipReason,
} from "../types/rag";
import { useLinkedFolders } from "./use-linked-folders";

export const FOLDER_CARD_CLASS =
  "overflow-hidden rounded-xl border border-border bg-background dark:border-transparent dark:bg-[rgb(255_255_255_/_calc(0.06*var(--contrast-wash-gain,1)))]";
export const FOLDER_ROW_CLASS =
  "flex min-w-0 items-center gap-3 px-3.5 py-2.5 border-t border-border/60 first:border-t-0 dark:border-[rgb(255_255_255_/_calc(0.08*var(--contrast-edge-gain,1)))]";

function percent(progress?: number | null): number | null {
  if (progress == null || !Number.isFinite(progress)) return null;
  return Math.max(0, Math.min(100, progress <= 1 ? progress * 100 : progress));
}

function jobSummary(job: FolderSyncJob, t: ReturnType<typeof useT>): string {
  if (job.status === "failed") return job.error ?? t("ragUi.sourceFolders.syncFailed");
  if (job.status === "completed") {
    const indexed = job.indexedFiles ?? job.processedFiles;
    return indexed == null
      ? t("ragUi.sourceFolders.syncComplete")
      : indexed === 1
        ? t("ragUi.sourceFolders.indexedOneFile")
        : t("ragUi.sourceFolders.indexedFiles", { count: indexed });
  }
  const folderProgress = folderSyncProgress(job);
  if (folderProgress) {
    return folderSyncLabel(folderProgress.synced, folderProgress.discovered);
  }
  const processed = job.processedFiles ?? 0;
  const discovered = job.discoveredFiles;
  return discovered == null
    ? job.stage || t("ragUi.sourceFolders.scanningFolder")
    : t("ragUi.sourceFolders.fileProgress", { processed, discovered });
}

function jobPercent(job: FolderSyncJob | undefined): number | null {
  if (!job) return null;
  const folderProgress = folderSyncProgress(job);
  return folderProgress
    ? percent(folderProgress.synced / folderProgress.discovered)
    : percent(job.progress);
}

export function skippedSummary(
  folder: LinkedFolder,
  t: ReturnType<typeof useT>,
): string | null {
  const parts = (Object.keys(folder.skipped ?? {}) as LinkedFolderSkipReason[])
    .flatMap((reason) => {
      const count = folder.skipped?.[reason] ?? 0;
      if (count <= 0) return [];
      if (reason === "gitignored") {
        return [t("ragUi.sourceFolders.skippedGitignored", { count })];
      }
      if (reason === "build_dirs") {
        return [
          t(count === 1 ? "ragUi.sourceFolders.skippedBuildOne" : "ragUi.sourceFolders.skippedBuildMany", { count }),
        ];
      }
      if (reason === "too_large") {
        return [
          t(count === 1 ? "ragUi.sourceFolders.skippedLargeOne" : "ragUi.sourceFolders.skippedLargeMany", { count }),
        ];
      }
      return [t("ragUi.sourceFolders.skippedOverLimit", { count })];
    });
  return parts.length > 0
    ? t("ragUi.sourceFolders.skippedPrefix", { details: parts.join(" · ") })
    : null;
}

function FolderReport({ folder }: { folder: LinkedFolder }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const skipped = skippedSummary(folder, t);
  const failures = folder.failures ?? [];
  const failureCount = folder.failureCount ?? failures.length;
  if (!skipped && failureCount === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-1 text-ui-11 text-muted-foreground">
      {skipped ? (
        <p
          className="truncate"
          title={`${skipped}. ${t("ragUi.sourceFolders.skippedDetails")}`}
        >
          {skipped}
        </p>
      ) : null}
      {failureCount > 0 ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="self-start text-destructive underline-offset-2 hover:underline"
          >
            {open
              ? t(failureCount === 1 ? "ragUi.sourceFolders.hideFailedFiles" : "ragUi.sourceFolders.hideFailedFilesMany", { count: failureCount })
              : t(failureCount === 1 ? "ragUi.sourceFolders.showFailedFiles" : "ragUi.sourceFolders.showFailedFilesMany", { count: failureCount })}
          </button>
          {open ? (
            <ul className="max-h-48 overflow-y-auto rounded-lg bg-muted/40 px-2.5 py-1.5">
              {failures.map((failure) => (
                <li key={failure.path} className="flex min-w-0 gap-2 py-0.5">
                  <span className="min-w-0 shrink truncate font-mono" title={failure.path}>
                    {failure.path}
                  </span>
                  <span className="min-w-0 flex-1 truncate" title={failure.error}>
                    {failure.error}
                  </span>
                </li>
              ))}
              {failureCount > failures.length ? (
                <li className="py-0.5">
                  {t("ragUi.sourceFolders.andMore", { count: failureCount - failures.length })}
                </li>
              ) : null}
            </ul>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export function LinkedFoldersManager({
  scope,
  compact = false,
  variant = "panel",
  onSourcesChanged,
}: {
  scope?: LinkedFolderScope;
  compact?: boolean;
  variant?: "panel" | "card";
  onSourcesChanged?: () => void;
}) {
  const t = useT();
  const manager = useLinkedFolders(scope, onSourcesChanged);
  const [serverPickerOpen, setServerPickerOpen] = useState(false);
  const canLink = manager.desktopSupported || manager.serverFolders.length > 0;

  function addFolder() {
    if (manager.desktopSupported) void manager.link();
    else setServerPickerOpen(true);
  }

  const serverPicker = (
    <Dialog open={serverPickerOpen} onOpenChange={setServerPickerOpen}>
      <DialogContent className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{t("ragUi.sourceFolders.linkServerFolder")}</DialogTitle>
          <DialogDescription>{t("ragUi.sourceFolders.chooseServerFolderDescription")}</DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {manager.serverFolders.map((folder) => (
            <li key={folder.id}>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                disabled={manager.mutating}
                onClick={() => {
                  setServerPickerOpen(false);
                  void manager.link(folder.id);
                }}
              >
                <HugeiconsIcon icon={FolderSyncIcon} strokeWidth={1.75} className="size-4 shrink-0" />
                <span className="truncate">{folder.displayName}</span>
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
  const [removeIndexFolder, setRemoveIndexFolder] = useState<{
    id: string;
    name: string;
  } | null>(null);

  function runningJob(folderId: string): FolderSyncJob | undefined {
    const job = manager.jobs[folderId];
    return job?.status === "pending" || job?.status === "running"
      ? job
      : undefined;
  }

  function folderMenu(folder: (typeof manager.folders)[number], running: boolean) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild={true}>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="shrink-0 rounded-full"
            aria-label={t("ragUi.sourceFolders.folderActions", { name: folder.displayName })}
          >
            {running ? (
              <Spinner className="size-3.5" />
            ) : (
              <HugeiconsIcon icon={MoreHorizontalIcon} className="size-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            disabled={running}
            onSelect={() => void manager.sync(folder.id)}
          >
            <HugeiconsIcon icon={FolderSyncIcon} strokeWidth={1.75} className="size-3.5" /> {t("ragUi.sourceFolders.syncChanges")}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={running}
            onSelect={() => void manager.rebuild(folder.id)}
          >
            <RefreshGlyph className="size-3.5" /> {t("ragUi.sourceFolders.rebuildIndex")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => void manager.remove(folder.id, false)}
          >
            {t("ragUi.sourceFolders.unlinkKeepIndexed")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() =>
              setRemoveIndexFolder({
                id: folder.id,
                name: folder.displayName,
              })
            }
          >
            {t("ragUi.sourceFolders.unlinkRemoveIndexed")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const removeIndexConfirm = (
    <AlertDialog
      open={removeIndexFolder !== null}
      onOpenChange={(open) => {
        if (!open) setRemoveIndexFolder(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("ragUi.sourceFolders.confirmUnlinkTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("ragUi.sourceFolders.confirmUnlinkDescription", {
              name: removeIndexFolder?.name ?? "",
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              const folder = removeIndexFolder;
              setRemoveIndexFolder(null);
              if (folder) void manager.remove(folder.id, true);
            }}
          >
            {t("ragUi.sourceFolders.confirmUnlinkAction")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (variant === "card") {
    const rowClass = FOLDER_ROW_CLASS;
    return (
      <section className="flex min-w-0 flex-col gap-2">
        <div className={FOLDER_CARD_CLASS}>
          {manager.loading && manager.folders.length === 0 ? (
            <div className={cn(rowClass, "text-ui-13 text-muted-foreground")}>
              <Spinner className="size-4 shrink-0" />
              <span>{t("ragUi.sourceFolders.loadingFolders")}</span>
            </div>
          ) : (
            manager.folders.map((folder) => {
              const job = manager.jobs[folder.id];
              const running = runningJob(folder.id) !== undefined;
              const failed =
                folder.status === "error" || job?.status === "failed";
              const detail = running
                ? jobSummary(job as FolderSyncJob, t)
                : failed
                  ? (job?.status === "failed" ? job.error : folder.error) ||
                    t("ragUi.sourceFolders.syncFailed")
                  : null;
              return (
                <div
                  key={folder.id}
                  className={rowClass}
                  title={
                    folder.lastSyncedAt
                      ? `${folder.displayName}: ${t("ragUi.sourceFolders.lastSynced", { time: new Date(folder.lastSyncedAt).toLocaleString() })}`
                      : `${folder.displayName}: ${t("ragUi.sourceFolders.indexedDocuments", { count: folder.documentCount ?? 0 })}`
                  }
                >
                  <HugeiconsIcon
                    icon={FolderSyncIcon}
                    strokeWidth={1.75}
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className="block truncate text-sm"
                      title={folder.displayName}
                    >
                      {folder.displayName}
                    </span>
                    {detail ? (
                      <p
                        className={cn(
                          "truncate text-ui-11 text-muted-foreground",
                          failed && "text-destructive",
                        )}
                        title={running && !failed ? folderSyncHelp() : detail}
                      >
                        {detail}
                      </p>
                    ) : null}
                    {running ? (
                      <Progress
                        value={jobPercent(job) ?? 0}
                        aria-label={t("ragUi.sourceFolders.syncProgress", { name: folder.displayName })}
                        className="mt-1.5 h-1"
                      />
                    ) : (
                      <FolderReport folder={folder} />
                    )}
                  </div>
                  {folderMenu(folder, running)}
                </div>
              );
            })
          )}
          {scope ? (
            <button
              type="button"
              disabled={!canLink || manager.mutating}
              onClick={addFolder}
              // The title is the tooltip saying why it is disabled, which would otherwise be read as the name.
              aria-label={t("ragUi.sourceFolders.addFolder")}
              title={
                canLink
                  ? manager.desktopSupported ? t("ragUi.sourceFolders.chooseLocalFolder") : t("ragUi.sourceFolders.chooseServerFolder")
                  : sourceFolderUnavailableMessage(isTauri)
              }
              className={cn(
                rowClass,
                "w-full cursor-pointer py-3 text-left text-sm transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent",
              )}
            >
              {manager.mutating ? (
                <Spinner className="size-4 shrink-0" />
              ) : (
                <HugeiconsIcon
                  icon={FolderAddIcon}
                  strokeWidth={1.75}
                  className="size-4 shrink-0 text-muted-foreground"
                />
              )}
              <span>{t("ragUi.sourceFolders.addFolder")}</span>
            </button>
          ) : null}
        </div>
        {!canLink ? (
          <p className="px-1 text-ui-11 text-muted-foreground">
            {sourceFolderUnavailableMessage(isTauri)} {t("ragUi.sourceFolders.existingFoldersKeepSyncing")}
          </p>
        ) : null}
        {removeIndexConfirm}
        {serverPicker}
      </section>
    );
  }

  return (
    <section className={cn("flex min-w-0 flex-col gap-3", compact && "gap-2")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">
            {t("chatWorkspace.sourceFolders")}
          </h3>
          <p className="text-xs leading-snug text-muted-foreground">
            {canLink
              ? sourceFolderDescription()
              : `${sourceFolderUnavailableMessage(isTauri)} ${t("ragUi.sourceFolders.existingFoldersKeepSyncing")}`}
          </p>
        </div>
        {scope ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-[var(--ui-title-cap-inset)] shrink-0"
            disabled={!canLink || manager.mutating}
            onClick={addFolder}
            title={
              canLink
                ? manager.desktopSupported ? t("ragUi.sourceFolders.chooseLocalFolder") : t("ragUi.sourceFolders.chooseServerFolder")
                : sourceFolderUnavailableMessage(isTauri)
            }
          >
            {manager.mutating ? (
              <Spinner className="size-3.5" />
            ) : (
              <HugeiconsIcon icon={FolderAddIcon} strokeWidth={1.75} className="size-3.5" />
            )}
            {t("ragUi.sourceFolders.addFolder")}
          </Button>
        ) : null}
      </div>

      {manager.loading && manager.folders.length === 0 ? (
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      ) : manager.folders.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-5 text-center text-xs text-muted-foreground">
          {/* The unscoped list has no Add: a folder is linked to one project or knowledge base. */}
          {scope
            ? t("ragUi.sourceFolders.noFolders")
            : t("ragUi.sourceFolders.noFoldersAnywhere")}
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {manager.folders.map((folder) => {
            const job = manager.jobs[folder.id];
            const running =
              job?.status === "pending" || job?.status === "running";
            const progress = jobPercent(job);
            return (
              <li
                key={folder.id}
                className="flex min-w-0 items-start gap-3 rounded-lg border border-border/70 bg-background px-3 py-2.5"
              >
                <HugeiconsIcon icon={FolderSyncIcon} strokeWidth={1.75} className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="truncate text-sm font-medium"
                      title={folder.displayName}
                    >
                      {folder.displayName}
                    </span>
                    {scope ? null : (
                      <span
                        className="max-w-48 shrink truncate text-ui-11 text-muted-foreground"
                        title={
                          folder.scopeName ||
                          `${t(folder.scopeType === "knowledge_base" ? "ragUi.sourceFolders.scopeKnowledgeBase" : "ragUi.sourceFolders.scopeProject")} ${folder.scopeId}`
                        }
                      >
                        {folder.scopeName ||
                          `${t(folder.scopeType === "knowledge_base" ? "ragUi.sourceFolders.scopeKnowledgeBase" : "ragUi.sourceFolders.scopeProject")} ${folder.scopeId}`}
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "text-ui-11 text-muted-foreground",
                      (folder.status === "error" || job?.status === "failed") &&
                        "text-destructive",
                    )}
                    title={running ? folderSyncHelp() : undefined}
                  >
                    {job
                      ? jobSummary(job, t)
                      : folder.error ||
                        (folder.lastSyncedAt
                          ? t("ragUi.sourceFolders.lastSynced", { time: new Date(folder.lastSyncedAt).toLocaleString() })
                          : t("ragUi.sourceFolders.indexedDocuments", { count: folder.documentCount ?? 0 }))}
                  </p>
                  {running ? (
                    <Progress
                      value={progress ?? 0}
                      aria-label={t("ragUi.sourceFolders.syncProgress", { name: folder.displayName })}
                      className="mt-2 h-1.5"
                    />
                  ) : (
                    <FolderReport folder={folder} />
                  )}
                </div>
                {folderMenu(folder, running)}
              </li>
            );
          })}
        </ul>
      )}
      {removeIndexConfirm}
      {serverPicker}
    </section>
  );
}
