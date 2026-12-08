// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"use client";

import { getLocale, type TranslationKey, useT } from "@/i18n";
import { useTimeFormat, withTimeFormat } from "@/lib/time-format";
import {
  Sheet,
  SheetCloseButton,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  customProviderDisplayName,
  parseExternalModelId,
  useChatPreferencesStore,
  useChatRuntimeStore,
  useExternalProvidersStore,
  formatMcpToolName,
  mcpServerFromProvenance,
  mcpToolFromProvenance,
} from "@/features/chat";
import { FIND_SKIP_ATTRIBUTE } from "@/features/find-in-page";
import { cn } from "@/lib/utils";
import { useMessage, useMessageTiming } from "@assistant-ui/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type FC, type ReactNode, useEffect, useState } from "react";

type ResponseDetailsMetadata = {
  modelId?: string;
  modelLabel?: string;
  responseModelId?: string;
  providerId?: string;
  providerName?: string;
  providerType?: string;
  startedAt?: number;
  finishedAt?: number;
  durationMs?: number;
  sessionId?: string | null;
  cancelId?: string;
  toolCalls?: string[];
  tools?: Record<string, boolean | undefined>;
};

type ContextUsageMetadata = {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  cachedTokens?: number;
  cacheWriteTokens?: number;
  modelId?: string;
};

type MessageCustomMetadata = {
  responseDetails?: ResponseDetailsMetadata;
  contextUsage?: ContextUsageMetadata;
  serverTimings?: Record<string, unknown>;
  reasoningDuration?: number;
};

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function formatNumber(value: number | undefined): string | null {
  return value == null ? null : value.toLocaleString();
}

function formatMs(value: number | undefined): string | null {
  if (value == null) return null;
  if (value < 1000) return `${Math.round(value)}ms`;
  return `${(value / 1000).toFixed(2)}s`;
}

function formatRate(value: number | undefined): string | null {
  if (value == null) return null;
  return `${value.toFixed(1)} tok/s`;
}

function withApprox(prefix: string, value: string | null): string | null {
  return value == null ? null : `${prefix}${value}`;
}

function formatDate(value: Date | number | string | undefined): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // dateStyle/timeStyle "medium" spelled out, since neither can be combined with timeZoneName.
  return new Intl.DateTimeFormat(
    getLocale(),
    withTimeFormat({
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      timeZoneName: "short",
    }),
  ).format(date);
}

const TOOL_CATEGORY_LABELS: Partial<Record<string, TranslationKey>> = {
  search: "common.search",
  fetch: "settings.composerUi.fetch",
  code: "settings.chat.menu.tools",
  images: "shell.navigation.images",
  mcp: "chatDetails.mcp",
  docs: "chatDetails.docs",
  artifacts: "chatDetails.canvas",
};

const TOOL_CALL_LABELS: Partial<Record<string, TranslationKey>> = {
  web_search: "common.search",
  web_fetch: "settings.composerUi.fetch",
  code_execution: "chatDetails.code",
  python: "chatDetails.python",
  terminal: "chatDetails.terminal",
  edit_file: "chatDetails.edit",
  image_generation: "shell.navigation.images",
  generate_image: "shell.navigation.images",
  generate_video: "chatDetails.video",
  search_knowledge_base: "chatDetails.docs",
  render_html: "chatDetails.canvas",
};

function uniqueValues(values: string[]): string[] {
  return Array.from(new Set(values));
}

function toolCategoryFromCall(toolName: string): string | null {
  const normalized = toolName.toLowerCase();
  if (normalized === "web_search") return "search";
  if (normalized === "web_fetch") return "fetch";
  if (
    normalized === "code_execution" ||
    normalized === "python" ||
    normalized === "terminal" ||
    normalized === "edit_file"
  ) {
    return "code";
  }
  if (
    normalized === "image_generation" ||
    normalized === "generate_image" ||
    normalized === "generate_video"
  ) {
    return "images";
  }
  if (normalized === "search_knowledge_base") return "docs";
  if (normalized === "render_html") return "artifacts";
  if (normalized.startsWith("mcp__")) return "mcp";
  return null;
}

