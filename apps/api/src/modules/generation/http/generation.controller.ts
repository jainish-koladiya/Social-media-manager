import {
  type CreateIdeaRequest,
  CreateIdeaRequestSchema,
  type CreateIdeaResponse,
  type Run,
  type RunEvent,
  RunEventSchema,
  type SessionUser,
} from '@acs/contracts';
import {
  Body,
  Controller,
  Get,
  type MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';

import { Errors, ZodPipe } from '../../../platform/http';
import {
  CurrentMembership,
  CurrentUser,
  Idempotent,
  type Membership,
  MinRole,
  RateLimit,
} from '../../../platform/security';
import { StudioService } from '../../studio';
import { WorkspaceGuard } from '../../workspace';
import { GenerationService } from '../application/generation.service';
import { RunEventsService } from '../application/run-events.service';

const HEARTBEAT_MS = 20_000;

function initialEvent(run: Run): RunEvent {
  const at = new Date().toISOString();
  if (run.status === 'done') return { type: 'done', runId: run.id, ideaId: run.ideaId, at };
  if (run.status === 'failed') {
    return {
      type: 'failed',
      runId: run.id,
      code: 'FAILED',
      message: run.error ?? 'Run failed.',
      at,
    };
  }
  return { type: 'status', runId: run.id, status: run.status, at };
}

@UseGuards(WorkspaceGuard)
@Controller('v1/workspaces/:workspaceId')
export class GenerationController {
  constructor(
    private readonly generation: GenerationService,
    private readonly studio: StudioService,
    private readonly runEvents: RunEventsService,
  ) {}

  /** Starts a run. Returns immediately; follow progress on the events stream. */
  @MinRole('editor')
  @RateLimit({ bucket: 'generate', limit: 20, windowSeconds: 60, by: 'user' })
  @Idempotent()
  @Post('ideas')
  create(
    @CurrentMembership() membership: Membership,
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(CreateIdeaRequestSchema)) body: CreateIdeaRequest,
  ): Promise<CreateIdeaResponse> {
    return this.generation.start(membership, user, body);
  }

  /** Polling fallback for clients that cannot keep an SSE connection. */
  @Get('runs/:runId')
  async getRun(
    @CurrentMembership() membership: Membership,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<Run> {
    const run = await this.studio.getRun(membership.workspaceId, runId);
    if (!run) throw Errors.notFound('Run');
    return run;
  }

  /**
   * Server-sent events for one run. Sends the current state first, then
   * every change, and closes after `done` or `failed`. Subscribes before
   * reading the state so no event is missed in between.
   */
  @Sse('runs/:runId/events')
  events(
    @CurrentMembership() membership: Membership,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      let closed = false;
      const send = (event: RunEvent): void => {
        if (closed) return;
        subscriber.next({ data: event });
        if (event.type !== 'status') {
          closed = true;
          subscriber.complete();
        }
      };

      const unsubscribe = this.runEvents.subscribe(runId, (payload) => {
        const parsed = RunEventSchema.safeParse(payload);
        if (parsed.success) send(parsed.data);
      });

      this.studio
        .getRun(membership.workspaceId, runId)
        .then((run) => {
          if (run) {
            send(initialEvent(run));
          } else {
            send({
              type: 'failed',
              runId,
              code: 'NOT_FOUND',
              message: 'Run not found.',
              at: new Date().toISOString(),
            });
          }
        })
        .catch((error: unknown) => subscriber.error(error));

      const heartbeat = setInterval(() => {
        if (!closed) subscriber.next({ type: 'ping', data: '' });
      }, HEARTBEAT_MS);

      return () => {
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
      };
    });
  }
}
