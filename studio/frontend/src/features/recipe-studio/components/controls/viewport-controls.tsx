// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { Panel, useReactFlow } from "@xyflow/react";
import { Lock } from "lucide-react";
import { type ReactElement, useCallback } from "react";
import { buildFitViewOptions } from "../../utils/graph/fit-view";
import { RECIPE_FLOATING_ICON_BUTTON_CLASS } from "../recipe-floating-icon-button-class";
import { CenterFocusIcon, MinusSignIcon, PlusSignIcon, SquareUnlock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { ContractArrowsIcon, ExpandArrowsIcon } from "@/lib/expand-icons";
import { useT } from "@/i18n";

type ViewportControlsProps = {
  interactive: boolean;
  lockDisabled?: boolean;
  onToggleInteractive: () => void;
  maximized: boolean;
  onToggleMaximize: () => void;
};

export function ViewportControls({
  interactive,
  lockDisabled = false,
  onToggleInteractive,
  maximized,
  onToggleMaximize,
}: ViewportControlsProps): ReactElement {
  const t = useT();
  const { zoomIn, zoomOut, fitView, getNodes } = useReactFlow();

  const handleZoomIn = useCallback(() => {
    zoomIn({ duration: 150 });
  }, [zoomIn]);

  const handleZoomOut = useCallback(() => {
    zoomOut({ duration: 150 });
  }, [zoomOut]);

  const handleFitView = useCallback(() => {
    fitView(buildFitViewOptions(getNodes()));
  }, [fitView, getNodes]);

  return (
    <Panel
      position="bottom-left"
      className="m-3 flex items-center gap-2 @max-[48rem]/canvas:flex-col-reverse"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={RECIPE_FLOATING_ICON_BUTTON_CLASS}
        onClick={handleZoomIn}
        aria-label={t("recipeStudioPage.zoomIn")}
      >
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={RECIPE_FLOATING_ICON_BUTTON_CLASS}
        onClick={handleZoomOut}
        aria-label={t("recipeStudioPage.zoomOut")}
      >
        <HugeiconsIcon icon={MinusSignIcon} className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={RECIPE_FLOATING_ICON_BUTTON_CLASS}
        onClick={handleFitView}
        aria-label={t("recipeStudioPage.centerView")}
      >
        <HugeiconsIcon icon={CenterFocusIcon} className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={RECIPE_FLOATING_ICON_BUTTON_CLASS}
        onClick={onToggleMaximize}
        aria-label={maximized ? t("recipeStudioPage.exitFullView") : t("recipeStudioPage.expandToFullView")}
      >
        {maximized ? (
          <HugeiconsIcon icon={ContractArrowsIcon} className="size-4" />
        ) : (
          <HugeiconsIcon icon={ExpandArrowsIcon} className="size-4" />
        )}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={RECIPE_FLOATING_ICON_BUTTON_CLASS}
        disabled={lockDisabled}
        onClick={onToggleInteractive}
        aria-label={interactive ? t("recipeStudioPage.lockInteraction") : t("recipeStudioPage.unlockInteraction")}
      >
        {interactive ? (
          <HugeiconsIcon icon={SquareUnlock02Icon} className="size-4" />
        ) : (
          <Lock className="size-4" />
        )}
      </Button>
    </Panel>
  );
}
