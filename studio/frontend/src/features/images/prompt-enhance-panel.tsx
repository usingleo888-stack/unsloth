// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { Cancel01Icon, SparklesIcon, Download01Icon } from "@hugeicons/core-free-icons";
import { Copy01Icon } from "@/lib/copy-icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useIsAccountOwner } from "@/features/auth/account-session";
import { formatBytes, getHfToken, hfApiToken } from "@/features/hub";
import { copyToClipboard } from "@/lib/copy-to-clipboard";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

import {
  cancelPromptUpsamplerDownload,
  getPromptUpsamplerStatus,
  previewEnhancedPrompt,
  releasePromptUpsampler,
  startPromptUpsamplerDownload,
  warmPromptUpsampler,
} from "./prompt-upsampler-api";
import {
  enhancePromptHint,
  type PromptUpsamplerPreviewRequest,
  type PromptUpsamplerStatus,
  upsamplerDownloadBytes,
  upsamplerNeedsDownload,
  upsamplerServesEarlierQuant,
  clearPreviewDigests,
  previewSignature,
  upsamplerDownloadFraction,
  shouldWarmUpsampler,
  WARM_RETRY_DELAY_MS,
  WARM_RETRY_LIMIT,
  WARM_RETRY_OUTCOMES,
} from "./lib/prompt-enhance";

/** Upsampler status, polled every second while a download runs and once otherwise. */
function usePromptUpsamplerStatus(active: boolean, family?: string | null) {
  const [status, setStatus] = useState<PromptUpsamplerStatus | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const downloading = status?.download.downloading === true;
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    getPromptUpsamplerStatus(controller.signal, family)
      .then(setStatus)
      .catch(() => {});
    return () => controller.abort();
  }, [active, tick, family]);
  useEffect(() => {
    if (!active || !downloading) return;
    const id = window.setInterval(refresh, 1000);
    return () => window.clearInterval(id);
  }, [active, downloading, refresh]);
  return { status, refresh };
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const localize = useT();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="h-7 gap-1 px-2 text-xs"
      aria-label={label}
      onClick={() => {
        void copyToClipboard(text).then((ok) =>
          ok ? toast.success(localize("imagesPage.copied")) : toast.error(localize("imagesPage.couldNotCopy")),
        );
      }}
    >
      <HugeiconsIcon icon={Copy01Icon} className="size-3.5" />
      {localize("imagesPage.copy")}
    </Button>
  );
}

function UpsamplerDownloadNotice({
  status,
  family,
  onChanged,
}: {
  status: PromptUpsamplerStatus;
  family?: string | null;
  onChanged: () => void;
}) {
  const t = useT();
  const localize = useT();
  const [busy, setBusy] = useState(false);
  // The download and cancel routes are owner-only; a managed account is told who can fetch it instead.
  const owner = useIsAccountOwner();
  const { download } = status;
  const fraction = upsamplerDownloadFraction(download);
  const downloadBytes = upsamplerDownloadBytes(status);
  const size = downloadBytes > 0 ? formatBytes(downloadBytes) : null;
  const start = async () => {
    setBusy(true);
    try {
      await startPromptUpsamplerDownload(hfApiToken(getHfToken()), family);
    } catch (err) {
      toast.error(localize("imagesPage.couldNotDownloadThePromptUpsampler"), {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
      onChanged();
    }
  };
  const cancel = async () => {
    try {
      await cancelPromptUpsamplerDownload(family);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : localize("imagesPage.couldNotCancelTheDownload"));
    } finally {
      onChanged();
    }
  };
  return (
    <div
      data-testid="prompt-upsampler-download"
      className="flex flex-col gap-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-2 text-ui-11"
    >
      {download.downloading ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">
              {download.bytes_total
                ? localize("imagesPage.downloadingPromptUpsamplerOf", { value1: formatBytes(download.bytes_done ?? 0), value2: formatBytes(download.bytes_total) })
                : localize("imagesPage.downloadingPromptUpsampler")}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn("h-6 gap-1 px-1.5 text-xs", !owner && "hidden")}
              onClick={() => void cancel()}
            >
              <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
              {localize("imagesPage.cancel")}
            </Button>
          </div>
          <Progress
            className="h-1.5"
            value={fraction === null ? undefined : fraction * 100}
            indeterminate={fraction === null}
          />
        </>
      ) : (
        <>
          <span className="text-muted-foreground">
            {upsamplerServesEarlierQuant(status)
              ? localize("imagesPage.promptsAreEnhancedWithAnEarlier", { value1: status.filename, value2: status.mmproj_downloaded ? "" : localize("imagesPage.editsFromTheTextAlone"), value3: size ? ` (${size})` : "" })
              : status.downloaded
              ? localize("imagesPage.thePromptUpsamplerSVisionProjector", { value1: size ? ` (${size})` : "" })
              : localize("imagesPage.thePromptUpsamplerIsNotDownloaded", { value1: size ? ` (${size})` : "" })}
          </span>
          {download.error && !download.cancelled ? (
            <span className="text-destructive">{download.error}</span>
          ) : null}
          {owner ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="gap-1.5 self-start text-xs"
              disabled={busy}
              onClick={() => void start()}
            >
              {busy ? <Spinner className="size-3.5" /> : <HugeiconsIcon icon={Download01Icon} className="size-3.5" />}
              {size ? localize("imagesPage.download2", { value1: size }) : t("imagesPage.download")}
            </Button>
          ) : (
            <span className="text-muted-foreground">{localize("imagesPage.askTheOwnerOfThisUnsloth")}</span>
          )}
        </>
      )}
    </div>
  );
}

