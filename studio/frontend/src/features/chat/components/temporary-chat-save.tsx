// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT, translate } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { copyToClipboard } from "@/lib/copy-to-clipboard";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useAui, useAuiState } from "@assistant-ui/react";
import { BookmarkIcon, TrashIcon } from "@/lib/hugeicons-derived";
import {
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Copy01Icon } from "@/lib/copy-icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { useEffect, useId, useState } from "react";
import { create } from "zustand";
import { persistTemporaryThread } from "../runtime-provider";
import { useChatRuntimeStore } from "../stores/chat-runtime-store";
import { usePromptQueueUI } from "../stores/prompt-queue-ui-store";
import { isThreadIncognito } from "../utils/chat-history-storage";
import {
  buildConversationMarkdown,
  contentBlocksToMarkdownBlocks,
  renderConversationBlocks,
} from "../utils/conversation-markdown";
import { CHAT_MENU, CHAT_MENU_TRIGGER } from "./chat-header-menu";

export const SKIP_SAVE_TEMPORARY_CONFIRM_KEY = "unsloth_chat_skip_save_temporary_confirm";

function skipConfirm(): boolean {
  try {
    return localStorage.getItem(SKIP_SAVE_TEMPORARY_CONFIRM_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberSkipConfirm(): void {
  try {
    localStorage.setItem(SKIP_SAVE_TEMPORARY_CONFIRM_KEY, "1");
  } catch {
    // Private mode: the popup just keeps showing.
  }
}

type SaveTarget = {
  hasMessages: boolean;
  running: boolean;
  queued: boolean;
  save: () => Promise<void>;
  markdown: () => string;
};

const useSaveTarget = create<{ target: SaveTarget | null }>(() => ({ target: null }));

export function TemporaryChatSaveBridge() {
  const aui = useAui();
  const incognito = useChatRuntimeStore((s) => s.incognito);
  const remoteId = useAuiState(({ threadListItem }) => threadListItem.remoteId);
  const hasMessages = useAuiState(({ thread }) => thread.messages.length > 0);
  const running = useAuiState(({ thread }) => thread.isRunning);
  // A queue keeps its temporary tag, so leaving a saved chat would still discard it.
  const queued = usePromptQueueUI((s) =>
    Object.values(s.byThreadId).some((entry) => entry.temporary),
  );

  useEffect(() => {
    if (!incognito) return;
    useSaveTarget.setState({
      target: {
        hasMessages: hasMessages && Boolean(remoteId),
        running,
        queued,
        save: async () => {
          const threadId = aui.threadListItem().getState().remoteId;
          if (!threadId || !isThreadIncognito(threadId)) return;
          await persistTemporaryThread({
            threadId,
            modelType: "base",
            messages: aui.thread().export().messages,
          });
          useChatRuntimeStore.getState().setIncognito(false);
          aui.threadListItem().generateTitle();
        },
        markdown: () =>
          buildConversationMarkdown(
            aui
              .thread()
              .getState()
              .messages.map((message) => ({
                role: message.role,
                content: renderConversationBlocks(
                  contentBlocksToMarkdownBlocks(message.content),
                ),
              })),
          ),
      },
    });
    return () => useSaveTarget.setState({ target: null });
  }, [aui, incognito, remoteId, hasMessages, running, queued]);

  return null;
}

async function copyMarkdown(markdown: string): Promise<void> {
  if (!markdown) {
    toast.info(translate("chatWorkspace.noExportableContent"));
    return;
  }
  if (await copyToClipboard(markdown)) toast.success(translate("chatWorkspace.chatCopiedMarkdown"));
  else toast.error(translate("chatWorkspace.chatCopyFailed"));
}

export function SaveTemporaryChatMenu({
  className,
  onDiscard,
}: {
  className?: string;
  onDiscard: () => void;
}) {
  const t = useT();
  const target = useSaveTarget((s) => s.target);
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [saving, setSaving] = useState(false);
  const checkboxId = useId();

  if (!target) return null;
  const canSave =
    target.hasMessages && !target.running && !target.queued && !saving;
  const label = t("chatWorkspace.saveChatToHistory");

  const save = async () => {
    setSaving(true);
    try {
      await target.save();
      if (dontShowAgain) rememberSkipConfirm();
      setOpen(false);
      toast.success(t("chatWorkspace.savedChatToHistory"));
    } catch (error) {
      toast.error(t("chatWorkspace.saveChatFailed"), {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {target.hasMessages ? (
        <DropdownMenu>
          <Tooltip>
            <TooltipPrimitive.Trigger asChild={true}>
              <DropdownMenuTrigger asChild={true}>
                <button
                  type="button"
                  className={cn(CHAT_MENU_TRIGGER, className)}
                  aria-label={t("shell.aria.chatOptions")}
                >
                  <HugeiconsIcon
                    icon={MoreHorizontalIcon}
                    strokeWidth={1.75}
                    className="size-icon"
                  />
                </button>
              </DropdownMenuTrigger>
            </TooltipPrimitive.Trigger>
            <TooltipContent
              side="bottom"
              sideOffset={6}
              className="tooltip-compact"
            >
              {t("shell.aria.chatOptions")}
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            align="end"
            sideOffset={6}
            className={cn(CHAT_MENU, "w-56")}
          >
            {canSave ? (
              <DropdownMenuItem
                onSelect={() => {
                  if (skipConfirm()) void save();
                  else setOpen(true);
                }}
              >
                <HugeiconsIcon
                  icon={BookmarkIcon}
                  strokeWidth={1.75}
                  className="size-icon"
                />
                {label}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              onSelect={() => void copyMarkdown(target.markdown())}
            >
              <HugeiconsIcon
                icon={Copy01Icon}
                strokeWidth={1.75}
                className="size-icon"
              />
              {t("chatWorkspace.copyMarkdown")}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="mx-3" />
            <DropdownMenuItem variant="destructive" onSelect={onDiscard}>
              <HugeiconsIcon
                icon={TrashIcon}
                strokeWidth={1.75}
                className="size-icon"
              />
              {t("common.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!saving) setOpen(next);
          if (!next) setDontShowAgain(false);
        }}
      >
        <DialogContent
          className="corner-squircle dialog-soft-surface sm:max-w-md"
          showCloseButton={!saving}
        >
          <DialogHeader className="gap-3">
            <DialogTitle className="flex items-center gap-2">
              <HugeiconsIcon
                icon={BookmarkIcon}
                strokeWidth={2}
                className="text-foreground/80 size-4.5 shrink-0"
              />
              {t("chatWorkspace.confirmSaveTemporary")}
            </DialogTitle>
            <DialogDescription>
              {t("chatWorkspace.confirmSaveTemporaryDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap items-center gap-2 sm:justify-between">
            <label
              htmlFor={checkboxId}
              className="text-muted-foreground flex cursor-pointer items-center gap-2 text-sm"
            >
              <Checkbox
                id={checkboxId}
                checked={dontShowAgain}
                onCheckedChange={(checked) =>
                  setDontShowAgain(checked === true)
                }
                disabled={saving}
              />
              {t("chatWorkspace.dontShowAgain")}
            </label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                {t("chatWorkspace.keepTemporary")}
              </Button>
              <Button
                type="button"
                onClick={() => void save()}
                disabled={saving}
              >
                {saving ? t("chatWorkspace.saving") : t("chatWorkspace.saveChat")}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
