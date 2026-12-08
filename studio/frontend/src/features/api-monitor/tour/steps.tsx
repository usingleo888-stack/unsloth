// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { TourStep } from "@/features/tour";
import { translate } from "@/i18n";
import { LocalizedText } from "@/i18n/localized-text";

export const apiMonitorTourSteps: TourStep[] = [
  {
    id: "endpoint",
    target: "api-endpoint",
    get title() { return translate("apiMonitorPage.yourEndpoint"); },
    body: (
      <>
        <LocalizedText message="apiMonitorPage.unslothServesAnOpenaiCompatibleApi" />
      </>
    ),
  },
  {
    id: "toolbar",
    target: "api-toolbar",
    get title() { return translate("apiMonitorPage.modelControls"); },
    body: (
      <>
        <LocalizedText message="apiMonitorPage.loadOrSwitchTheModelThe" />
      </>
    ),
  },
  {
    id: "log",
    target: "api-log",
    get title() { return translate("apiMonitorPage.requestLog"); },
    body: (
      <>
        <LocalizedText message="apiMonitorPage.pickARequestToSeeIts" />
      </>
    ),
  },
];
