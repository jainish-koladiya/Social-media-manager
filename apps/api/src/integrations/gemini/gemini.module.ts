import { Global, Module } from '@nestjs/common';

import {
  AiProviderError,
  LLM_PORT,
  type LlmPort,
  PRIMARY_SEARCH,
  type SearchPort,
} from '../../platform/ai';
import { APP_CONFIG, type AppConfig } from '../../platform/config';
import { GeminiGroundedSearch, GeminiLlm, type GeminiSettings } from './gemini.adapters';
import { GeminiClient } from './gemini.client';

const GEMINI_CLIENT = Symbol('GEMINI_CLIENT');
const GEMINI_SETTINGS = Symbol('GEMINI_SETTINGS');

/** Used when GEMINI_API_KEY is missing (local dev without AI): fails clearly per call. */
const notConfigured = (): never => {
  throw new AiProviderError('bad_request', 'GEMINI_API_KEY is not set.', 'gemini');
};

@Global()
@Module({
  providers: [
    {
      provide: GEMINI_SETTINGS,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): GeminiSettings => ({
        models: { fast: config.GEMINI_MODEL_FAST, lite: config.GEMINI_MODEL_LITE },
        prices: {
          inputPerMillion: config.GEMINI_PRICE_INPUT_PER_M,
          outputPerMillion: config.GEMINI_PRICE_OUTPUT_PER_M,
        },
        groundingPricePerRequest: config.GROUNDING_PRICE_PER_1K / 1000,
      }),
    },
    {
      provide: GEMINI_CLIENT,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): GeminiClient | null =>
        config.GEMINI_API_KEY
          ? new GeminiClient(config.GEMINI_API_KEY, config.GEMINI_THINKING_LEVEL)
          : null,
    },
    {
      provide: LLM_PORT,
      inject: [GEMINI_CLIENT, GEMINI_SETTINGS],
      useFactory: (client: GeminiClient | null, settings: GeminiSettings): LlmPort =>
        client ? new GeminiLlm(client, settings) : { generateJson: notConfigured },
    },
    {
      provide: PRIMARY_SEARCH,
      inject: [GEMINI_CLIENT, GEMINI_SETTINGS],
      useFactory: (client: GeminiClient | null, settings: GeminiSettings): SearchPort =>
        client
          ? new GeminiGroundedSearch(client, settings)
          : { name: 'gemini-grounding', available: false, search: notConfigured },
    },
  ],
  exports: [LLM_PORT, PRIMARY_SEARCH],
})
export class GeminiModule {}
