// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  BalanceScaleIcon,
  Clock01Icon,
  CodeIcon,
  CodeSimpleIcon,
  DiceFaces03Icon,
  DocumentAttachmentIcon,
  DocumentCodeIcon,
  EqualSignIcon,
  FingerPrintIcon,
  FunctionIcon,
  GithubIcon,
  Plug01Icon,
  Parabola02Icon,
  PencilEdit02Icon,
  Plant01Icon,
  Shield02Icon,
  Tag01Icon,
  TagsIcon,
  UserAccountIcon,
} from "@hugeicons/core-free-icons";
import type {
  LlmType,
  NodeConfig,
  SamplerType,
  SeedSourceType,
} from "../types";
import {
  makeExpressionConfig,
  makeLlmConfig,
  makeMarkdownNoteConfig,
  makeModelConfig,
  makeModelProviderConfig,
  makeToolProfileConfig,
  makeSamplerConfig,
  makeSeedConfig,
  makeValidatorConfig,
} from "../utils";
import { translate } from "@/i18n";

export type BlockKind =
  | "sampler"
  | "llm"
  | "validator"
  | "expression"
  | "seed"
  | "note";
export type ValidatorBlockType =
  | "validator_python"
  | "validator_sql"
  | "validator_oxc"
  | "validator_json"
  | "validator_markdown";

export type BlockType =
  | SamplerType
  | LlmType
  | ValidatorBlockType
  | "expression"
  | "markdown_note"
  | "seed"
  | "seed_hf"
  | "seed_local"
  | "seed_unstructured"
  | "seed_github"
  | "model_provider"
  | "model_config"
  | "tool_config";

export type SeedBlockType =
  | "seed_hf"
  | "seed_local"
  | "seed_unstructured"
  | "seed_github";

type IconType = typeof CodeIcon;

export type BlockGroup = {
  kind: BlockKind;
  title: string;
  description: string;
  icon: IconType;
};

export type BlockDialogKey =
  | "seed"
  | "markdown_note"
  | "category"
  | "subcategory"
  | "uniform"
  | "gaussian"
  | "bernoulli"
  | "datetime"
  | "timedelta"
  | "uuid"
  | "person"
  | "llm"
  | "validator"
  | "model_provider"
  | "model_config"
  | "tool_config"
  | "expression";

export type BlockDefinition = {
  kind: BlockKind;
  type: BlockType;
  title: string;
  description: string;
  icon: IconType;
  dialogKey: BlockDialogKey;
  createConfig: (id: string, existing: NodeConfig[]) => NodeConfig;
};

export const BLOCK_GROUPS: BlockGroup[] = [
  {
    kind: "sampler",
    get title() { return translate("recipeStudioPage.generatedFields"); },
    get description() { return translate("recipeStudioPage.createFieldsFromListsRangesAnd"); },
    icon: DiceFaces03Icon,
  },
  {
    kind: "seed",
    get title() { return translate("recipeStudioPage.sourceData"); },
    get description() { return translate("recipeStudioPage.startFromAnExistingDatasetOr"); },
    icon: Plant01Icon,
  },
  {
    kind: "llm",
    get title() { return translate("recipeStudioPage.aiGeneration"); },
    get description() { return translate("recipeStudioPage.generateContentConnectModelsAndManage"); },
    icon: PencilEdit02Icon,
  },
  {
    kind: "validator",
    get title() { return translate("recipeStudioPage.checks"); },
    get description() { return translate("recipeStudioPage.lintOrFilterGeneratedCodeAs"); },
    icon: Shield02Icon,
  },
  {
    kind: "expression",
    get title() { return translate("recipeStudioPage.formulas"); },
    get description() { return translate("recipeStudioPage.buildAFieldFromOtherFields"); },
    icon: FunctionIcon,
  },
  {
    kind: "note",
    get title() { return translate("recipeStudioPage.notes"); },
    get description() { return translate("recipeStudioPage.addMarkdownNotesToDocumentYour"); },
    icon: PencilEdit02Icon,
  },
];

