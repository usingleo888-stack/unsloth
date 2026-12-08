// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { TourStep } from "@/features/tour";
import { translate } from "@/i18n";
import { LocalizedText } from "@/i18n/localized-text";

function viewsStep(supportsEasyMode: boolean): TourStep {
  return {
    id: "views",
    target: "recipe-views",
    title: supportsEasyMode ? translate("recipeStudioPage.threeViews") : translate("recipeStudioPage.twoViews"),
    body: supportsEasyMode ? (
      <>
        {translate("recipeStudioPage.easyIsAPlainFormAdvanced")}
      </>
    ) : (
      <>
        {translate("recipeStudioPage.editorIsTheNodeGraphRuns")}
      </>
    ),
  };
}

const saveStep: TourStep = {
  id: "save",
  target: "recipe-save",
  get title() { return translate("recipeStudioPage.save"); },
  body: <><LocalizedText message="recipeStudioPage.recipesAreStoredOnThisDevice" /></>,
};

export function buildRecipeEditorTourSteps({
  isGraphView,
  supportsEasyMode,
}: {
  isGraphView: boolean;
  supportsEasyMode: boolean;
}): TourStep[] {
  if (!isGraphView) {
    return [viewsStep(supportsEasyMode), saveStep];
  }

  return [
    viewsStep(supportsEasyMode),
    {
      id: "canvas",
      target: "recipe-canvas",
      title: translate("recipeStudioPage.theGraph"),
      body: (
        <>
          {translate("recipeStudioPage.eachNodeIsOneStepAnd")}
        </>
      ),
    },
    {
      id: "add-step",
      target: "recipe-add-step",
      title: translate("recipeStudioPage.addAStep"),
      body: (
        <>
          {translate("recipeStudioPage.sourceDataSamplersModelCallsValidators")}
        </>
      ),
    },
    {
      id: "run",
      target: "recipe-run",
      title: translate("recipeStudioPage.checkAndRun"),
      body: (
        <>
          {translate("recipeStudioPage.checkReportsBrokenWiresAndMissing")}
        </>
      ),
    },
  ];
}
