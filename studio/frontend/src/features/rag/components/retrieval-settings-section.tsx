// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { SegmentedControl } from "@/components/segmented-control";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  type RagMode,
  useChatRuntimeStore,
} from "@/features/chat/stores/chat-runtime-store";
import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled = false,
  format = (v: number) => String(v),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  format?: (v: number) => string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <div className="flex min-h-8 items-center justify-between">
        <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {label}
        </span>
        <span className="text-ui-13 tabular-nums text-muted-foreground">
          {format(value)}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={([v]) => onChange(v)}
        aria-label={label}
      />
    </div>
  );
}

export function RetrievalSettingsSection() {
  const t = useT();
  const ragMode = useChatRuntimeStore((s) => s.ragMode);
  const setRagMode = useChatRuntimeStore((s) => s.setRagMode);
  const ragTopK = useChatRuntimeStore((s) => s.ragTopK);
  const setRagTopK = useChatRuntimeStore((s) => s.setRagTopK);
  const ragAutoInject = useChatRuntimeStore((s) => s.ragAutoInject);
  const setRagAutoInject = useChatRuntimeStore((s) => s.setRagAutoInject);
  const ragAutoInjectMinScore = useChatRuntimeStore(
    (s) => s.ragAutoInjectMinScore,
  );
  const setRagAutoInjectMinScore = useChatRuntimeStore(
    (s) => s.setRagAutoInjectMinScore,
  );
  const ragOcrScanned = useChatRuntimeStore((s) => s.ragOcrScanned);
  const setRagOcrScanned = useChatRuntimeStore((s) => s.setRagOcrScanned);
  const ragCaptionFigures = useChatRuntimeStore((s) => s.ragCaptionFigures);
  const setRagCaptionFigures = useChatRuntimeStore(
    (s) => s.setRagCaptionFigures,
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {t("chatRunSettings.retrievalSearchMode")}
        </span>
        <Select
          value={ragMode}
          onValueChange={(value) => setRagMode(value as RagMode)}
        >
          <SelectTrigger
            icon={ChevronDownStandardIcon}
            iconClassName="size-3.5"
            className="panel-select-trigger w-full"
            aria-label={t("chatRunSettings.retrievalSearchMode")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hybrid">{t("chatRunSettings.retrievalModeHybrid")}</SelectItem>
            <SelectItem value="dense">{t("chatRunSettings.retrievalModeSemantic")}</SelectItem>
            <SelectItem value="lexical">{t("chatRunSettings.retrievalModeBm25")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex min-h-8 items-center justify-between">
          <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {t("chatRunSettings.retrievalPassagesTopK")}
          </span>
          <span className="text-ui-13 tabular-nums text-muted-foreground">
            {ragTopK}
          </span>
        </div>
        <Slider
          value={[ragTopK]}
          min={1}
          max={20}
          step={1}
          onValueChange={([value]) => setRagTopK(value)}
          aria-label={t("chatRunSettings.retrievalPassageCount")}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col">
          <span className="flex items-center gap-1.5 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {t("chatRunSettings.retrievalAutoTitle")}
            <InfoHint>
              {t("chatRunSettings.retrievalAutoHint")}
            </InfoHint>
          </span>
          <span className="text-ui-12 leading-[1.3] text-muted-foreground">
            {t("chatRunSettings.retrievalAutoDescription")}
          </span>
        </div>
        <SegmentedControl
          value={ragAutoInject}
          options={[
            { value: "auto", label: t("chatRunSettings.retrievalModeAuto") },
            { value: "on", label: t("chatRunSettings.retrievalModeOn") },
            { value: "off", label: t("chatRunSettings.retrievalModeOff") },
          ]}
          onValueChange={setRagAutoInject}
          ariaLabel={t("chatRunSettings.retrievalAutoTitle")}
          size="compact"
        />
        <SliderRow
          label={t("chatRunSettings.retrievalAutoThreshold")}
          value={ragAutoInjectMinScore}
          min={0}
          max={1}
          step={0.05}
          disabled={ragAutoInject === "off"}
          onChange={setRagAutoInjectMinScore}
          format={(v) => v.toFixed(2)}
        />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="flex items-center gap-1.5 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {t("chatRunSettings.retrievalOcrTitle")}
            <InfoHint>
              {t("chatRunSettings.retrievalOcrHint")}
            </InfoHint>
          </span>
          <span className="text-ui-12 leading-[1.3] text-muted-foreground">
            {t("chatRunSettings.retrievalOcrDescription")}
          </span>
        </div>
        <Switch
          checked={ragOcrScanned}
          onCheckedChange={setRagOcrScanned}
          aria-label={t("chatRunSettings.retrievalOcrTitle")}
          className="mt-[calc(var(--text-ui-13)*0.2615)]"
        />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="flex items-center gap-1.5 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {t("chatRunSettings.retrievalDescribeFiguresTitle")}
            <InfoHint>
              {t("chatRunSettings.retrievalDescribeFiguresHint")}
            </InfoHint>
          </span>
          <span className="text-ui-12 leading-[1.3] text-muted-foreground">
            {t("chatRunSettings.retrievalDescribeFiguresDescription")}
          </span>
        </div>
        <Switch
          checked={ragCaptionFigures}
          onCheckedChange={setRagCaptionFigures}
          aria-label={t("chatRunSettings.retrievalDescribeFiguresTitle")}
          className="mt-[calc(var(--text-ui-13)*0.2615)]"
        />
      </div>
    </div>
  );
}
