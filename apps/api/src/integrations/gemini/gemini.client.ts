import { GoogleGenAI } from '@google/genai';

import { AiProviderError, classifyStatus } from '../../platform/ai';
import type { GroundingChunk, GroundingSupport } from './grounding';

export interface GeminiRequest {
  model: string;
  system: string;
  user: string;
  maxOutputTokens: number;
  temperature?: number;
  /** JSON Schema for structured output. */
  jsonSchema?: Record<string, unknown>;
  /** Enable the Google Search grounding tool. */
  googleSearch?: boolean;
}

export interface GeminiResponse {
  text: string;
  inputTokens: number;
  /** Visible output plus thinking tokens (both are billed as output). */
  outputTokens: number;
  latencyMs: number;
  grounding: { chunks: GroundingChunk[]; supports: GroundingSupport[] };
}

/** Minimal shape of the SDK response we rely on; insulates us from SDK typing churn. */
interface SdkResponse {
  text?: string;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
  candidates?: Array<{
    finishReason?: string;
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      groundingSupports?: Array<{
        segment?: { text?: string };
        groundingChunkIndices?: number[];
      }>;
    };
  }>;
}

const REQUEST_TIMEOUT_MS = 90_000;

export class GeminiClient {
  private readonly ai: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly thinkingLevel: 'low' | 'high' | null,
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async generate(request: GeminiRequest): Promise<GeminiResponse> {
    const config: Record<string, unknown> = {
      systemInstruction: request.system,
      maxOutputTokens: request.maxOutputTokens,
      temperature: request.temperature ?? 0.7,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    };
    if (request.jsonSchema) {
      config['responseMimeType'] = 'application/json';
      config['responseJsonSchema'] = request.jsonSchema;
    }
    if (request.googleSearch) config['tools'] = [{ googleSearch: {} }];
    if (this.thinkingLevel) config['thinkingConfig'] = { thinkingLevel: this.thinkingLevel };

    const started = Date.now();
    let response: SdkResponse;
    try {
      response = (await this.ai.models.generateContent({
        model: request.model,
        contents: request.user,
        config,
      } as Parameters<GoogleGenAI['models']['generateContent']>[0])) as SdkResponse;
    } catch (error) {
      const status = (error as { status?: unknown }).status;
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      throw new AiProviderError(
        isTimeout ? 'unavailable' : classifyStatus(typeof status === 'number' ? status : undefined),
        `Gemini request failed: ${error instanceof Error ? error.message : String(error)}`,
        'gemini',
        { cause: error },
      );
    }

    const text = response.text ?? '';
    if (!text.trim()) {
      const reason = response.candidates?.[0]?.finishReason ?? 'unknown';
      throw new AiProviderError(
        'invalid_output',
        `Gemini returned no text (finish: ${reason}).`,
        'gemini',
      );
    }

    const usage = response.usageMetadata ?? {};
    const metadata = response.candidates?.[0]?.groundingMetadata;
    return {
      text,
      inputTokens: usage.promptTokenCount ?? 0,
      outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
      latencyMs: Date.now() - started,
      grounding: {
        chunks: (metadata?.groundingChunks ?? []).map((chunk) => ({
          uri: chunk.web?.uri ?? null,
          title: chunk.web?.title ?? null,
        })),
        supports: (metadata?.groundingSupports ?? []).map((support) => ({
          text: support.segment?.text ?? '',
          chunkIndexes: support.groundingChunkIndices ?? [],
        })),
      },
    };
  }
}