const BLOCK_DEFINITIONS: BlockDefinition[] = [
  {
    kind: "seed",
    type: "seed_hf",
    get title() { return translate("recipeStudioPage.huggingFaceDataset"); },
    get description() { return translate("recipeStudioPage.useRowsFromAHuggingFace"); },
    icon: Plant01Icon,
    dialogKey: "seed",
    createConfig: (id, existing) => makeSeedConfig(id, existing, "hf"),
  },
  {
    kind: "seed",
    type: "seed_local",
    get title() { return translate("recipeStudioPage.csvOrJsonFile"); },
    get description() { return translate("recipeStudioPage.uploadCsvJsonJsonlOrParquet"); },
    icon: DocumentCodeIcon,
    dialogKey: "seed",
    createConfig: (id, existing) => makeSeedConfig(id, existing, "local"),
  },
  {
    kind: "seed",
    type: "seed_unstructured",
    get title() { return translate("recipeStudioPage.documentFile"); },
    get description() { return translate("recipeStudioPage.uploadDocumentsEbooksSpreadsheetsOrSlides"); },
    icon: DocumentAttachmentIcon,
    dialogKey: "seed",
    createConfig: (id, existing) => makeSeedConfig(id, existing, "unstructured"),
  },
  {
    kind: "seed",
    type: "seed_github",
    get title() { return translate("recipeStudioPage.githubRepositories"); },
    get description() { return translate("recipeStudioPage.crawlIssuesPullRequestsAndCommits"); },
    icon: GithubIcon,
    dialogKey: "seed",
    createConfig: (id, existing) => makeSeedConfig(id, existing, "github_repo"),
  },
  {
    kind: "sampler",
    type: "category",
    get title() { return translate("recipeStudioPage.category"); },
    get description() { return translate("recipeStudioPage.generateValuesFromAListYou"); },
    icon: Tag01Icon,
    dialogKey: "category",
    createConfig: (id, existing) => makeSamplerConfig(id, "category", existing),
  },
  {
    kind: "sampler",
    type: "subcategory",
    get title() { return translate("recipeStudioPage.subcategory"); },
    get description() { return translate("recipeStudioPage.generateValuesFromGroupsYouDefine"); },
    icon: TagsIcon,
    dialogKey: "subcategory",
    createConfig: (id, existing) => makeSamplerConfig(id, "subcategory", existing),
  },
  {
    kind: "sampler",
    type: "uniform",
    get title() { return translate("recipeStudioPage.randomNumber"); },
    get description() { return translate("recipeStudioPage.generateANumberAnywhereBetweenA"); },
    icon: EqualSignIcon,
    dialogKey: "uniform",
    createConfig: (id, existing) => makeSamplerConfig(id, "uniform", existing),
  },
  {
    kind: "sampler",
    type: "gaussian",
    get title() { return translate("recipeStudioPage.bellCurveNumber"); },
    get description() { return translate("recipeStudioPage.generateNumbersAroundAnAverageValue"); },
    icon: Parabola02Icon,
    dialogKey: "gaussian",
    createConfig: (id, existing) => makeSamplerConfig(id, "gaussian", existing),
  },
  {
    kind: "sampler",
    type: "bernoulli",
    get title() { return translate("recipeStudioPage.yesNoValue"); },
    get description() { return translate("recipeStudioPage.generateABinaryResultFromA"); },
    icon: EqualSignIcon,
    dialogKey: "bernoulli",
    createConfig: (id, existing) => makeSamplerConfig(id, "bernoulli", existing),
  },
  {
    kind: "sampler",
    type: "datetime",
    get title() { return translate("recipeStudioPage.dateAndTime"); },
    get description() { return translate("recipeStudioPage.generateTimestampsInsideADateRange"); },
    icon: Clock01Icon,
    dialogKey: "datetime",
    createConfig: (id, existing) => makeSamplerConfig(id, "datetime", existing),
  },
  {
    kind: "sampler",
    type: "timedelta",
    get title() { return translate("recipeStudioPage.timeOffset"); },
    get description() { return translate("recipeStudioPage.generateATimeDifferenceFromAnother"); },
    icon: Clock01Icon,
    dialogKey: "timedelta",
    createConfig: (id, existing) => makeSamplerConfig(id, "timedelta", existing),
  },
  {
    kind: "sampler",
    type: "uuid",
    get title() { return translate("recipeStudioPage.uniqueId"); },
    get description() { return translate("recipeStudioPage.generateUniqueIdentifiers"); },
    icon: FingerPrintIcon,
    dialogKey: "uuid",
    createConfig: (id, existing) => makeSamplerConfig(id, "uuid", existing),
  },
  {
    kind: "sampler",
    type: "person",
    get title() { return translate("recipeStudioPage.syntheticPerson"); },
    get description() { return translate("recipeStudioPage.generateRealisticPersonDetails"); },
    icon: UserAccountIcon,
    dialogKey: "person",
    createConfig: (id, existing) => makeSamplerConfig(id, "person", existing),
  },
  {
    kind: "llm",
    type: "text",
    get title() { return translate("recipeStudioPage.aiText"); },
    get description() { return translate("recipeStudioPage.generateTextFromYourPrompt"); },
    icon: PencilEdit02Icon,
    dialogKey: "llm",
    createConfig: (id, existing) => makeLlmConfig(id, "text", existing),
  },
  {
    kind: "llm",
    type: "structured",
    get title() { return translate("recipeStudioPage.aiStructuredData"); },
    get description() { return translate("recipeStudioPage.generateJsonThatFollowsAResponse"); },
    icon: CodeIcon,
    dialogKey: "llm",
    createConfig: (id, existing) => makeLlmConfig(id, "structured", existing),
  },
  {
    kind: "llm",
    type: "code",
    get title() { return translate("recipeStudioPage.aiCode"); },
    get description() { return translate("recipeStudioPage.generateCodeInTheLanguageYou"); },
    icon: CodeSimpleIcon,
    dialogKey: "llm",
    createConfig: (id, existing) => makeLlmConfig(id, "code", existing),
  },
  {
    kind: "llm",
    type: "judge",
    get title() { return translate("recipeStudioPage.aiScorer"); },
    get description() { return translate("recipeStudioPage.scoreOutputsAgainstYourCriteria"); },
    icon: BalanceScaleIcon,
    dialogKey: "llm",
    createConfig: (id, existing) => makeLlmConfig(id, "judge", existing),
  },
  {
    kind: "llm",
    type: "model_provider",
    get title() { return translate("recipeStudioPage.providerConnection"); },
    get description() { return translate("recipeStudioPage.chooseWhereModelRequestsGoAnd"); },
    icon: Shield02Icon,
    dialogKey: "model_provider",
    createConfig: (id, existing) => makeModelProviderConfig(id, existing),
  },
  {
    kind: "llm",
    type: "model_config",
    get title() { return translate("recipeStudioPage.modelPreset"); },
    get description() { return translate("recipeStudioPage.pickAModelAndSaveReusable"); },
    icon: Plant01Icon,
    dialogKey: "model_config",
    createConfig: (id, existing) => makeModelConfig(id, existing),
  },
  {
    kind: "llm",
    type: "tool_config",
    get title() { return translate("recipeStudioPage.toolAccess"); },
    get description() { return translate("recipeStudioPage.chooseWhichToolsAnAiStep"); },
    icon: Plug01Icon,
    dialogKey: "tool_config",
    createConfig: (id, existing) => makeToolProfileConfig(id, existing),
  },
  {
    kind: "validator",
    type: "validator_python",
    get title() { return translate("recipeStudioPage.pythonCheck"); },
    get description() { return translate("recipeStudioPage.lintGeneratedPythonAndFilterOut"); },
    icon: Shield02Icon,
    dialogKey: "validator",
    createConfig: (id, existing) =>
      makeValidatorConfig(id, "code", "python", existing),
  },
  {
    kind: "validator",
    type: "validator_sql",
    get title() { return translate("recipeStudioPage.sqlCheck"); },
    get description() { return translate("recipeStudioPage.lintGeneratedSqlAndFilterOut"); },
    icon: Shield02Icon,
    dialogKey: "validator",
    createConfig: (id, existing) =>
      makeValidatorConfig(id, "code", "sql:sqlite", existing),
  },
  {
    kind: "validator",
    type: "validator_oxc",
    get title() { return translate("recipeStudioPage.jsTsCheck"); },
    get description() { return translate("recipeStudioPage.lintGeneratedJavascriptOrTypescriptAnd"); },
    icon: Shield02Icon,
    dialogKey: "validator",
    createConfig: (id, existing) =>
      makeValidatorConfig(id, "oxc", "javascript", existing),
  },
  {
    kind: "validator",
    type: "validator_json",
    get title() { return translate("recipeStudioPage.jsonCheck"); },
    get description() { return translate("recipeStudioPage.verifyAFieldContainsValidJson"); },
    icon: Shield02Icon,
    dialogKey: "validator",
    createConfig: (id, existing) =>
      makeValidatorConfig(id, "json", "json", existing),
  },
  {
    kind: "validator",
    type: "validator_markdown",
    get title() { return translate("recipeStudioPage.markdownCheck"); },
    get description() { return translate("recipeStudioPage.verifyAFieldContainsWellFormed"); },
    icon: Shield02Icon,
    dialogKey: "validator",
    createConfig: (id, existing) =>
      makeValidatorConfig(id, "markdown", "markdown", existing),
  },
  {
    kind: "expression",
    type: "expression",
    get title() { return translate("recipeStudioPage.formula"); },
    get description() { return translate("recipeStudioPage.buildOrTransformAFieldUsing"); },
    icon: FunctionIcon,
    dialogKey: "expression",
    createConfig: (id, existing) => makeExpressionConfig(id, existing),
  },
  {
    kind: "note",
    type: "markdown_note",
    get title() { return translate("recipeStudioPage.note"); },
    get description() { return translate("recipeStudioPage.addANoteToTheCanvas"); },
    icon: PencilEdit02Icon,
    dialogKey: "markdown_note",
    createConfig: (id, existing) => makeMarkdownNoteConfig(id, existing),
  },
];

