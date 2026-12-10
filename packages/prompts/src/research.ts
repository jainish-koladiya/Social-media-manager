import { PROMPT_VERSIONS, type Prompt, UNTRUSTED_RULE, untrusted } from './shared';

export const MAX_RESEARCH_FACTS = 8;

export interface ResearchPromptInput {
  topic: string;
  audience?: string;
  /** Prefer sources from the last N days. */
  recencyDays?: number;
}

/**
 * Used with Google Search grounding. The answer is plain text in a fixed
 * format (grounding and JSON mode do not combine on every model), parsed by
 * `parseResearchText`.
 */
export function buildResearchPrompt(input: ResearchPromptInput): Prompt {
  const recency = input.recencyDays
    ? `Prefer sources published in the last ${input.recencyDays} days.`
    : 'Prefer recent sources.';

  const system = [
    'You are a careful research assistant for a social media team.',
    'Search the web and report only facts you can attribute to a source.',
    'Never invent numbers, quotes, names or dates. If something is uncertain, leave it out.',
    UNTRUSTED_RULE,
  ].join('\n');

  const user = [
    'Research this topic for a social media post:',
    untrusted(input.topic, 600),
    input.audience ? `Audience: ${untrusted(input.audience, 200)}` : '',
    recency,
    '',
    'Reply in exactly this format and nothing else:',
    'SUMMARY: <two or three sentences>',
    'FACTS:',
    '- <one specific, verifiable fact per line, with numbers and dates where available>',
    `Give at most ${MAX_RESEARCH_FACTS} facts.`,
  ]
    .filter(Boolean)
    .join('\n');

  return { system, user, version: PROMPT_VERSIONS.research };
}

export interface ParsedResearch {
  summary: string;
  facts: string[];
}

/** Tolerant parser: handles markdown bold, `*` bullets and numbered lists. */
export function parseResearchText(text: string): ParsedResearch {
  const lines = text
    .replace(/\*\*/gu, '')
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

  let summary = '';
  const facts: string[] = [];
  let inFacts = false;

  for (const line of lines) {
    const summaryMatch = /^summary\s*:\s*(.*)$/iu.exec(line);
    if (summaryMatch) {
      summary = summaryMatch[1]?.trim() ?? '';
      inFacts = false;
      continue;
    }
    if (/^facts\s*:?\s*$/iu.test(line)) {
      inFacts = true;
      continue;
    }
    const bullet = /^(?:[-*•]|\d+[.)])\s+(.*)$/u.exec(line);
    if (bullet && (inFacts || summary)) {
      const fact = bullet[1]?.trim();
      if (fact) facts.push(fact);
      continue;
    }
    if (!inFacts && summary && facts.length === 0) {
      summary = `${summary} ${line}`.trim();
    }
  }

  if (!summary && facts.length === 0 && lines.length > 0) {
    summary = lines.join(' ').slice(0, 600);
  }

  return { summary, facts: facts.slice(0, MAX_RESEARCH_FACTS) };
}
