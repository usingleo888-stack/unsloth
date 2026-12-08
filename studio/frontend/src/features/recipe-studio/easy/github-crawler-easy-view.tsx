// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GithubIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactElement, useEffect, useMemo, useState } from "react";
import { LocalRecipeModelSelector } from "../dialogs/models/local-recipe-model-selector";
import { GithubRepoSeedForm } from "../dialogs/seed/seed-dialog";
import { FieldLabel } from "../dialogs/shared/field-label";
import type { ModelConfig, NodeConfig, SeedConfig } from "../types";
import { PlayIcon } from "lucide-react";
import { useT } from "@/i18n";

type GithubCrawlerEasyViewProps = {
  configs: Record<string, NodeConfig>;
  rows: number;
  setRows: (rows: number) => void;
  updateConfig: (id: string, patch: Partial<NodeConfig>) => void;
  onRun: () => void;
  runLoading: boolean;
  runErrors: string[];
  onSwitchToAdvanced: () => void;
};

export function GithubCrawlerEasyView({
  configs,
  rows,
  setRows,
  updateConfig,
  onRun,
  runLoading,
  runErrors,
  onSwitchToAdvanced,
}: GithubCrawlerEasyViewProps): ReactElement {
  const t = useT();
  const seedConfig = useMemo(
    () =>
      Object.values(configs).find((c): c is SeedConfig => c.kind === "seed") ??
      null,
    [configs],
  );
  const modelConfig = useMemo(
    () =>
      Object.values(configs).find(
        (c): c is ModelConfig => c.kind === "model_config",
      ) ?? null,
    [configs],
  );
  const localProviderNames = useMemo(() => {
    const names = new Set<string>();
    for (const config of Object.values(configs)) {
      if (config.kind === "model_provider" && config.is_local === true) {
        names.add(config.name);
      }
    }
    return names;
  }, [configs]);
  const isModelLinkedToLocal = modelConfig
    ? localProviderNames.has(modelConfig.provider)
    : false;
  const modelValue = modelConfig?.model ?? "";
  const localModelValue =
    modelValue.trim().toLowerCase() === "local" ? "" : modelValue;

  // Local buffer so the field can sit empty or partial while typing; rows only advances on a
  // valid positive integer, and blur restores a default when left empty.
  const [rowsText, setRowsText] = useState(String(rows));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the draft input in sync when the parent resets rows.
    setRowsText(String(rows));
  }, [rows]);

  const handleSeedUpdate = (patch: Partial<SeedConfig>): void => {
    if (!seedConfig) {
      return;
    }
    updateConfig(seedConfig.id, patch);
  };

  const handleModelChange = (value: string): void => {
    if (!modelConfig) {
      return;
    }
    updateConfig(modelConfig.id, {
      model: value,
      // biome-ignore lint/style/useNamingConvention: api schema
      gguf_variant: undefined,
    });
  };

  const handleLocalModelChange = (
    model: string,
    variant?: string | null,
  ): void => {
    if (!modelConfig) {
      return;
    }
    updateConfig(modelConfig.id, {
      model,
      // biome-ignore lint/style/useNamingConvention: api schema
      gguf_variant: variant ?? undefined,
    });
  };

  if (!seedConfig) {
    return (
      <div className="flex h-full items-center justify-center px-6">
        <p className="text-sm text-muted-foreground">
          {t("recipeStudioPage.thisRecipeHasNoSeedNode")}{" "}
          <button
            type="button"
            className="underline hover:text-foreground"
            onClick={onSwitchToAdvanced}
          >
            {t("recipeStudioPage.advanced")}
          </button>{" "}
          {t("recipeStudioPage.toConfigureIt")}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-2xl flex-col gap-4 overflow-y-auto px-6 py-6">
      <div className="flex items-start gap-3">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-md corner-squircle border border-border/70 bg-muted/20"
          aria-hidden={true}
        >
          <HugeiconsIcon icon={GithubIcon} className="size-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold">{t("recipeStudioPage.githubCrawler")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("recipeStudioPage.crawlRealGithubIssuesAndPrs")}{" "}
            <code>{"{User, Assistant}"}</code> {t("recipeStudioPage.trainingPairDefaultsUseTheServer")} <code>GH_TOKEN</code> {t("recipeStudioPage.envVarAndTheBundledLocal")}
          </p>
        </div>
      </div>

      <GithubRepoSeedForm config={seedConfig} onUpdate={handleSeedUpdate} />

      <section className="space-y-3 border-t border-border/60 pt-4">
        <h3 className="text-xs font-semibold uppercase text-muted-foreground">
          {t("recipeStudioPage.runSettings")}
        </h3>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.rowsToGenerate")}
              hint={t("recipeStudioPage.howManyTrainingPairsTheLlm")}
            />
            <Input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="nodrag"
              value={rowsText}
              onChange={(event) => {
                // type=text avoids number-spinner backspace quirks; still parsed and clamped.
                const raw = event.target.value.replace(/[^0-9]/g, "");
                setRowsText(raw);
                const next = Number.parseInt(raw, 10);
                if (Number.isFinite(next) && next > 0 && next <= 10000) {
                  setRows(next);
                }
              }}
              onBlur={() => {
                const next = Number.parseInt(rowsText, 10);
                if (!Number.isFinite(next) || next < 1) {
                  setRows(1);
                  setRowsText("1");
                } else if (next > 10000) {
                  setRows(10000);
                  setRowsText("10000");
                } else {
                  setRowsText(String(next));
                }
              }}
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.model")}
              hint={
                isModelLinkedToLocal
                  ? t("recipeStudioPage.chooseTheLocalModelThisRecipe")
                  : t("recipeStudioPage.openaiCompatibleModelId")
              }
            />
            {isModelLinkedToLocal ? (
              <LocalRecipeModelSelector
                value={localModelValue}
                ggufVariant={modelConfig?.gguf_variant}
                onChange={handleLocalModelChange}
                disabled={!modelConfig}
              />
            ) : (
              <Input
                className="nodrag font-mono text-xs"
                value={modelValue}
                onChange={(event) => handleModelChange(event.target.value)}
                placeholder="unsloth/gemma-4-E2B-it-GGUF"
                disabled={!modelConfig}
              />
            )}
          </div>
        </div>
      </section>

      {runErrors.length > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <p className="font-semibold">{t("recipeStudioPage.cannotRun")}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {runErrors.slice(0, 4).map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          className="text-xs text-muted-foreground underline hover:text-foreground"
          onClick={onSwitchToAdvanced}
        >
          {t("recipeStudioPage.advancedDragAndDropCanvas")}
        </button>
        <Button variant="dark" type="button" size="lg" onClick={onRun} disabled={runLoading}>
          <PlayIcon className="size-4" />
          {runLoading ? t("recipeStudioPage.running2") : t("recipeStudioPage.run")}
        </Button>
      </div>
    </div>
  );
}
