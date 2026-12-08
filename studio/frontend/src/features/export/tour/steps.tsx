// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { TourStep } from "@/features/tour";
import { translate } from "@/i18n";
import { LocalizedText } from "@/i18n/localized-text";

export const exportTourSteps: TourStep[] = [
  {
    id: "training-run",
    target: "export-training-run",
    get title() { return translate("exportPage.pickARun"); },
    body: (
      <>
        <LocalizedText message="exportPage.startHereEachRunHoldsThe" />
      </>
    ),
  },
  {
    id: "checkpoint",
    target: "export-checkpoint",
    get title() { return translate("exportPage.pickACheckpoint"); },
    body: (
      <>
        <LocalizedText message="exportPage.theLastCheckpointIsNotAlways" />
      </>
    ),
  },
  {
    id: "method",
    target: "export-method",
    get title() { return translate("exportPage.chooseAFormat"); },
    body: (
      <>
        <LocalizedText message="exportPage.mergedIsAFull16Bit" />
      </>
    ),
  },
  {
    id: "cta",
    target: "export-cta",
    get title() { return translate("exportPage.export"); },
    body: (
      <>
        <LocalizedText message="exportPage.saveToThisDeviceOrPush" />
      </>
    ),
  },
];
