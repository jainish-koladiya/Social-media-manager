import { buildResearchPrompt, parseResearchText } from '@acs/prompts';

import {
  AiProviderError,
  type JsonRequest,
  type JsonResult,
  type LlmPort,
  type LlmUsage,
  type SearchInput,
  type SearchPort,
  type SearchResult,
  type TokenPrices,
  extractJson,
  toProviderJsonSchema,
  tokenCostUsd,
} from '../../platform/ai';
import type { GeminiClient, GeminiResponse } from './gemini.client';
import { mapGrounding } from './grounding';

export interface GeminiSettings {
  models: { fast: string; lite: string };
  prices: TokenPrices;
  groundingPricePerRequest: number;
}

function usageOf(
  response: GeminiResponse,
  model: string,
  settings: GeminiSettings,
  extraCost = 0,
): LlmUsage {
  return {
    provider: 'gemini',
    model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
    costUsd: tokenCostUsd(response, settings.prices) + extraCost,
    latencyMs: response.latencyMs,
  };
}

export class GeminiLlm implements LlmPort {
  constructor(
    private readonly client: GeminiClient,
    private readonly settings: GeminiSettings,
  ) {}

  async generateJson<T>(request: JsonRequest<T>): Promise<JsonResult<T>> {
    const model = this.settings.models[request.tier];
    const jsonSchema = toProviderJsonSchema(request.schema);
    const usage: LlmUsage[] = [];
    let prompt = request.user;
    let lastProblem = '';

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const response = await this.client.generate({
        model,
        system: request.system,
        user: prompt,
        jsonSchema,
        maxOutputTokens: request.maxOutputTokens,
        temperature: request.temperature,
      });
      usage.push(usageOf(response, model, this.settings));

      try {
        const parsed = request.schema.safeParse(extractJson(response.text));
        if (parsed.success) return { data: parsed.data, usage };
        lastProblem = parsed.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
          .join('; ');
      } catch (error) {
        lastProblem = error instanceof Error ? error.message : 'unparseable JSON';
      }

      prompt = `${request.user}\n\nYour previous reply was invalid (${lastProblem}). Reply again with only JSON that matches the schema.`;
    }

    throw new AiProviderError(
      'invalid_output',
      `Model output failed validation twice: ${lastProblem}`,
      'gemini',
    );
  }
}

export class GeminiGroundedSearch implements SearchPort {
  readonly name = 'gemini-grounding';
  readonly available = true;

  constructor(
    private readonly client: GeminiClient,
    private readonly settings: GeminiSettings,
  ) {}

  async search(input: SearchInput): Promise<SearchResult> {
    const prompt = buildResearchPrompt(input);
    const model = this.settings.models.fast;
    const response = await this.client.generate({
      model,
      system: prompt.system,
      user: prompt.user,
      googleSearch: true,
      maxOutputTokens: 2048,
      temperature: 0.2,
    });

    const parsed = parseResearchText(response.text);
    const mapped = mapGrounding(
      parsed.facts,
      response.grounding.chunks,
      response.grounding.supports,
    );

    return {
      provider: this.name,
      summary: parsed.summary,
      facts: parsed.facts.map((text, index) => ({
        text,
        sourceIndexes: mapped.factSources[index] ?? [],
      })),
      sources: mapped.sources,
      usage: [usageOf(response, model, this.settings, this.settings.groundingPricePerRequest)],
    };
  }
}
