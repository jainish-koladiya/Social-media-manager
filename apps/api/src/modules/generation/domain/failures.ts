import { AiProviderError } from '../../../platform/ai';
import { WriterOutputError } from './writer-output';

export interface RunFailure {
  code: string;
  /** Shown to the user. */
  message: string;
  retryable: boolean;
}

const REFUNDED = 'Your credits were refunded.';

/** Decides whether a failed step is retried by the queue and what the user sees. */
export function describeFailure(error: unknown): RunFailure {
  if (error instanceof AiProviderError) {
    if (error.kind === 'invalid_output') {
      return {
        code: 'AI_INVALID_OUTPUT',
        message: `We could not produce valid posts for this idea. ${REFUNDED} Try rephrasing it.`,
        retryable: false,
      };
    }
    if (error.kind === 'bad_request') {
      return {
        code: 'AI_REJECTED',
        message: `The AI service rejected this request. ${REFUNDED}`,
        retryable: false,
      };
    }
    return {
      code: 'AI_UNAVAILABLE',
      message: `The AI service is busy right now. ${REFUNDED} Please try again in a minute.`,
      retryable: true,
    };
  }
  if (error instanceof WriterOutputError) {
    return {
      code: 'AI_INVALID_OUTPUT',
      message: `We could not produce posts for every platform. ${REFUNDED} Try again.`,
      retryable: false,
    };
  }
  return {
    code: 'INTERNAL',
    message: `Something went wrong while creating your posts. ${REFUNDED}`,
    retryable: true,
  };
}

export const TIMEOUT_FAILURE: RunFailure = {
  code: 'TIMEOUT',
  message: `This run took too long and was stopped. ${REFUNDED}`,
  retryable: false,
};