function formatToolCallName(toolName: string, provenance: unknown, t: ReturnType<typeof useT>): string {
  const normalized = toolName.toLowerCase();
  const label = TOOL_CALL_LABELS[normalized];
  if (label) return t(label);
  const mcpLabel = formatMcpToolName(
    toolName,
    mcpServerFromProvenance(provenance),
    mcpToolFromProvenance(provenance),
  );
  if (mcpLabel) return `MCP: ${mcpLabel}`;
  // Malformed but still MCP: keep the prefix so the category check agrees.
  if (normalized.startsWith("mcp__")) return `MCP: ${toolName.slice(5)}`;
  return toolName
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function toolCallsFromContent(content: unknown): string[] {
  if (!Array.isArray(content)) return [];
  return uniqueValues(
    content
      .map((part) =>
        part && typeof part === "object" && "type" in part
          ? (part as { type?: unknown; toolName?: unknown })
          : null,
      )
      .filter(
        (part): part is { type: "tool-call"; toolName: string } =>
          part?.type === "tool-call" &&
          typeof part.toolName === "string" &&
          part.toolName.length > 0,
      )
      .map((part) => part.toolName),
  );
}

function mcpProvenanceFromContent(content: unknown): Map<string, unknown> {
  const provenance = new Map<string, unknown>();
  if (!Array.isArray(content)) return provenance;
  for (const part of content) {
    if (!part || typeof part !== "object") continue;
    const p = part as { type?: unknown; toolName?: unknown; provenance?: unknown };
    if (p.type !== "tool-call" || typeof p.toolName !== "string") continue;
    if (mcpServerFromProvenance(p.provenance)) {
      provenance.set(p.toolName, p.provenance);
    }
  }
  return provenance;
}

function enabledTools(
  tools: Record<string, boolean | undefined> | undefined,
  toolCalls: string[],
  t: ReturnType<typeof useT>,
): string | null {
  if (!tools && toolCalls.length === 0) return null;
  const activeKeys = new Set<string>();
  for (const key of Object.keys(TOOL_CATEGORY_LABELS)) {
    if (tools?.[key] === true) activeKeys.add(key);
  }
  for (const toolName of toolCalls) {
    const key = toolCategoryFromCall(toolName);
    if (key) activeKeys.add(key);
  }
  const active = Object.keys(TOOL_CATEGORY_LABELS)
    .filter((key) => activeKeys.has(key))
    .flatMap((key) => {
      const label = TOOL_CATEGORY_LABELS[key];
      return label ? [t(label)] : [];
    });
  return active.length > 0 ? active.join(", ") : t("chatDetails.none");
}

function calledTools(
  toolCalls: string[],
  mcpProvenance: Map<string, unknown>,
  t: ReturnType<typeof useT>,
): string | null {
  if (toolCalls.length === 0) return null;
  return uniqueValues(
    toolCalls.map((name) => formatToolCallName(name, mcpProvenance.get(name), t)),
  ).join(", ");
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg bg-muted/45 p-3">
      <h3 className="mb-2 font-heading text-foreground text-sm">{title}</h3>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: ReactNode | null | undefined;
  mono?: boolean;
}) {
  if (value == null || value === "") return null;
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-3 text-ui-13">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(
          "min-w-0 break-words text-right text-foreground",
          mono && "font-mono tabular-nums",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function useResponseModelDisplay() {
  const t = useT();
  const message = useMessage();
  const models = useChatRuntimeStore((s) => s.models);
  const providers = useExternalProvidersStore((s) => s.providers);

  const custom = (
    message.metadata as Record<string, unknown> | undefined
  )?.custom as MessageCustomMetadata | undefined;
  const responseDetails = custom?.responseDetails;
  const usage = custom?.contextUsage;
  const serverTimings = custom?.serverTimings;

  const recordedModelId =
    responseDetails?.responseModelId ??
    responseDetails?.modelId ??
    usage?.modelId;
  const parsedExternal = parseExternalModelId(recordedModelId);
  const provider = parsedExternal
    ? providers.find((candidate) => candidate.id === parsedExternal.providerId)
    : null;
  const modelSummary = models.find(
    (candidate) => candidate.id === recordedModelId,
  );
  const recordedModelLabel =
    responseDetails?.modelLabel ??
    responseDetails?.responseModelId ??
    parsedExternal?.modelId ??
    modelSummary?.name ??
    recordedModelId;
  const modelLabel = recordedModelLabel ?? t("chatDetails.notRecorded");
  const providerLabel =
    responseDetails?.providerName ??
    provider?.name ??
    (responseDetails?.providerType
      ? customProviderDisplayName(responseDetails.providerType)
      : parsedExternal
        ? customProviderDisplayName(provider?.providerType)
        : recordedModelId
          ? t("chatDetails.localModel")
          : null);

  return {
    message,
    custom,
    responseDetails,
    usage,
    serverTimings,
    modelLabel,
    recordedModelLabel,
    providerLabel,
  };
}

export const MessageResponseModelBadge: FC<{ className?: string }> = ({
  className,
}) => {
  const showResponseModel = useChatPreferencesStore(
    (state) => state.showResponseModel,
  );
  const { recordedModelLabel: modelLabel, providerLabel } = useResponseModelDisplay();

  if (!showResponseModel || !modelLabel) {
    return null;
  }

  return (
    <span
      // Hidden from find-in-page: this hover affordance is invisible until the message is hovered.
      {...{ [FIND_SKIP_ATTRIBUTE]: "" }}
      className={cn(
        "aui-response-model-badge pointer-events-none relative inline-flex min-h-5 max-w-full cursor-text select-text items-center text-muted-foreground/80 text-xs font-medium leading-5 opacity-0 transition-opacity duration-150 after:absolute after:inset-x-0 after:top-full after:h-1 after:content-[''] hover:opacity-100 group-hover/assistant-message:pointer-events-auto group-hover/assistant-message:opacity-100 group-focus-within/assistant-message:pointer-events-auto group-focus-within/assistant-message:opacity-100",
        className,
      )}
      title={providerLabel ? `${modelLabel} - ${providerLabel}` : modelLabel}
    >
      <span className="min-w-0 truncate align-middle">{modelLabel}</span>
    </span>
  );
};

export const MessageResponseDetailsSheet: FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ open, onOpenChange }) => {
  const [mounted, setMounted] = useState(open);
  useTimeFormat();
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setMounted(false), 500);
    return () => window.clearTimeout(timer);
  }, [open]);
  if (!mounted && !open) return null;
  return (
    <MessageResponseDetailsSheetContent
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};

