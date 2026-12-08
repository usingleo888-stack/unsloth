// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { CookBookIcon, TestTube01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import type { RecipeExecutionKind } from "../../execution-types";
import { useT } from "@/i18n";

type RunValidateFloatingControlsProps = {
  runBusy: boolean;
  runDialogKind: RecipeExecutionKind;
  validateLoading: boolean;
  executionLocked: boolean;
  onOpenRunDialog: (kind: RecipeExecutionKind) => void;
  onValidate: () => void;
};

export function RunValidateFloatingControls({
  runBusy,
  runDialogKind,
  validateLoading,
  executionLocked,
  onOpenRunDialog,
  onValidate,
}: RunValidateFloatingControlsProps): ReactElement {
  const t = useT();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center">
      <div
        data-tour="recipe-run"
        className="pointer-events-auto flex items-center gap-2"
      >
        <Button
          variant="dark"
          type="button"
          className="corner-squircle"
          onClick={() => onOpenRunDialog(runDialogKind)}
          disabled={runBusy}
        >
          <HugeiconsIcon icon={CookBookIcon} className="size-4" />
          {runBusy ? t("recipeStudioPage.running2") : t("recipeStudioPage.run")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="corner-squircle"
          onClick={onValidate}
          disabled={validateLoading || executionLocked}
        >
          <HugeiconsIcon icon={TestTube01Icon} className="size-4" />
          {validateLoading ? t("recipeStudioPage.checking") : t("recipeStudioPage.check")}
        </Button>
      </div>
    </div>
  );
}
