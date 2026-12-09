// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Badge } from "@/components/assistant-ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { FileEmpty02Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Folder02Icon } from "@/lib/folder-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useT } from "@/i18n";
import type { ReactElement, ReactNode } from "react";
import type { DocumentStatus } from "../types/rag";
import { runningPercent } from "./source-folder-copy";
import type { TranslationKey } from "@/i18n";

export const STAGE_LABELS: Record<string, TranslationKey> = {
  parsing: "ragUi.filesPanel.readingDocument",
  ocr: "ragUi.filesPanel.readingScannedPages",
  captioning: "ragUi.filesPanel.readingCharts",
  chunking: "ragUi.filesPanel.preparingText",
  embedding: "ragUi.filesPanel.indexingText",
  storing: "ragUi.filesPanel.savingDocument",
};

export function DocumentStatusChip({
  filename,
  status,
  progress,
  stage,
  error,
  onRemove,
  onOpen,
  openTrigger,
  onRetry,
  title,
  shared = false,
}: {
  filename: string;
  status: DocumentStatus;
  progress?: number | null;
  stage?: string | null;
  error?: string | null;
  onRemove?: () => void;
  /** Makes the name a button that opens the source. */
  onOpen?: () => void;
  /** Hands that button to a viewer that owns its own open state (e.g. a dialog trigger). */
  openTrigger?: (trigger: ReactElement) => ReactNode;
  onRetry?: () => void;
  /** Hover text; an error still wins. */
  title?: string;
  /** Indexed for the whole project rather than this one chat: swap the file
   * glyph for a folder so the two scopes are told apart at a glance. */
  shared?: boolean;
}) {
  const t = useT();
  const processing = status === "pending" || status === "running";
  const openable = status === "completed" && (onOpen || openTrigger);
  const stageLabel = stage ? STAGE_LABELS[stage] : undefined;
  const nameButton = openable ? (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("ragUi.filesPanel.previewFile", { name: filename })}
      className="truncate rounded-sm text-left underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {filename}
    </button>
  ) : null;
  return (
    <Badge
      variant="outline"
      size="sm"
      title={
        error ??
        title ??
        (processing && stageLabel
          ? `${filename} — ${t(stageLabel)}`
          : shared
            ? t("ragUi.filesPanel.sharedProjectFile", { name: filename })
            : filename)
      }
      className={cn(
        "rounded-full inline-flex items-center gap-1.5 max-w-[calc(16rem*var(--ui-space-scale,1))]",
        status === "failed" && "border-destructive/40 text-destructive",
      )}
    >
      <HugeiconsIcon
        icon={shared ? Folder02Icon : FileEmpty02Icon}
        strokeWidth={2}
        className="size-3 shrink-0"
      />
      {nameButton ? (
        openTrigger ? (
          openTrigger(nameButton)
        ) : (
          nameButton
        )
      ) : (
        <span className="truncate">{filename}</span>
      )}
      {status === "failed" && onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          aria-label={t("ragUi.filesPanel.retryFile", { name: filename })}
          className="shrink-0 text-ui-10 font-medium underline-offset-2 hover:underline"
        >
          {t("ragUi.filesPanel.retry")}
        </button>
      ) : null}
      {/* spinner while indexing, else close button */}
      {processing ? (
        <span className="flex shrink-0 items-center gap-1 text-ui-10 text-muted-foreground">
          {progress != null
            ? `${runningPercent(progress)}%`
            : null}
          <Spinner className="size-3.5" />
        </span>
      ) : onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("ragUi.filesPanel.removeFile", { name: filename })}
          className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
        </button>
      ) : null}
    </Badge>
  );
}
