// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { DIFFUSION_TRAIN_GUIDE_URLS } from "../train/diffusion-train-guides";
import { ReadMore, type TourStep } from "@/features/tour";
import type { Translator } from "@/i18n/message-format";

export function buildImagesTourSteps({
  pageMode,
  localize,
  trainGuide = "image",
}: {
  pageMode: "create" | "train";
  localize: Translator;
  trainGuide?: keyof typeof DIFFUSION_TRAIN_GUIDE_URLS;
}): TourStep[] {
  const modeStep: TourStep = {
    id: "mode",
    target: "images-mode",
    title: localize("imagesPage.createOrTrain"),
    body: (
      <>
        {localize("imagesPage.createGeneratesImagesTrainFineTunes")}
      </>
    ),
  };
  if (pageMode === "train") {
    return [
      modeStep,
      {
        id: "train-dataset",
        target: "images-train-dataset",
        title: localize("imagesPage.yourImages"),
        body: (
          <>
            {localize("imagesPage.dropInAFolderPickA")}
          </>
        ),
      },
      {
        id: "train-start",
        target: "images-train-start",
        title: localize("imagesPage.startTraining"),
        body: (
          <>
            {localize("imagesPage.runsALoRAOnTheBase")}{" "}
            <ReadMore href={DIFFUSION_TRAIN_GUIDE_URLS[trainGuide]} />
          </>
        ),
      },
    ];
  }

  return [
    modeStep,
    {
      id: "model",
      target: "images-model",
      title: localize("imagesPage.pickAModel"),
      body: (
        <>
          {localize("imagesPage.imageModelsYouHaveDownloadedPlus")}
        </>
      ),
    },
    {
      id: "settings",
      target: "images-settings",
      title: localize("imagesPage.settings"),
      body: (
        <>
          {localize("imagesPage.promptAspectRatioStepsGuidanceBatch")}
        </>
      ),
    },
    {
      id: "preview",
      target: "images-preview",
      title: localize("imagesPage.results"),
      body: (
        <>
          {localize("imagesPage.theSelectedImageFillsThisPane")}
        </>
      ),
    },
  ];
}
