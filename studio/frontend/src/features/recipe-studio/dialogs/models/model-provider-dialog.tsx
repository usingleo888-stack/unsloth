// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type ReactElement, useMemo, useState } from "react";
import type { ModelProviderConfig } from "../../types";
import {
  MODEL_PROVIDER_TYPE_OPTIONS,
  normalizeModelProviderType,
} from "../../utils/model-provider-types";
import { CollapsibleSectionTriggerButton } from "../shared/collapsible-section-trigger";
import { FieldLabel } from "../shared/field-label";
import { NameField } from "../shared/name-field";
import { useT } from "@/i18n";

type ModelProviderDialogProps = {
  config: ModelProviderConfig;
  onUpdate: (patch: Partial<ModelProviderConfig>) => void;
};

export function ModelProviderDialog({
  config,
  onUpdate,
}: ModelProviderDialogProps): ReactElement {
  const t = useT();
  const [optionalOpen, setOptionalOpen] = useState(false);
  const isLocal = config.is_local ?? false;
  const endpointId = `${config.id}-endpoint`;
  const providerTypeId = `${config.id}-provider-type`;
  const apiKeyEnvId = `${config.id}-api-key-env`;
  const apiKeyId = `${config.id}-api-key`;
  const extraHeadersId = `${config.id}-extra-headers`;
  const extraBodyId = `${config.id}-extra-body`;
  const providerType =
    normalizeModelProviderType(config.provider_type) || "openai";
  const providerTypeOptions = useMemo<
    Array<{ value: string; label: string }>
  >(() => {
    if (
      MODEL_PROVIDER_TYPE_OPTIONS.some(
        (option) => option.value === providerType,
      )
    ) {
      return [...MODEL_PROVIDER_TYPE_OPTIONS];
    }
    return [
      { value: providerType, label: providerType },
      ...MODEL_PROVIDER_TYPE_OPTIONS,
    ];
  }, [providerType]);
  const updateField = <K extends keyof ModelProviderConfig>(
    key: K,
    value: ModelProviderConfig[K],
  ) => {
    onUpdate({ [key]: value } as Partial<ModelProviderConfig>);
  };

  return (
    <div className="space-y-4">
      <NameField
        label={t("recipeStudioPage.connectionName")}
        value={config.name}
        onChange={(value) => onUpdate({ name: value })}
      />

      <div className="grid gap-1.5">
        <p className="text-sm font-semibold text-foreground">{t("recipeStudioPage.modelSource")}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`rounded-xl border px-4 py-3 text-left transition-colors ${
              isLocal
                ? "border-ring-strong bg-wash-5"
                : "border-border/60 bg-muted/10 hover:border-border"
            }`}
            onClick={() =>
              onUpdate({
                is_local: true,
                endpoint: "",
                api_key: "",
                api_key_env: "",
                extra_headers: "",
                extra_body: "",
              })
            }
          >
            <p className="text-sm font-semibold text-foreground">{t("recipeStudioPage.localModel")}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("recipeStudioPage.useTheModelLoadedInThe")}
            </p>
          </button>
          <button
            type="button"
            className={`rounded-xl border px-4 py-3 text-left transition-colors ${
              !isLocal
                ? "border-ring-strong bg-wash-5"
                : "border-border/60 bg-muted/10 hover:border-border"
            }`}
            onClick={() => onUpdate({ is_local: false })}
          >
            <p className="text-sm font-semibold text-foreground">
              {t("recipeStudioPage.externalEndpoint")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("recipeStudioPage.connectToAnApiLikeOpenai")}
            </p>
          </button>
        </div>
      </div>
      {isLocal ? (
        <div className="rounded-lg border border-border/60 bg-muted/10 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">{t("recipeStudioPage.readyToGo")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("recipeStudioPage.recipesWillUseWhateverModelIs")}
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border/60 bg-muted/10 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">
              {t("recipeStudioPage.startWithTheEndpointYouWant")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("recipeStudioPage.mostConnectionsOnlyNeedAnEndpoint")}
            </p>
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.endpoint")}
              htmlFor={endpointId}
              hint={t("recipeStudioPage.baseUrlForTheModelService")}
            />
            <Input
              id={endpointId}
              className="nodrag"
              placeholder="https://..."
              value={config.endpoint}
              onChange={(event) => updateField("endpoint", event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.providerType")}
              htmlFor={providerTypeId}
              hint={t("recipeStudioPage.sdkUsedForApiCallsMost")}
            />
            <Select
              value={providerType}
              onValueChange={(value) => updateField("provider_type", value)}
            >
              <SelectTrigger id={providerTypeId} className="nodrag">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {providerTypeOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <FieldLabel
              label={t("recipeStudioPage.apiKeyOptional")}
              htmlFor={apiKeyId}
              hint={t("recipeStudioPage.pasteAKeyHereOrUse")}
            />
            <Input
              id={apiKeyId}
              className="nodrag"
              data-reload-snapshot-sensitive
              value={config.api_key ?? ""}
              onChange={(event) => updateField("api_key", event.target.value)}
            />
          </div>
          <Collapsible open={optionalOpen} onOpenChange={setOptionalOpen}>
            <CollapsibleTrigger asChild={true}>
              <CollapsibleSectionTriggerButton
                label={t("recipeStudioPage.advancedRequestOverrides")}
                open={optionalOpen}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-4">
              <div className="grid gap-1.5">
                <FieldLabel
                  label={t("recipeStudioPage.apiKeyEnvironmentVariable")}
                  htmlFor={apiKeyEnvId}
                  hint={t("recipeStudioPage.nameOfTheEnvironmentVariableThat")}
                />
                <Input
                  id={apiKeyEnvId}
                  className="nodrag"
                  placeholder="OPENAI_API_KEY"
                  value={config.api_key_env ?? ""}
                  onChange={(event) =>
                    updateField("api_key_env", event.target.value)
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <FieldLabel
                  label={t("recipeStudioPage.extraHeadersJson")}
                  htmlFor={extraHeadersId}
                  hint={t("recipeStudioPage.optionalHeadersToSendWithEvery")}
                />
                <Textarea
                  id={extraHeadersId}
                  className="corner-squircle nodrag"
                  data-reload-snapshot-sensitive
                  placeholder='{"X-Header": "value"}'
                  value={config.extra_headers ?? ""}
                  onChange={(event) =>
                    updateField("extra_headers", event.target.value)
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <FieldLabel
                  label={t("recipeStudioPage.extraBodyJson")}
                  htmlFor={extraBodyId}
                  hint={t("recipeStudioPage.optionalRequestFieldsToSendEvery")}
                />
                <Textarea
                  id={extraBodyId}
                  className="corner-squircle nodrag"
                  data-reload-snapshot-sensitive
                  placeholder='{"key": "value"}'
                  value={config.extra_body ?? ""}
                  onChange={(event) =>
                    updateField("extra_body", event.target.value)
                  }
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </>
      )}
    </div>
  );
}