export function getBlocksForKind(kind: BlockKind): BlockDefinition[] {
  return BLOCK_DEFINITIONS.filter((block) => block.kind === kind);
}

export function getBlockDefinition(
  kind: BlockKind,
  type: BlockType,
): BlockDefinition | null {
  return (
    BLOCK_DEFINITIONS.find((block) => block.kind === kind && block.type === type) ??
    null
  );
}

export function getBlockDefinitionForConfig(
  config: NodeConfig | null,
): BlockDefinition | null {
  if (!config) {
    return null;
  }
  if (config.kind === "seed") {
    const seedType: Record<SeedSourceType, SeedBlockType> = {
      hf: "seed_hf",
      local: "seed_local",
      unstructured: "seed_unstructured",
      github_repo: "seed_github",
    };
    return getBlockDefinition("seed", seedType[config.seed_source_type ?? "hf"]);
  }
  if (config.kind === "sampler") {
    const samplerType =
      config.sampler_type === "person_from_faker" ? "person" : config.sampler_type;
    return getBlockDefinition("sampler", samplerType);
  }
  if (config.kind === "llm") {
    return getBlockDefinition("llm", config.llm_type);
  }
  if (config.kind === "validator") {
    if (config.validator_type === "json") {
      return getBlockDefinition("validator", "validator_json");
    }
    if (config.validator_type === "markdown") {
      return getBlockDefinition("validator", "validator_markdown");
    }
    if (config.validator_type === "oxc") {
      return getBlockDefinition("validator", "validator_oxc");
    }
    const isSql = config.code_lang.startsWith("sql:");
    return getBlockDefinition(
      "validator",
      isSql ? "validator_sql" : "validator_python",
    );
  }
  if (config.kind === "model_provider") {
    return getBlockDefinition("llm", "model_provider");
  }
  if (config.kind === "model_config") {
    return getBlockDefinition("llm", "model_config");
  }
  if (config.kind === "tool_config") {
    return getBlockDefinition("llm", "tool_config");
  }
  if (config.kind === "markdown_note") {
    return getBlockDefinition("note", "markdown_note");
  }
  return getBlockDefinition("expression", "expression");
}
