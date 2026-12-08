// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { ReactElement, RefObject, UIEvent } from "react";
import {
  Database01Icon,
  Database02Icon,
  Flag02Icon,
  GithubIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isExecutionInProgress } from "../../executions/execution-helpers";
import type { RecipeExecutionRecord } from "../../execution-types";
import type { ModelUsageRow } from "./executions-view-helpers";
import { formatMetricValue } from "./executions-view-helpers";
import { translate, useT } from "@/i18n";

function formatSourceResource(value: string | null | undefined): string {
  if (value === "pulls") {
    return "PRs";
  }
  return value ?? "--";
}

function formatSourceMessage(execution: RecipeExecutionRecord): string {
  const source = execution.source_progress;
  if (!source) {
    return translate("recipeStudioPage.noSourceProgressCaptured");
  }
  if (source.status === "rate_limited") {
    const wait =
      typeof source.retry_after_sec === "number" && source.retry_after_sec > 0
        ? ` Waiting ~${formatMetricValue(source.retry_after_sec)}s.`
        : "";
    return translate("recipeStudioPage.waitingForGithubRateLimitUnsloth2", { wait });
  }
  return source.message ?? translate("recipeStudioPage.crawlingGithubSource2");
}

type ExecutionOverviewTabProps = {
  execution: RecipeExecutionRecord;
  showSummaryCards: boolean;
  recordsMetric: number | null;
  totalMetric: number | null;
  runDuration: string;
  columnCount: number;
  llmColumnCount: number;
  nullRate: number | null;
  sideEffects: string[];
  lowUniquenessColumns: string[];
  modelUsageRows: ModelUsageRow[];
  terminalLines: string[];
  terminalRef: RefObject<HTMLDivElement | null>;
  onTerminalScroll: (event: UIEvent<HTMLDivElement>) => void;
};

