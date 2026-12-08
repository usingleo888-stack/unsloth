// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { MoeInfo } from "../api/export-api";
import {
  reapSamples,
  REAP_SPARSITIES,
  type ReapSettings,
  reapEffectiveSparsity,
  reapKeptExperts,
  reapSparsityAllowed,
} from "../lib/reap";
import { useT } from "@/i18n";

export function ReapCard({
  moe,
  settings,
  onChange,
  disabled,
}: {
  moe: MoeInfo;
  settings: ReapSettings;
  onChange: (next: ReapSettings) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const sparsity = reapEffectiveSparsity(settings, moe) ?? settings.sparsity;
  const kept = reapKeptExperts(moe, sparsity);
  const set = (patch: Partial<ReapSettings>) =>
    onChange({ ...settings, ...patch });
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-medium">{t("exportPage.pruneExpertsReap")}</div>
          <div className="text-xs text-muted-foreground">
            {t("exportPage.thisModelRoutesEachTokenTo")} {moe.top_k} {t("exportPage.of")} {moe.num_experts}{" "}
            {t("exportPage.expertsReapScoresEveryExpertOn")}
          </div>
        </div>
        <Switch
          className="mt-[var(--ui-title-cap-inset)]"
          aria-label={t("exportPage.pruneExpertsReap")}
          checked={settings.enabled}
          onCheckedChange={(enabled) => set({ enabled })}
          disabled={disabled}
        />
      </div>
      {settings.enabled && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-sm font-medium">{t("exportPage.expertsToRemove")}</div>
            <div className="flex flex-wrap gap-2">
              {REAP_SPARSITIES.map((s) => (
                <Button
                  key={s}
                  type="button"
                  size="sm"
                  variant={sparsity === s ? "dark" : "outline"}
                  onClick={() => set({ sparsity: s })}
                  disabled={disabled || !reapSparsityAllowed(moe, s)}
                  title={
                    reapSparsityAllowed(moe, s)
                      ? undefined
                      : t("exportPage.wouldKeepFewerThanTheExperts", { top_k: moe.top_k })
                  }
                >
                  {Math.round(s * 100)}%
                </Button>
              ))}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("exportPage.keeps")} {kept} {t("exportPage.of")} {moe.num_experts} {t("exportPage.expertsInEveryMoeLayerQuality")}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-sm font-medium">{t("exportPage.calibration")}</div>
            <div className="flex flex-wrap gap-2">
              {reapSamples(t).map((o) => (
                <Button
                  key={o.value}
                  type="button"
                  size="sm"
                  variant={settings.samples === o.value ? "dark" : "outline"}
                  onClick={() => set({ samples: o.value })}
                  title={o.hint}
                  disabled={disabled}
                >
                  {o.label}
                </Button>
              ))}
            </div>
            <Input
              aria-label={t("exportPage.calibrationDataset")}
              placeholder={t("exportPage.mlabonneOpenPerfectblendDefault")}
              value={settings.dataset}
              onChange={(e) => set({ dataset: e.target.value })}
              disabled={disabled}
            />
            <div className="text-xs text-muted-foreground">
              {t("exportPage.optionalHuggingFaceDatasetWithChat")}
            </div>
          </div>
          <div className="text-xs text-muted-foreground">
            {t("exportPage.theModelIsLoadedIn16")}
          </div>
        </div>
      )}
    </div>
  );
}
