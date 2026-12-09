// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { listDiffusionEmbeddings, type DiffusionEmbeddingInfo } from "./embeddings-api";
import { shiftFieldInvalid, type ShiftControl, type ShiftValue } from "./lib/shift-choice";

// The resolved defaults can be e.g. ln(e^0.69); show them the way a user would type them.
function roundShift(value: number): number {
  return Number(value.toFixed(3));
}

function Label({ label, hint }: { label: string; hint: ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <InfoHint>{hint}</InfoHint>
    </div>
  );
}

function NumberBox({
  ariaLabel,
  value,
  placeholder,
  exclusiveMin,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  placeholder: string;
  exclusiveMin: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <Input
      aria-label={ariaLabel}
      inputMode="decimal"
      className={cn("h-8 text-xs", shiftFieldInvalid(value, exclusiveMin) && "border-destructive")}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** The Shift override for flow-matching models; renders nothing when the loaded model offers none. */
export function ShiftField({
  control,
  value,
  onChange,
}: {
  control: ShiftControl | null | undefined;
  value: ShiftValue;
  onChange: (next: ShiftValue) => void;
}) {
  const t = useT();
  const localize = useT();
  if (!control) return null;
  if (control.node === "sd3") {
    return (
      <div className="flex flex-col gap-1.5 pt-2">
        <Label
          label={localize("imagesPage.shift")}
          hint={localize("imagesPage.movesDenoisingEffortTowardTheEarly")}
        />
        <NumberBox
          ariaLabel={t("imagesPage.shift")}
          value={value.shift}
          placeholder={control.shift != null ? localize("imagesPage.modelDefault", { value1: roundShift(control.shift) }) : localize("imagesPage.modelDefault2")}
          exclusiveMin
          onChange={(shift) => onChange({ ...value, shift })}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5 pt-2">
      <Label
        label={localize("imagesPage.shiftBaseMax")}
        hint={localize("imagesPage.resolutionDependentShiftAsComfyUIS")}
      />
      <div className="flex items-center gap-2">
        <NumberBox
          ariaLabel={localize("imagesPage.baseShift")}
          value={value.baseShift}
          placeholder={localize("imagesPage.base", { value1: roundShift(control.base_shift ?? 0.5) })}
          exclusiveMin={false}
          onChange={(baseShift) => onChange({ ...value, baseShift })}
        />
        <NumberBox
          ariaLabel={localize("imagesPage.maxShift")}
          value={value.maxShift}
          placeholder={localize("imagesPage.max", { value1: roundShift(control.max_shift ?? 1.15) })}
          exclusiveMin={false}
          onChange={(maxShift) => onChange({ ...value, maxShift })}
        />
      </div>
    </div>
  );
}

export function FastCfgField({
  available,
  enabled,
  onChange,
}: {
  available: boolean;
  enabled: boolean;
  onChange: (next: boolean) => void;
}) {
  const t = useT();
  if (!available) return null;
  return (
    <div className="flex items-center justify-between pt-2">
      <Label label={t("imagesPage.fastCfg")} hint={t("imagesPage.fastCfgHint")} />
      <Switch
        checked={enabled}
        onCheckedChange={onChange}
        aria-label={t("imagesPage.fastCfg")}
      />
    </div>
  );
}

/** Textual-inversion embeddings in the Studio embeddings folder; clicking one adds its trigger word. */
export function EmbeddingsField({
  family,
  enabled,
  onInsert,
}: {
  family: string | null | undefined;
  enabled: boolean;
  onInsert: (trigger: string, target: "prompt" | "negative") => void;
}) {
  const localize = useT();
  // Keyed by family, so a list fetched for the previous model is never shown for this one.
  const [listing, setListing] = useState<{
    family: string;
    items: DiffusionEmbeddingInfo[];
    dir: string | null;
  } | null>(null);
  useEffect(() => {
    if (!enabled || !family) return;
    let cancelled = false;
    listDiffusionEmbeddings(family)
      .then((res) => {
        if (!cancelled) {
          setListing({ family, items: res.embeddings, dir: res.embeddings_dir ?? null });
        }
      })
      .catch(() => {
        if (!cancelled) setListing({ family, items: [], dir: null });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, family]);
  if (!enabled || !family) return null;
  const items = listing?.family === family ? listing.items : [];
  const dir = listing?.family === family ? listing.dir : null;
  return (
    <div className="flex flex-col gap-1.5 pt-2">
      <Label
        label={localize("imagesPage.embeddings")}
        hint={
          <>
            {localize("imagesPage.embeddingFolderPrefix")}
            {dir ? <code className="break-all">{dir}</code> : localize("imagesPage.theUnslothEmbeddingsFolder")}{localize("imagesPage.embeddingFolderSuffix")}
          </>
        }
      />
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{localize("imagesPage.noEmbeddingsForThisModelYet")}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((e) => (
            <div key={e.id} className="flex items-center rounded-full border text-xs">
              <span className="px-2 py-1" title={localize(e.vectors === 1 ? "imagesPage.embeddingVectorCount" : "imagesPage.embeddingVectorsCount", { count: e.vectors })}>
                {e.trigger}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-xs"
                aria-label={localize("imagesPage.addToThePrompt", { value1: e.trigger })}
                onClick={() => onInsert(e.trigger, "prompt")}
              >
                {localize("imagesPage.prompt2")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-xs"
                aria-label={localize("imagesPage.addToTheNegativePrompt", { value1: e.trigger })}
                onClick={() => onInsert(e.trigger, "negative")}
              >
                {localize("imagesPage.negative2")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