/** The Enhance prompt toggle, the download notice, and the preview panel. Rendered only for a supporting family. */
export function EnhancePromptControls({
  enabled,
  onEnabledChange,
  modelKey,
  family,
  prompt,
  previewRequest,
  onUseCaption,
}: {
  enabled: boolean;
  /** The loaded family: MiniMax-H3-Image has its own enhancer model, status and download. */
  family?: string | null;
  /** The resident model and its load; a switch or reload warms the upsampler for it. */
  modelKey: string;
  onEnabledChange: (on: boolean) => void;
  prompt: string;
  /** The preview body for the current form (prompt, reference images, variant). */
  previewRequest: () => PromptUpsamplerPreviewRequest;
  /** Put the caption in the prompt box and turn enhancement off. */
  onUseCaption: (caption: string) => void;
}) {
  const t = useT();
  const localize = useT();
  const { status, refresh } = usePromptUpsamplerStatus(true, family);
  // Re-read once a download ends, so the notice clears without a reload.
  const wasDownloading = useRef(false);
  useEffect(() => {
    const now = status?.download.downloading === true;
    if (wasDownloading.current && !now) refresh();
    wasDownloading.current = now;
  }, [status?.download.downloading, refresh]);

  // Start the upsampler while Enhance is on, so the first enhanced run does not wait ~20 s for it. A decline that
  // clears on its own (a render, a load) is asked again a few times.
  const warm = shouldWarmUpsampler(enabled, status);
  useEffect(() => {
    if (!warm) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let attempts = 0;
    const attempt = () => {
      warmPromptUpsampler(controller.signal)
        .then((outcome) => {
          if (controller.signal.aborted || !WARM_RETRY_OUTCOMES.has(outcome)) return;
          if (++attempts >= WARM_RETRY_LIMIT) return;
          timer = window.setTimeout(attempt, WARM_RETRY_DELAY_MS);
        })
        .catch(() => {});
    };
    attempt();
    return () => {
      controller.abort();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [warm, modelKey]);

  // Turning Enhance off stops what the warm start brought up instead of holding it for the keep-alive.
  const wasEnabled = useRef(enabled);
  useEffect(() => {
    if (wasEnabled.current && !enabled) releasePromptUpsampler().catch(() => {});
    wasEnabled.current = enabled;
  }, [enabled]);

  const [preview, setPreview] = useState<{ signature: string; caption: string } | null>(null);
  // The stale check stops running without a preview, so its cache would otherwise keep the last uploads alive.
  useEffect(() => {
    if (preview === null) clearPreviewDigests();
  }, [preview]);
  useEffect(() => clearPreviewDigests, []);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const previewSeq = useRef(0);
  const runPreview = async () => {
    const body = previewRequest();
    if (!body.prompt.trim()) {
      toast.error(localize("imagesPage.promptIsEmpty"));
      return;
    }
    const seq = ++previewSeq.current;
    setPreviewing(true);
    try {
      const res = await previewEnhancedPrompt(body);
      if (seq !== previewSeq.current) return;
      setPreview({ signature: previewSignature(body), caption: res.enhanced_prompt });
      setPreviewOpen(true);
    } catch (err) {
      if (seq !== previewSeq.current) return;
      toast.error(localize("imagesPage.couldNotEnhanceThePrompt"), {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      if (seq === previewSeq.current) setPreviewing(false);
    }
  };

  const needsDownload = enabled && status !== null && upsamplerNeedsDownload(status);
  const canPreview = status === null || status.downloaded;
  // A caption for an older prompt, other images or the other variant stays readable but is marked stale.
  const stale = preview !== null && preview.signature !== previewSignature(previewRequest());

  return (
    <div className="flex flex-col gap-1.5" data-testid="enhance-prompt-controls">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {localize("imagesPage.enhancePrompt")}
          <InfoHint>{enhancePromptHint(family)}</InfoHint>
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-xs"
            disabled={previewing || !canPreview || !prompt.trim()}
            title={canPreview ? localize("imagesPage.rewriteThePromptNowAndShowTheCaption") : localize("imagesPage.downloadThePromptUpsamplerFirst")}
            onClick={() => void runPreview()}
          >
            {previewing ? <Spinner className="size-3.5" /> : <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />}
            {previewing ? t("imagesPage.enhancing") : t("imagesPage.preview")}
          </Button>
          <Switch checked={enabled} onCheckedChange={onEnabledChange} aria-label={localize("imagesPage.enhancePrompt")} />
        </div>
      </div>
      {needsDownload && status ? (
        <UpsamplerDownloadNotice status={status} family={family} onChanged={refresh} />
      ) : null}
      {preview ? (
        <div
          data-testid="enhanced-prompt-preview"
          className="flex flex-col gap-1 rounded-lg border border-border/60 px-2.5 py-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={previewOpen}
              onClick={() => setPreviewOpen((o) => !o)}
              className="flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {localize("imagesPage.enhancedPrompt")}{stale ? localize("imagesPage.forAnEarlierRequest") : ""}
              <HugeiconsIcon icon={ChevronDownStandardIcon} className={cn("size-3 transition-transform", previewOpen && "rotate-180")} />
            </button>
            <button
              type="button"
              aria-label={localize("imagesPage.dismissEnhancedPrompt")}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => setPreview(null)}
            >
              <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
            </button>
          </div>
          {previewOpen ? (
            <>
              <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-foreground">
                {preview.caption}
              </p>
              <div className="flex items-center justify-end gap-1">
                <CopyButton text={preview.caption} label={localize("imagesPage.copyEnhancedPrompt")} />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="text-xs"
                  onClick={() => {
                    onUseCaption(preview.caption);
                    setPreview(null);
                  }}
                >
                  {localize("imagesPage.useAsPrompt")}
                </Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The recipe's "Enhanced prompt" row: collapsible, with copy. */
export function EnhancedPromptRecipeRow({ caption }: { caption: string }) {
  const localize = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid grid-cols-[72px_1fr] items-start gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-start gap-0.5 text-left text-muted-foreground hover:text-foreground"
      >
        {localize("imagesPage.enhancedPrompt")}
        <HugeiconsIcon icon={ChevronDownStandardIcon} className={cn("mt-0.5 size-3 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <div className="flex min-w-0 flex-col gap-1">
        <span
          className={cn(
            "min-w-0 text-foreground",
            open ? "whitespace-pre-wrap break-words" : "truncate",
          )}
        >
          {caption}
        </span>
        {open ? (
          <div className="flex justify-end">
            <CopyButton text={caption} label={localize("imagesPage.copyEnhancedPrompt")} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
