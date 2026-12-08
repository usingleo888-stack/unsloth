// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { RecipePayload } from "@/features/recipe-studio";
import { translate } from "@/i18n";

// Templates are fetched under a same-origin CSP; small JSON files must not become data: URLs.
const structuredOutputsJinjaUrl = new URL(
  "./structured-outputs-jinja.json?no-inline",
  import.meta.url,
).href;
const pdfGroundedQaUrl = new URL(
  "./pdf-grounded-qa.json?no-inline",
  import.meta.url,
).href;
const instructionFromAnswerUrl = new URL(
  "./instruction-from-answer.json?no-inline",
  import.meta.url,
).href;
const textToPythonUrl = new URL(
  "./text-to-python.json?no-inline",
  import.meta.url,
).href;
const textToSqlUrl = new URL("./text-to-sql.json?no-inline", import.meta.url)
  .href;
const ocrDocumentExtractionUrl = new URL(
  "./ocr-document-extraction.json?no-inline",
  import.meta.url,
).href;
const githubSupportBotUrl = new URL(
  "./github-support-bot.json?no-inline",
  import.meta.url,
).href;
const booksAndDocumentsUrl = new URL(
  "./books-and-documents.json?no-inline",
  import.meta.url,
).href;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function toRecordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is Record<string, unknown> =>
    isRecord(item),
  );
}

function coerceRecipePayload(value: unknown): RecipePayload {
  if (!isRecord(value)) {
    throw new Error(translate("dataRecipesPage.templatePayloadIsInvalidJsonObject"));
  }

  const recipeSource = isRecord(value.recipe) ? value.recipe : value;
  if (!Array.isArray(recipeSource.columns)) {
    throw new Error(translate("dataRecipesPage.templatePayloadMustIncludeRecipeColumns"));
  }

  if (isRecord(value.recipe) && isRecord(value.run) && isRecord(value.ui)) {
    return value as unknown as RecipePayload;
  }

  const recipe: RecipePayload["recipe"] = {
    // biome-ignore lint/style/useNamingConvention: api schema
    model_providers: toRecordArray(recipeSource.model_providers),
    // biome-ignore lint/style/useNamingConvention: api schema
    mcp_providers: toRecordArray(recipeSource.mcp_providers),
    // biome-ignore lint/style/useNamingConvention: api schema
    model_configs: toRecordArray(recipeSource.model_configs),
    // biome-ignore lint/style/useNamingConvention: api schema
    seed_config: isRecord(recipeSource.seed_config)
      ? recipeSource.seed_config
      : undefined,
    // biome-ignore lint/style/useNamingConvention: api schema
    tool_configs: toRecordArray(recipeSource.tool_configs),
    columns: toRecordArray(recipeSource.columns),
    processors: toRecordArray(recipeSource.processors),
  };

  return {
    recipe,
    run: {
      rows: 5,
      preview: true,
      // biome-ignore lint/style/useNamingConvention: api schema
      output_formats: ["jsonl"],
    },
    ui: {
      nodes: [],
      edges: [],
    },
  };
}

async function loadPayloadFromUrl(url: string): Promise<RecipePayload> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(translate("dataRecipesPage.failedToFetchTemplatePayload", { status: response.status }));
  }
  const json = (await response.json()) as unknown;
  return coerceRecipePayload(json);
}

export type LearningRecipeDef = {
  id: string;
  title: string;
  description: string;
  loadPayload: () => Promise<RecipePayload>;
};

export const LEARNING_RECIPES: LearningRecipeDef[] = [
  {
    id: "structured-outputs-jinja",
    get title() { return translate("dataRecipesPage.structuredOutputsJinjaExpressions"); },
    get description() { return translate("dataRecipesPage.supportTicketTriageWithStructuredJson"); },
    loadPayload: () => loadPayloadFromUrl(structuredOutputsJinjaUrl),
  },
  {
    id: "pdf-grounded-qa",
    get title() { return translate("dataRecipesPage.pdfDocumentQa"); },
    get description() { return translate("dataRecipesPage.buildGroundedQuestionAnswerExamplesFrom"); },
    loadPayload: () => loadPayloadFromUrl(pdfGroundedQaUrl),
  },
  {
    id: "instruction-from-answer",
    get title() { return translate("dataRecipesPage.instructionFromAnswer"); },
    get description() { return translate("dataRecipesPage.useSeedAnswerColumnsToGenerate"); },
    loadPayload: () => loadPayloadFromUrl(instructionFromAnswerUrl),
  },
  {
    id: "text-to-python",
    get title() { return translate("dataRecipesPage.textToPython"); },
    get description() { return translate("dataRecipesPage.generateInstructionToCodeDataWith"); },
    loadPayload: () => loadPayloadFromUrl(textToPythonUrl),
  },
  {
    id: "text-to-sql",
    get title() { return translate("dataRecipesPage.textToSql"); },
    get description() { return translate("dataRecipesPage.generateSqlTasksAndRunnableSql"); },
    loadPayload: () => loadPayloadFromUrl(textToSqlUrl),
  },
  {
    id: "ocr-document-extraction",
    get title() { return translate("dataRecipesPage.ocrDocumentExtraction"); },
    get description() { return translate("dataRecipesPage.useImageContextToGenerateOcr"); },
    loadPayload: () => loadPayloadFromUrl(ocrDocumentExtractionUrl),
  },
  {
    id: "github-support-bot",
    get title() { return translate("dataRecipesPage.githubCrawler"); },
    get description() { return translate("dataRecipesPage.crawlRealGithubIssuesAndPrs"); },
    loadPayload: () => loadPayloadFromUrl(githubSupportBotUrl),
  },
  {
    id: "books-and-documents",
    get title() { return translate("dataRecipesPage.booksDocumentsToText"); },
    get description() { return translate("dataRecipesPage.extractEbooksPdfsAndOfficeFiles"); },
    loadPayload: () => loadPayloadFromUrl(booksAndDocumentsUrl),
  },
];
