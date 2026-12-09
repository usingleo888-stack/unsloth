// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// What the app knows about one connected model, read via the same resolvers as the composer chips.

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { modelCatalogVersion, subscribeModelCatalog } from "@/features/chat";
import type { ProviderApiType } from "@/features/chat/api/providers-api";
// eslint-disable-next-line no-restricted-imports -- Connection contract has no React dependencies.
import type { CustomReasoningConfig } from "@/features/chat/custom-reasoning";
// eslint-disable-next-line no-restricted-imports -- Avoid the chat barrel's React exports.
import { resolveModelCatalogEntry } from "@/features/chat/model-catalog";
// eslint-disable-next-line no-restricted-imports -- Avoid the chat barrel's React exports.
import {
  externalReasoningTakesEffort,
  getExternalReasoningCapabilities,
  getPublishedExternalMaxOutputTokens,
} from "@/features/chat/provider-capabilities";
import { type TranslationKey, useT } from "@/i18n";
import { type ReactNode, useSyncExternalStore } from "react";
import { connectedModelMarks } from "./connected-model-meta";

const MODALITY_LABELS: Record<string, TranslationKey> = {
  text: "chatPicker.connectedModelInfo.modalities.text",
  image: "chatPicker.connectedModelInfo.modalities.images",
  audio: "chatPicker.connectedModelInfo.modalities.audio",
  video: "chatPicker.connectedModelInfo.modalities.video",
  pdf: "chatPicker.connectedModelInfo.modalities.pdf",
};

function tokens(count: number, t: ReturnType<typeof useT>): string {
  return t("chatPicker.connectedModelInfo.tokens", {
    count: count.toLocaleString(),
  });
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right text-xs text-foreground">
        {children}
      </span>
    </div>
  );
}

function Unset({ children }: { children: string }) {
  return <span className="text-muted-foreground">{children}</span>;
}

export function ConnectedModelInfoDialog({
  open,
  onOpenChange,
  modelId,
  displayName,
  providerName,
  providerType,
  apiType,
  baseUrl,
  isReasoningProvider,
  reasoningConfig,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modelId: string;
  displayName: string;
  providerName: string;
  providerType: string;
  apiType?: ProviderApiType;
  baseUrl?: string | null;
  /** A vLLM connection flagged as serving a reasoning model: the only signal a self-host gives. */
  isReasoningProvider?: boolean;
  reasoningConfig?: CustomReasoningConfig;
}) {
  const t = useT();
  // The catalogue can land after this renders.
  useSyncExternalStore(subscribeModelCatalog, modelCatalogVersion);
  const entry = resolveModelCatalogEntry(providerType, modelId);
  const marks = connectedModelMarks({
    providerType,
    modelId,
    baseUrl,
    apiType,
  });
  const reasoning = getExternalReasoningCapabilities(providerType, modelId, {
    isReasoningProvider,
    reasoningConfig,
    baseUrl,
    apiType,
  });
  // "none" is the off switch, not a rung; list levels only where a level is sent.
  const takesEffort = externalReasoningTakesEffort(reasoning);
  const effortLevels = takesEffort
    ? reasoning.reasoningEffortLevels.filter((level) => level !== "none")
    : [];
  const publishedMaxOutput =
    getPublishedExternalMaxOutputTokens(providerType, modelId) ??
    entry?.maxOutputTokens ??
    null;

  const inputs = entry?.inputModalities?.length
    ? entry.inputModalities
        .map((modality) => {
          const key = MODALITY_LABELS[modality];
          return key ? t(key) : modality;
        })
        .join(" · ")
    : marks.vision
      ? t("chatPicker.connectedModelInfo.modalities.textAndImages")
      : t("chatPicker.connectedModelInfo.modalities.text");
  const generates = [
    marks.capabilities.imageGen
      ? t("chatPicker.connectedModelInfo.modalities.images")
      : null,
    marks.capabilities.videoGen
      ? t("chatPicker.connectedModelInfo.modalities.video")
      : null,
  ].filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{displayName}</DialogTitle>
        </DialogHeader>

        <div className="-mt-2 divide-y divide-border/50">
          <Field label={t("chatPicker.connectedModelInfo.modelId")}>
            {/* break-all, not break-words: an id has no spaces to break at. */}
            <span className="break-all font-mono">{modelId}</span>
          </Field>
          <Field label={t("chatPicker.connectedModelInfo.connection")}>
            {providerName}
          </Field>
          {baseUrl ? (
            <Field label={t("chatPicker.connectedModelInfo.endpoint")}>
              <span className="break-all font-mono">{baseUrl}</span>
            </Field>
          ) : null}
          <Field label={t("chatPicker.connectedModelInfo.accepts")}>
            {inputs}
          </Field>
          {generates.length > 0 ? (
            <Field label={t("chatPicker.connectedModelInfo.generates")}>
              {generates.join(" · ")}
            </Field>
          ) : null}
          <Field label={t("chatPicker.connectedModelInfo.contextWindow")}>
            {entry?.contextLength ? (
              <span className="tabular-nums">
                {tokens(entry.contextLength, t)}
              </span>
            ) : (
              <Unset>{t("chatPicker.connectedModelInfo.notPublished")}</Unset>
            )}
          </Field>
          <Field label={t("chatPicker.connectedModelInfo.maxOutput")}>
            {publishedMaxOutput ? (
              <span className="tabular-nums">
                {tokens(publishedMaxOutput, t)}
              </span>
            ) : (
              <Unset>
                {t("chatPicker.connectedModelInfo.followsConnection")}
              </Unset>
            )}
          </Field>
          <Field label={t("chatPicker.connectedModelInfo.reasoning")}>
            {reasoning.supportsReasoning ? (
              <>
                {effortLevels.length > 0
                  ? effortLevels.join(" · ")
                  : t("chatPicker.connectedModelInfo.supported")}
                {reasoning.reasoningAlwaysOn
                  ? t("chatPicker.connectedModelInfo.alwaysOn")
                  : null}
              </>
            ) : (
              <Unset>{t("chatPicker.connectedModelInfo.no")}</Unset>
            )}
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
