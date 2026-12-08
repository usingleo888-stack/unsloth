// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { ReactElement } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AnalysisColumnStat } from "./executions-view-helpers";
import { useT } from "@/i18n";

type ExecutionColumnsTabProps = {
  analysisColumns: AnalysisColumnStat[];
};

export function ExecutionColumnsTab({
  analysisColumns,
}: ExecutionColumnsTabProps): ReactElement {
  const t = useT();
  return (
    <div className="mt-3 rounded-lg border p-3">
      <p className="mb-2 text-sm font-semibold">{t("recipeStudioPage.columnStatistics")}</p>
      {analysisColumns.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("recipeStudioPage.noColumnStatisticsYet")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("recipeStudioPage.column")}</TableHead>
              <TableHead>{t("recipeStudioPage.type")}</TableHead>
              <TableHead>{t("recipeStudioPage.dataType")}</TableHead>
              <TableHead>{t("recipeStudioPage.unique")}</TableHead>
              <TableHead>{t("recipeStudioPage.nulls")}</TableHead>
              <TableHead>{t("recipeStudioPage.inputTokAvg")}</TableHead>
              <TableHead>{t("recipeStudioPage.outputTokAvg")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analysisColumns.map((column) => (
              <TableRow key={column.column_name}>
                <TableCell>{column.column_name}</TableCell>
                <TableCell>{column.column_type}</TableCell>
                <TableCell>{column.simple_dtype}</TableCell>
                <TableCell>{column.num_unique ?? "--"}</TableCell>
                <TableCell>{column.num_null ?? "--"}</TableCell>
                <TableCell>{column.input_tokens_mean ?? "--"}</TableCell>
                <TableCell>{column.output_tokens_mean ?? "--"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
