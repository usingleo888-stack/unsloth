// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { TourStep } from "@/features/tour";
import type { Translator } from "@/i18n/message-format";

function catalogStep(t: Translator): TourStep {
  return {
    id: "catalog",
    target: "hub-catalog",
    title: t("hubCatalogUi.tour.resultsTitle"),
    body: <>{t("hubCatalogUi.tour.resultsBody")}</>,
  };
}

function detailStep(t: Translator): TourStep {
  return {
    id: "detail",
    target: "hub-detail",
    title: t("hubCatalogUi.tour.detailsTitle"),
    body: <>{t("hubCatalogUi.tour.detailsBody")}</>,
  };
}

export function buildHubTourSteps({
  catalogCovered,
  t,
}: {
  catalogCovered: boolean;
  t: Translator;
}): TourStep[] {
  return [
    {
      id: "tabs",
      target: "hub-tabs",
      title: t("hubCatalogUi.tour.tabsTitle"),
      body: <>{t("hubCatalogUi.tour.tabsBody")}</>,
    },
    {
      id: "search",
      target: "hub-search",
      title: t("hubCatalogUi.tour.searchTitle"),
      body: <>{t("hubCatalogUi.tour.searchBody", { repo: "org/model" })}</>,
    },
    {
      id: "device",
      target: "hub-device",
      title: t("hubCatalogUi.tour.hardwareTitle"),
      body: <>{t("hubCatalogUi.tour.hardwareBody")}</>,
    },
    catalogCovered ? detailStep(t) : catalogStep(t),
  ];
}