const MessageResponseDetailsSheetContent: FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ open, onOpenChange }) => {
  const t = useT();
  const timing = useMessageTiming();
  const {
    message,
    responseDetails,
    usage,
    serverTimings,
    modelLabel,
    recordedModelLabel,
    providerLabel,
  } = useResponseModelDisplay();
  const promptTokens =
    usage?.promptTokens ?? asNumber(serverTimings?.prompt_n);
  const completionTokens =
    usage?.completionTokens ??
    timing?.tokenCount ??
    asNumber(serverTimings?.predicted_n);
  const totalTokens =
    usage?.totalTokens ??
    (promptTokens != null && completionTokens != null
      ? promptTokens + completionTokens
      : undefined);
  const promptRate = asNumber(serverTimings?.prompt_per_second);
  const promptSpeed =
    (asNumber(serverTimings?.prompt_n) ?? 0) > 1 && (promptRate ?? 0) > 0
      ? promptRate
      : undefined;
  // Studio-measured provider prompt time is time to first token, network included.
  const approx = serverTimings?.source === "studio" ? "~" : "";
  const totalTime =
    responseDetails?.durationMs ?? timing?.totalStreamTime ?? undefined;
  const summaryLabel =
    !recordedModelLabel ? t("chatDetails.modelNotRecorded") : t("chatDetails.modelUsed", { model: modelLabel });
  const messageToolCalls = toolCallsFromContent(message.content);
  const mcpProvenance = mcpProvenanceFromContent(message.content);
  const toolCalls =
    responseDetails?.toolCalls && responseDetails.toolCalls.length > 0
      ? responseDetails.toolCalls
      : messageToolCalls;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[min(calc(28rem*var(--ui-space-scale,1)),100vw)] p-0 sm:max-w-[calc(28rem*var(--ui-space-scale,1))]"
        showCloseButton={false}
      >
        <SheetHeader className="border-b p-4">
          <div className="relative">
            <SheetTitle className="flex items-center gap-2 pr-10 font-heading text-base">
              <HugeiconsIcon
                icon={InformationCircleIcon}
                strokeWidth={1.75}
                className="size-icon text-chat-icon-fg"
              />
              {t("chatDetails.responseDetails")}
            </SheetTitle>
            <SheetCloseButton className="absolute top-1/2 right-0 -translate-y-1/2" />
          </div>
          <SheetDescription className="sr-only">
            {t("chatDetails.responseDetailsDescription")}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="min-w-0 rounded-lg border border-border/70 bg-card p-3">
            <p className="min-w-0 break-words font-heading text-foreground text-sm">
              {summaryLabel}
            </p>
            {providerLabel ? (
              <p className="mt-1 min-w-0 break-words text-muted-foreground text-xs">
                {providerLabel}
              </p>
            ) : null}
          </div>

          <DetailSection title={t("chatDetails.response")}>
            <DetailRow label={t("settings.connectionUi.model")} value={modelLabel} />
            <DetailRow
              label={t("chatDetails.requestedModel")}
              value={
                responseDetails?.modelId &&
                responseDetails.modelId !== responseDetails.responseModelId
                  ? responseDetails.modelId
                  : null
              }
            />
            <DetailRow label={t("chatRunSettings.provider")} value={providerLabel} />
            <DetailRow label={t("chatDetails.messageId")} value={message.id} mono={true} />
            <DetailRow label={t("chatDetails.created")} value={formatDate(message.createdAt)} />
            <DetailRow
              label={t("chatDetails.started")}
              value={formatDate(responseDetails?.startedAt)}
            />
            <DetailRow
              label={t("chatDetails.finished")}
              value={formatDate(responseDetails?.finishedAt)}
            />
          </DetailSection>

          <DetailSection title={t("chatDetails.tokens")}>
            <DetailRow label={t("chatDetails.prompt")} value={formatNumber(promptTokens)} mono />
            <DetailRow
              label={t("chatDetails.output")}
              value={formatNumber(completionTokens)}
              mono
            />
            <DetailRow label={t("chatDetails.total")} value={formatNumber(totalTokens)} mono />
            <DetailRow
              label={t("chatDetails.cacheHits")}
              value={formatNumber(
                usage?.cachedTokens ?? asNumber(serverTimings?.cache_n),
              )}
              mono
            />
            <DetailRow
              label={t("chatDetails.cacheWrites")}
              value={formatNumber(usage?.cacheWriteTokens)}
              mono
            />
          </DetailSection>

          <DetailSection title={t("chatDetails.timing")}>
            <DetailRow label={t("chatDetails.total")} value={formatMs(totalTime)} mono />
            <DetailRow
              label={t("chatDetails.firstToken")}
              value={formatMs(timing?.firstTokenTime)}
              mono
            />
            <DetailRow
              label={t("chatDetails.promptEval")}
              value={withApprox(approx, formatMs(asNumber(serverTimings?.prompt_ms)))}
              mono
            />
            <DetailRow
              label={t("chatDetails.promptSpeed")}
              value={formatRate(promptSpeed)}
              mono
            />
            <DetailRow
              label={t("chatDetails.generation")}
              value={formatMs(asNumber(serverTimings?.predicted_ms))}
              mono
            />
            <DetailRow
              label={t("chatDetails.speed")}
              value={formatRate(
                asNumber(serverTimings?.predicted_per_second) ??
                  timing?.tokensPerSecond,
              )}
              mono
            />
            <DetailRow
              label={t("chatDetails.chunks")}
              value={formatNumber(timing?.totalChunks)}
              mono
            />
            <DetailRow
              label={t("chatDetails.toolCalls")}
              value={formatNumber(timing?.toolCallCount)}
              mono
            />
          </DetailSection>

          <DetailSection title={"settings.chat.menu.tools"}>
            <DetailRow
              label={t("chatDetails.enabled")}
              value={enabledTools(responseDetails?.tools, toolCalls, t)}
            />
            <DetailRow label={t("chatDetails.called")} value={calledTools(toolCalls, mcpProvenance, t)} />
            <DetailRow
              label={t("chatDetails.confirmation")}
              value={
                responseDetails?.tools?.confirmToolCalls === true
                  ? t("chatDetails.on")
                  : responseDetails?.tools?.confirmToolCalls === false
                    ? t("settings.networkAccess.off")
                    : null
              }
            />
            <DetailRow
              label={t("chatDetails.bypass")}
              value={
                responseDetails?.tools?.bypassPermissions === true
                  ? t("chatDetails.on")
                  : responseDetails?.tools?.bypassPermissions === false
                    ? t("settings.networkAccess.off")
                    : null
              }
            />
            <DetailRow label={t("chatDetails.session")} value={responseDetails?.sessionId} mono />
            <DetailRow label={t("chatDetails.runId")} value={responseDetails?.cancelId} mono />
          </DetailSection>
        </div>
      </SheetContent>
    </Sheet>
  );
};
