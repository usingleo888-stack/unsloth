// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { InfoHint } from "@/components/ui/info-hint";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ParamSlider } from "@/features/chat";

import {
  DETAILER_DEFAULTS,
  type DetailerOptions,
} from "./lib/detailer";
import { SEGMENTER_STATUS_EVENT, type SegmenterStatus } from "./lib/mask-from-text";
import { getSegmenterStatus } from "./mask-segment-api";

/** SAM 3 status when the model can inpaint, else null; polled during a download so the control appears. */
export function useDetailerSegmenter(modelCapable: boolean, modelKey: string): SegmenterStatus | null {
  const [status, setStatus] = useState<SegmenterStatus | null>(null);
  const seq = useRef(0);
  const read = useCallback(() => {
    const run = ++seq.current;
    getSegmenterStatus()
      .then((next) => {
        if (run === seq.current) setStatus(next);
      })
      .catch(() => {
        if (run === seq.current) setStatus(null);
      });
  }, []);
  useEffect(() => {
    if (!modelCapable) {
      seq.current += 1;
      setStatus(null);
      return;
    }
    read();
    const onStatus = (event: Event) => {
      const next = (event as CustomEvent<SegmenterStatus>).detail;
      if (next) {
        seq.current += 1;
        setStatus(next);
      }
    };
    window.addEventListener(SEGMENTER_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(SEGMENTER_STATUS_EVENT, onStatus);
  }, [modelCapable, modelKey, read]);
  const downloading = modelCapable && status?.download.downloading === true;
  useEffect(() => {
    if (!downloading) return;
    const id = window.setInterval(read, 2000);
    return () => window.clearInterval(id);
  }, [downloading, read]);
  return status;
}

/** Empty means "the image's own"; keeps partial text like "4." while editing. */
function OptionalNumberInput({
  ariaLabel,
  value,
  onChange,
}: {
  ariaLabel: string;
  value: number | null;
  onChange: (next: number | null) => void;
}) {
  const localize = useT();
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => {
    setText((current) => {
      const n = current.trim() === "" ? null : Number(current);
      return n === value ? current : value === null ? "" : String(value);
    });
  }, [value]);
  return (
    <Input
      aria-label={ariaLabel}
      inputMode="decimal"
      className="h-8 text-xs"
      placeholder={localize("imagesPage.sameAsTheImage")}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const raw = e.target.value.trim();
        const n = Number(raw);
        onChange(raw === "" || !Number.isFinite(n) || n < 0 ? null : n);
      }}
    />
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        <InfoHint>{hint}</InfoHint>
      </div>
      {children}
    </div>
  );
}

export function DetailerField({
  available,
  enabled,
  onEnabledChange,
  options,
  onOptionsChange,
}: {
  available: boolean;
  enabled: boolean;
  onEnabledChange: (on: boolean) => void;
  options: DetailerOptions;
  onOptionsChange: (next: DetailerOptions) => void;
}) {
  const localize = useT();
  if (!available) return null;
  const set = <K extends keyof DetailerOptions>(key: K, value: DetailerOptions[K]) =>
    onOptionsChange({ ...options, [key]: value });
  return (
    <div className="flex flex-col gap-2 pt-2" data-testid="images-detailer">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {localize("imagesPage.detailerLabel")}
          <InfoHint>{localize("imagesPage.detailerHint")}</InfoHint>
        </span>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} aria-label={localize("imagesPage.detailerLabel")} />
      </div>
      {enabled && (
        <div className="flex flex-col gap-2 rounded-md border border-border/60 px-2.5 py-2">
          <Row label={localize("imagesPage.fix")} hint={localize("imagesPage.detailerTargetsHint")}>
            <Input
              aria-label={localize("imagesPage.detailerTargets")}
              className="h-8 text-xs"
              placeholder={DETAILER_DEFAULTS.targets}
              value={options.targets}
              onChange={(e) => set("targets", e.target.value)}
            />
          </Row>
          <Row label={localize("imagesPage.detailerPrompt")} hint={localize("imagesPage.detailerPromptHint")}>
            <Textarea
              aria-label={localize("imagesPage.detailerPrompt")}
              className="min-h-14 text-xs"
              placeholder={localize("imagesPage.sameAsTheImageSPrompt")}
              value={options.prompt}
              onChange={(e) => set("prompt", e.target.value)}
            />
          </Row>
          <Row label={localize("imagesPage.detailerNegativePrompt")} hint={localize("imagesPage.negativePromptForTheRedrawEmpty")}>
            <Textarea
              aria-label={localize("imagesPage.detailerNegativePrompt")}
              className="min-h-10 text-xs"
              placeholder={localize("imagesPage.sameAsTheImageSNegativePrompt")}
              value={options.negativePrompt}
              onChange={(e) => set("negativePrompt", e.target.value)}
            />
          </Row>
          <ParamSlider
            inline={true}
            label={localize("imagesPage.denoise")}
            info={localize("imagesPage.howMuchEachFaceIsRedrawn")}
            value={options.denoise}
            min={0.05}
            max={1}
            step={0.05}
            onChange={(v) => set("denoise", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.cropFactor")}
            info={localize("imagesPage.howMuchOfTheSurroundingsEach")}
            value={options.cropFactor}
            min={1}
            max={6}
            step={0.1}
            onChange={(v) => set("cropFactor", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.guideSize")}
            info={localize("imagesPage.theFaceSShorterSideIs")}
            value={options.guideSize}
            min={256}
            max={1536}
            step={8}
            onChange={(v) => set("guideSize", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.maxSize")}
            info={localize("imagesPage.capsTheEnlargementAnEnlargedFace")}
            value={options.maxSize}
            min={256}
            max={2048}
            step={8}
            onChange={(v) => set("maxSize", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.feather")}
            info={localize("imagesPage.blurInPixelsWhereTheRedraw")}
            value={options.feather}
            min={0}
            max={32}
            step={1}
            onChange={(v) => set("feather", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.maskGrow")}
            info={localize("imagesPage.growEachFoundMaskByThis")}
            value={options.dilation}
            min={-32}
            max={64}
            step={1}
            onChange={(v) => set("dilation", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.dropSize")}
            info={localize("imagesPage.facesWhoseBoxIsThisMany")}
            value={options.dropSize}
            min={1}
            max={128}
            step={1}
            onChange={(v) => set("dropSize", v)}
          />
          <ParamSlider
            inline={true}
            label={localize("imagesPage.confidence")}
            info={localize("imagesPage.sAMScoreAFaceNeedsToBeFixed")}
            value={options.confidence}
            min={0.05}
            max={0.95}
            step={0.05}
            onChange={(v) => set("confidence", v)}
          />
          <Row label={localize("imagesPage.detailerCFG")} hint={localize("imagesPage.guidanceForEachRedrawEmptyUses")}>
            <OptionalNumberInput
              ariaLabel={localize("imagesPage.detailerCFG")}
              value={options.guidance}
              onChange={(v) => set("guidance", v)}
            />
          </Row>
          <Row label={localize("imagesPage.detailerSteps")} hint={localize("imagesPage.stepsForEachRedrawEmptyUses")}>
            <Input
              aria-label={localize("imagesPage.detailerSteps")}
              inputMode="numeric"
              className="h-8 text-xs"
              placeholder={localize("imagesPage.sameAsTheImage")}
              value={options.steps === null ? "" : String(options.steps)}
              onChange={(e) => {
                const raw = e.target.value.trim();
                const n = Number(raw);
                set("steps", raw === "" || !Number.isFinite(n) || n < 1 ? null : Math.round(n));
              }}
            />
          </Row>
        </div>
      )}
    </div>
  );
}
