// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { buildImagesTourSteps } from "@/features/images/tour/steps";
import type { TourStep } from "@/features/tour";
import { translate } from "@/i18n";
import type { Translator } from "@/i18n/message-format";

export function buildVideoTourSteps({
  pageMode,
  t = translate,
}: {
  pageMode: "create" | "train";
  t?: Translator;
}): TourStep[] {
  const modeStep: TourStep = {
    id: "mode",
    target: "video-mode",
    title: t("videoPage.createOrTrain"),
    body: t("videoPage.tourModeHint"),
  };
  if (pageMode === "train") {
    return [
      modeStep,
      ...buildImagesTourSteps({
        pageMode: "train",
        localize: t,
        trainGuide: "video",
      }).filter((step) => step.id !== "mode"),
    ];
  }
  return [
    modeStep,
    {
      id: "model",
      target: "video-model",
      title: t("videoPage.pickAModel"),
      body: t("videoPage.tourModelHint"),
    },
    {
      id: "settings",
      target: "video-settings",
      title: t("videoPage.settings"),
      body: t("videoPage.tourSettingsHint"),
    },
    {
      id: "preview",
      target: "video-preview",
      title: t("videoPage.results"),
      body: t("videoPage.tourResultsHint"),
    },
  ];
}
