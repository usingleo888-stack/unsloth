// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import assert from "node:assert/strict";
import test from "node:test";

import { en } from "../src/i18n/locales/en.ts";
import { zhCN } from "../src/i18n/locales/zh-CN.ts";
import { interpolate, readMessage } from "../src/i18n/message-format.ts";
import { diffusionTrainingProgress } from "../src/features/images/train/diffusion-train-progress.ts";

test("the six workspaces resolve their labels in Simplified Chinese", () => {
  const labels = {
    "audioPage.workflowLabel.speak": "文字转语音",
    "imagesPage.generate": "生成",
    "videoPage.generate": "生成",
    "dataRecipesPage.dataRecipes": "数据配方",
    "exportPage.export": "导出",
    "apiMonitorPage.apiMonitor": "API 监控",
  };

  for (const [key, expected] of Object.entries(labels)) {
    assert.equal(readMessage(zhCN, key), expected, key);
    assert.match(readMessage(en, key) ?? "", /[A-Za-z]/, key);
  }

  assert.equal(
    interpolate(readMessage(zhCN, "apiMonitorPage.unloadAllModels")!, { count: 3 }),
    "卸载全部 3 个模型并释放内存",
  );
});

test("image training progress uses the selected locale for status and counts", () => {
  const progress = diffusionTrainingProgress(
    {
      active: true,
      status: "running",
      step: 2,
      total_steps: 10,
      in_model_load: false,
      message: "",
    },
    (key, values) => interpolate(readMessage(zhCN, key) ?? key, values),
  );
  assert.equal(progress.title, "训练中");
  assert.equal(progress.count, "2 / 10 步");
});