export function ExecutionOverviewTab({
  execution,
  showSummaryCards,
  recordsMetric,
  totalMetric,
  runDuration,
  columnCount,
  llmColumnCount,
  nullRate,
  sideEffects,
  lowUniquenessColumns,
  modelUsageRows,
  terminalLines,
  terminalRef,
  onTerminalScroll,
}: ExecutionOverviewTabProps): ReactElement {
  const t = useT();
  const sourceProgress = execution.source_progress;

  return (
    <div className="mt-3 space-y-3">
      {showSummaryCards && (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="h-full rounded-xl border border-border/60 bg-card/55 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{t("recipeStudioPage.runSummary")}</p>
                <HugeiconsIcon
                  icon={Database01Icon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.records")}</span>
                  <span className="font-semibold">
                    {formatMetricValue(recordsMetric)} / {formatMetricValue(totalMetric)}
                  </span>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.duration")}</span>
                  <span className="font-semibold">{runDuration}</span>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.columnsAnalyzed")}</span>
                  <span className="font-semibold">{formatMetricValue(columnCount)}</span>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.finalStage")}</span>
                  <span className="truncate font-semibold">{execution.stage ?? "--"}</span>
                </p>
              </div>
            </div>
            <div className="h-full rounded-xl border border-border/60 bg-card/55 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{t("recipeStudioPage.insights")}</p>
                <HugeiconsIcon
                  icon={Database02Icon}
                  className="size-4 text-muted-foreground"
                />
              </div>
              <div className="space-y-1.5 text-xs">
                {llmColumnCount > 0 && (
                  <p className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">{t("recipeStudioPage.llmColumns")}</span>
                    <span className="font-semibold">{formatMetricValue(llmColumnCount)}</span>
                  </p>
                )}
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.nullRate")}</span>
                  <span className="font-semibold">{nullRate?.toFixed(1) ?? "--"}%</span>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.sideEffectColumns")}</span>
                  <span className="font-semibold">{formatMetricValue(sideEffects.length)}</span>
                </p>
                {sideEffects.length > 0 && (
                  <div className="pt-0.5">
                    <div className="flex flex-wrap gap-1.5">
                      {sideEffects.map((name) => (
                        <Badge key={name} variant="outline">
                          {name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("recipeStudioPage.lowUniquenessFlags")}</span>
                  <span className="font-semibold">
                    {formatMetricValue(lowUniquenessColumns.length)}
                  </span>
                </p>
                {lowUniquenessColumns.length > 0 && (
                  <div className="pt-0.5">
                    <div className="flex flex-wrap gap-1.5">
                      {lowUniquenessColumns.slice(0, 3).map((name) => (
                        <Badge key={name} variant="outline">
                          {name}
                        </Badge>
                      ))}
                      {lowUniquenessColumns.length > 3 && (
                        <Badge variant="outline">
                          +{lowUniquenessColumns.length - 3} {t("recipeStudioPage.more")}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          {(llmColumnCount > 0 || modelUsageRows.length > 0) && (
            <div className="rounded-lg border border-border/60 bg-card/55 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{t("recipeStudioPage.modelUsage")}</p>
                <HugeiconsIcon icon={Flag02Icon} className="size-4 text-muted-foreground" />
              </div>
              {modelUsageRows.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("recipeStudioPage.noModelUsageYet")}</p>
              ) : (
                <div className="overflow-hidden rounded-md border border-border/60 bg-card/50">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("recipeStudioPage.model")}</TableHead>
                        <TableHead className="text-right">{t("recipeStudioPage.input")}</TableHead>
                        <TableHead className="text-right">{t("recipeStudioPage.output")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {modelUsageRows.map((usage) => (
                        <TableRow key={usage.model}>
                          <TableCell className="max-w-[calc(320px*var(--ui-space-scale,1))] truncate">{usage.model}</TableCell>
                          <TableCell className="text-right">
                            {formatMetricValue(usage.input)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatMetricValue(usage.output)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {sourceProgress?.source === "github" && (
        <div className="rounded-lg border border-border/60 bg-card/55 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{t("recipeStudioPage.sourceData")}</p>
            <HugeiconsIcon icon={GithubIcon} className="size-4 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {sourceProgress.status === "completed"
              ? t("recipeStudioPage.githubSourceComplete")
              : t("recipeStudioPage.crawlingGithubSource")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatSourceMessage(execution)}
          </p>
          <div className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <p className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t("recipeStudioPage.repo")}</span>
              <span className="truncate font-semibold">{sourceProgress.repo ?? "--"}</span>
            </p>
            <p className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t("recipeStudioPage.resource")}</span>
              <span className="font-semibold">
                {formatSourceResource(sourceProgress.resource)}
                {typeof sourceProgress.page === "number" ? t("recipeStudioPage.page", { page: sourceProgress.page }) : ""}
              </span>
            </p>
            <p className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t("recipeStudioPage.fetched")}</span>
              <span className="font-semibold">
                {formatMetricValue(sourceProgress.fetched_items)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t("recipeStudioPage.rateRemaining")}</span>
              <span className="font-semibold">
                {formatMetricValue(sourceProgress.rate_remaining)}
              </span>
            </p>
          </div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl corner-squircle border">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">{t("recipeStudioPage.terminalOutput")}</p>
          <p className="text-xs text-muted-foreground">{terminalLines.length} {t("recipeStudioPage.lines")}</p>
        </div>
        <div
          ref={terminalRef}
          className="max-h-72 overflow-auto bg-zinc-900/80 px-3 py-2 font-mono text-xs text-zinc-200"
          onScroll={onTerminalScroll}
        >
          {terminalLines.length === 0 ? (
            <p className="text-zinc-400">
              {isExecutionInProgress(execution.status)
                ? t("recipeStudioPage.waitingForLogs")
                : t("recipeStudioPage.noLogsCaptured")}
            </p>
          ) : (
            terminalLines.map((line, index) => (
              <p
                key={`${index}-${line.slice(0, 24)}`}
                className="whitespace-pre-wrap break-words leading-relaxed"
              >
                {line}
              </p>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
