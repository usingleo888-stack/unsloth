// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { pickLabel } from "../page-models";

export function RecommendedModelPicks({
  models,
  onPick,
}: {
  models: readonly { id: string; name: string }[];
  onPick?: (id: string) => void;
}) {
  const t = useT();
  const captionId = useId();
  const picks = onPick ? models.slice(0, 3) : [];
  if (picks.length === 0) return null;
  return (
    <div className="grid justify-items-center gap-2">
      <p id={captionId} className="text-ui-11p5 text-muted-foreground">
        {t("audioPage.recommendedModels")}
      </p>
      <div
        role="group"
        className="flex flex-wrap justify-center gap-2"
        aria-labelledby={captionId}
      >
        {picks.map((model) => (
          <Button
            key={model.id}
            type="button"
            variant="outline"
            size="sm"
            title={t("audioPage.loadRecommendedModel", { model: model.name })}
            translate="no"
            onClick={() => onPick?.(model.id)}
          >
            {pickLabel(model.name)}
          </Button>
        ))}
      </div>
    </div>
  );
}
