// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type ReactElement, useEffect, useRef, useState } from "react";
import type { ModelConfig } from "../../types";
import { CollapsibleSectionTriggerButton } from "../shared/collapsible-section-trigger";
import { FieldLabel } from "../shared/field-label";
import { NameField } from "../shared/name-field";
import { LocalRecipeModelSelector } from "./local-recipe-model-selector";
import { useT } from "@/i18n";

type ModelConfigDialogProps = {
  config: ModelConfig;
  providerOptions: string[];
  localProviderNames: Set<string>;
  onUpdate: (patch: Partial<ModelConfig>) => void;
};

export function ModelConfigDialog({
  config,
  providerOptions,
  localProviderNames,
  onUpdate,
}: ModelConfigDialogProps): ReactElement {
  const t = useT();
  const isLinkedToLocal = localProviderNames.has(config.provider);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const modelId = `${config.id}-model`;
  const providerId = `${config.id}-provider`;
  const tempId = `${config.id}-temperature`;
  const topPId = `${config.id}-top-p`;
  const maxTokensId = `${config.id}-max-tokens`;
  const timeoutId = `${config.id}-timeout`;
  const extraBodyId = `${config.id}-inference-extra-body`;
  const skipHealthCheckId = `${config.id}-skip-health-check`;
  const providerAnchorRef = useRef<HTMLDivElement>(null);
  const providerInputRef = useRef(config.provider);
  // Sync the ref in an effect, not during render, to satisfy react-hooks/refs.
  useEffect(() => {
    providerInputRef.current = config.provider;
  }, [config.provider]);
  const updateField = <K extends keyof ModelConfig>(
    key: K,
    value: ModelConfig[K],
  ) => {
    onUpdate({ [key]: value } as Partial<ModelConfig>);
  };

  const applyProviderChange = (selectedProvider: string) => {
    const nextIsLocal = localProviderNames.has(selectedProvider);
    if (isLinkedToLocal !== nextIsLocal) {
      onUpdate({
        provider: selectedProvider,
        model: "",
        // biome-ignore lint/style/useNamingConvention: api schema
        gguf_variant: undefined,
      });
      return;
    }
    if (!nextIsLocal) {
      onUpdate({
        provider: selectedProvider,
        // biome-ignore lint/style/useNamingConvention: api schema
        gguf_variant: undefined,
      });
      return;
    }
    updateField("provider", selectedProvider);
  };

  return (
    <div className="space-y-4">
      <NameField
        label={t("recipeStudioPage.modelPresetName")}
        value={config.name}
        onChange={(value) => onUpdate({ name: value })}
      />
      <div className="rounded-lg border border-border/60 bg-muted/10 px-4 py-3">
        <p className="text-sm font-semibold text-foreground">
          {t("recipeStudioPage.setUpOneReusableModelChoice")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("recipeStudioPage.chooseTheProviderConnectionEnterThe")}
        </p>
      </div>
      <div className="grid gap-1.5">
        <FieldLabel
          label={t("recipeStudioPage.providerConnection")}
          htmlFor={providerId}
          hint={t("recipeStudioPage.chooseWhereThisModelShouldRun")}
        />
        <div ref={providerAnchorRef}>
          <Combobox
            items={providerOptions}
            filteredItems={providerOptions}
            filter={null}
            value={config.provider || null}
            onValueChange={(value) => applyProviderChange(value ?? "")}
            onInputValueChange={(value) => {
              providerInputRef.current = value;
            }}
            itemToStringValue={(value) => value}
            autoHighlight={true}
          >
            <ComboboxInput
              id={providerId}
              className="nodrag w-full"
              placeholder={t("recipeStudioPage.chooseAProviderConnection")}
              onBlur={() => {
                const next = providerInputRef.current;
                if (next !== config.provider) {
                  applyProviderChange(next);
                }
              }}
            />
            <ComboboxContent anchor={providerAnchorRef}>
              <ComboboxEmpty>{t("recipeStudioPage.noProvidersFound")}</ComboboxEmpty>
              <ComboboxList>
                {(provider: string) => (
                  <ComboboxItem key={provider} value={provider}>
                    {provider}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </div>
        <p className="text-xs text-muted-foreground">
          {providerOptions.length === 0
            ? t("recipeStudioPage.addAProviderConnectionStepFirst")
            : t("recipeStudioPage.matchingBlocksAreLinkedAutomaticallyOn")}
        </p>
      </div>
      <div className="grid gap-1.5">
        <FieldLabel
          label={t("recipeStudioPage.modelId")}
          htmlFor={modelId}
          hint={
            isLinkedToLocal
              ? t("recipeStudioPage.chooseTheLocalModelRecipesShould")
              : t("recipeStudioPage.theExactModelNameSentTo")
          }
        />
        {isLinkedToLocal ? (
          <LocalRecipeModelSelector
            inputId={modelId}
            value={
              config.model.trim().toLowerCase() === "local" ? "" : config.model
            }
            ggufVariant={config.gguf_variant}
            onChange={(model, variant) =>
              onUpdate({
                model,
                // biome-ignore lint/style/useNamingConvention: api schema
                gguf_variant: variant ?? undefined,
              })
            }
          />
        ) : (
          <Input
            id={modelId}
            className="nodrag"
            placeholder="gpt-4o-mini"
            value={config.model}
            onChange={(event) =>
              onUpdate({
                model: event.target.value,
                // biome-ignore lint/style/useNamingConvention: api schema
                gguf_variant: undefined,
              })
            }
          />
        )}
        {isLinkedToLocal ? (
          <p className="text-xs text-muted-foreground">
            {t("recipeStudioPage.recipesWillLoadThisModelAutomatically")}
          </p>
        ) : null}
      </div>
      <div className="grid gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {t("recipeStudioPage.defaultGenerationSettings")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("recipeStudioPage.theseDefaultsAreReusedAnywhereYou")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.temperature")}
              htmlFor={tempId}
              hint={t("recipeStudioPage.higherValuesMakeResponsesMoreVaried")}
            />
            <Input
              id={tempId}
              className="nodrag"
              value={config.inference_temperature ?? ""}
              onChange={(event) =>
                updateField("inference_temperature", event.target.value)
              }
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label="Top-p"
              htmlFor={topPId}
              hint={t("recipeStudioPage.useThisToLimitHowBroad")}
            />
            <Input
              id={topPId}
              className="nodrag"
              value={config.inference_top_p ?? ""}
              onChange={(event) =>
                updateField("inference_top_p", event.target.value)
              }
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.maxTokens")}
              htmlFor={maxTokensId}
              hint={t("recipeStudioPage.maximumLengthOfTheModelResponse")}
            />
            <Input
              id={maxTokensId}
              className="nodrag"
              value={config.inference_max_tokens ?? ""}
              onChange={(event) =>
                updateField("inference_max_tokens", event.target.value)
              }
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.timeoutSeconds")}
              htmlFor={timeoutId}
              hint={t("recipeStudioPage.howLongToWaitBeforeA")}
            />
            <Input
              id={timeoutId}
              className="nodrag"
              value={config.inference_timeout ?? ""}
              onChange={(event) =>
                updateField("inference_timeout", event.target.value)
              }
            />
          </div>
        </div>
      </div>
      <Collapsible open={optionalOpen} onOpenChange={setOptionalOpen}>
        <CollapsibleTrigger asChild={true}>
          <CollapsibleSectionTriggerButton
            label={t("recipeStudioPage.advancedRequestFields")}
            open={optionalOpen}
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 space-y-4">
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.advancedRequestFieldsJson")}
              htmlFor={extraBodyId}
              hint={t("recipeStudioPage.extraRequestFieldsToSendWith")}
            />
            <Textarea
              id={extraBodyId}
              className="corner-squircle nodrag"
              placeholder='{"top_k": 20, "min_p": 0.0}'
              value={config.inference_extra_body ?? ""}
              onChange={(event) =>
                updateField("inference_extra_body", event.target.value)
              }
            />
          </div>
          <label
            htmlFor={skipHealthCheckId}
            className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"
          >
            <Checkbox
              id={skipHealthCheckId}
              checked={config.skip_health_check ?? false}
              onCheckedChange={(value) =>
                updateField("skip_health_check", Boolean(value))
              }
            />
            {t("recipeStudioPage.skipConnectionCheck")}
          </label>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
