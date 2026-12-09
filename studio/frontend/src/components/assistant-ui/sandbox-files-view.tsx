// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  Download01Icon,
  FileEmpty02Icon,
} from "@hugeicons/core-free-icons";
import { FolderOpenIcon } from "@/lib/folder-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { filesOpenInBrowser, openFileInBrowser, openHtmlInBrowser } from "@/features/browser";
import { formatBytes } from "@/features/hub";
import { isTauri } from "@/lib/api-base";
import { useT } from "@/i18n";
import { isDownloadCancelled } from "@/lib/native-files";
import { cn } from "@/lib/utils";

import { FileContextMenu, loadSandboxFile } from "./link-context-menu";
import { saveSandboxFile } from "./sandbox-download";
import type { SandboxFile } from "./sandbox-files";
import { revealSandbox } from "./sandbox-reveal";

function SandboxFileRow({
  sessionId,
  file,
}: {
  sessionId: string;
  file: SandboxFile;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  const save = useCallback(async () => {
    setBusy(true);
    try {
      await saveSandboxFile(sessionId, file.name);
    } catch (error) {
      if (!isDownloadCancelled(error)) {
        toast.error(t("assistantUi.sandboxFiles.saveFailed", { name: file.name }));
      }
    } finally {
      setBusy(false);
    }
  }, [file.name, sessionId, t]);

  const open = useCallback(async () => {
    if (!filesOpenInBrowser()) {
      await save();
      return;
    }
    try {
      const blob = await loadSandboxFile(sessionId, file.name);
      const shortName = file.name.slice(file.name.lastIndexOf("/") + 1);
      if (/\.html?$/i.test(file.name)) {
        openHtmlInBrowser({
          key: `sandbox:${sessionId}:${file.name}`,
          name: shortName,
          code: await blob.text(),
        });
        return;
      }
      const contentType = blob.type && blob.type !== "application/octet-stream" ? blob.type : undefined;
      openFileInBrowser({
        blob,
        name: shortName,
        contentType,
        key: `sandbox:${sessionId}:${file.name}`,
      });
    } catch {
      toast.error(t("assistantUi.sandboxFiles.openFailed", { name: file.name }));
    }
  }, [file.name, save, sessionId, t]);

  return (
    <FileContextMenu
      file={{
        name: file.name.slice(file.name.lastIndexOf("/") + 1),
        load: () => loadSandboxFile(sessionId, file.name),
        open: () => void open(),
        sandbox: { sessionId, file: file.name },
      }}
    >
      <span className="btn-fill flex items-center rounded-full text-xs text-foreground">
        <button
          type="button"
          onClick={() => void open()}
          title={t("assistantUi.sandboxFiles.openFile", { name: file.name })}
          className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-2 pr-1"
        >
          <HugeiconsIcon icon={FileEmpty02Icon} className="size-3.5 shrink-0" />
          <span className="truncate font-mono">{file.name}</span>
          {file.size != null && (
            <span className="text-muted-foreground">{formatBytes(file.size)}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          title={t("assistantUi.sandboxFiles.saveFile", { name: file.name })}
          aria-label={t("assistantUi.sandboxFiles.saveFile", { name: file.name })}
          className="grid place-items-center rounded-full py-1 pl-1 pr-2 text-muted-foreground hover:text-foreground disabled:opacity-60"
        >
          <HugeiconsIcon icon={Download01Icon} className="size-3.5 shrink-0" />
        </button>
      </span>
    </FileContextMenu>
  );
}

/** Opens the folder on desktop only: the backend opens the file manager. */
function SandboxFolderLabel({
  sessionId,
  label,
}: {
  sessionId: string;
  label: string;
}) {
  const t = useT();
  const open = useCallback(() => {
    revealSandbox(sessionId).catch(() => {
      toast.error(t("assistantUi.sandboxFiles.openFolderFailed"));
    });
  }, [sessionId, t]);

  if (!isTauri) {
    return (
      <span
        className="text-xs font-medium text-muted-foreground"
        title={t("assistantUi.sandboxFiles.desktopRequired")}
      >
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      title={t("assistantUi.sandboxFiles.openFolder")}
      className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      <HugeiconsIcon icon={FolderOpenIcon} className="size-3.5 shrink-0" />
      {label}
    </button>
  );
}

export function SandboxFiles({
  sessionId,
  files,
  className,
}: {
  sessionId: string;
  files: SandboxFile[];
  className?: string;
}) {
  const t = useT();
  if (!sessionId || files.length === 0) return null;
  return (
    // No divider: the row is outside the collapsible, so collapsed cards keep no stray rule.
    <div className={cn("mt-2", className)}>
      <SandboxFolderLabel
        sessionId={sessionId}
        label={
          files.length === 1
            ? t("assistantUi.sandboxFiles.oneFileCreated")
            : t("assistantUi.sandboxFiles.filesCreated")
        }
      />
      <div className="mt-1 flex flex-wrap gap-1.5">
        {files.map((file) => (
          <SandboxFileRow key={file.name} sessionId={sessionId} file={file} />
        ))}
      </div>
    </div>
  );
}
