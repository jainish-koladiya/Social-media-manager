'use client';

import { IDEA_MAX_LENGTH, TONES, type Tone } from '@acs/contracts';
import { PLATFORMS, type Platform, getRules } from '@acs/platform-rules';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { RunProgress } from '@/features/create/run-progress';
import { VerifyEmailBanner } from '@/features/workspace/verify-email-banner';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { cn } from '@/lib/cn';
import { fieldErrors } from '@/lib/api';
import { newIdempotencyKey, useBrands, useCreateIdea } from '@/lib/queries';
import { useRunEvents } from '@/lib/use-run-events';

const TONE_LABEL: Record<Tone, string> = {
  professional: 'Professional',
  friendly: 'Friendly',
  bold: 'Bold',
  educational: 'Educational',
  witty: 'Witty',
};

export default function CreatePage() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const brands = useBrands(workspace.id);
  const create = useCreateIdea(workspace.id);
  const canResearch = workspace.plan !== 'free';

  const [prompt, setPrompt] = useState('');
  const [tone, setTone] = useState<Tone>('professional');
  const [audience, setAudience] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([...PLATFORMS]);
  const [researchEnabled, setResearchEnabled] = useState(canResearch);
  const [brandId, setBrandId] = useState<string>('');
  const submissionKey = useRef<string | null>(null);

  const runId = create.data?.runId ?? null;
  const progress = useRunEvents(workspace.id, runId);
  const cost = researchEnabled ? 2 : 1;
  const errors = fieldErrors(create.error);

  useEffect(() => {
    if (progress.status === 'done' && create.data) {
      router.push(`/w/${workspace.id}/ideas/${create.data.ideaId}`);
    }
  }, [create.data, progress.status, router, workspace.id]);

  function togglePlatform(platform: Platform) {
    setPlatforms((current) =>
      current.includes(platform) ? current.filter((p) => p !== platform) : [...current, platform],
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // One key per submission: React Query retries reuse it, a new submit gets a new one.
    submissionKey.current ??= newIdempotencyKey();
    create.mutate({
      key: submissionKey.current,
      input: {
        prompt: prompt.trim(),
        tone,
        audience: audience.trim(),
        platforms,
        researchEnabled,
        brandId: brandId || null,
      },
    });
  }

  function startOver() {
    submissionKey.current = null;
    create.reset();
  }

  const running = Boolean(runId) && progress.status !== 'failed';

  return (
    <>
      <PageHeader title="Create posts" />
      <VerifyEmailBanner />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader
            title="What would you like to post?"
            description="One or two lines is enough. We research the topic and write a native post for each platform."
          />
          <CardBody>
            <form onSubmit={onSubmit} className="flex flex-col gap-5">
              {create.error && Object.keys(errors).length === 0 ? (
                <Alert tone="danger">{create.error.message}</Alert>
              ) : null}

              <Field
                label="Your idea"
                error={errors['prompt']}
                hint={`${prompt.length}/${IDEA_MAX_LENGTH}`}
              >
                {({ id, describedBy, invalid }) => (
                  <Textarea
                    id={id}
                    rows={4}
                    maxLength={IDEA_MAX_LENGTH}
                    disabled={running}
                    placeholder="A company post about how AI agents are changing business automation."
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Tone">
                  {({ id }) => (
                    <Select
                      id={id}
                      disabled={running}
                      value={tone}
                      onChange={(event) => setTone(event.target.value as Tone)}
                    >
                      {TONES.map((value) => (
                        <option key={value} value={value}>
                          {TONE_LABEL[value]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Audience" error={errors['audience']}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      maxLength={200}
                      disabled={running}
                      placeholder="Optional, e.g. founders"
                      value={audience}
                      onChange={(event) => setAudience(event.target.value)}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <Field label="Brand">
                  {({ id }) => (
                    <Select
                      id={id}
                      disabled={running || !brands.data?.length}
                      value={brandId}
                      onChange={(event) => setBrandId(event.target.value)}
                    >
                      <option value="">No brand</option>
                      {brands.data?.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">Platforms</legend>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((platform) => {
                    const selected = platforms.includes(platform);
                    return (
                      <button
                        key={platform}
                        type="button"
                        disabled={running}
                        aria-pressed={selected}
                        onClick={() => togglePlatform(platform)}
                        className={cn(
                          'h-8 rounded-sm border px-3 text-sm transition-colors',
                          selected
                            ? 'border-ink bg-ink text-surface'
                            : 'border-line bg-surface text-ink-90 hover:border-line-strong',
                        )}
                      >
                        {getRules(platform).label}
                      </button>
                    );
                  })}
                </div>
                {platforms.length === 0 ? (
                  <p className="mt-2 text-xs text-danger">Pick at least one platform.</p>
                ) : null}
              </fieldset>

              <label
                className={cn(
                  'flex items-start gap-3 rounded-sm border border-line p-3',
                  !canResearch && 'bg-surface-2',
                )}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-ink"
                  checked={researchEnabled}
                  disabled={!canResearch || running}
                  onChange={(event) => setResearchEnabled(event.target.checked)}
                />
                <span className="text-sm">
                  <span className="font-medium">Use the latest information from the web</span>
                  <span className="block text-ink-2">
                    {canResearch
                      ? 'Facts are cited, and sources are shown next to your posts.'
                      : 'Live research is on paid plans.'}
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-2">
                  Uses {cost} credit{cost === 1 ? '' : 's'} · {workspace.creditBalance} left
                </p>
                <Button
                  type="submit"
                  size="lg"
                  loading={create.isPending}
                  disabled={
                    running ||
                    prompt.trim().length < 3 ||
                    platforms.length === 0 ||
                    workspace.role === 'viewer'
                  }
                >
                  Create posts
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Progress" />
          <CardBody>
            {runId ? (
              <div className="flex flex-col gap-4">
                <RunProgress status={progress.status} researchEnabled={researchEnabled} />
                {progress.error ? (
                  <>
                    <Alert tone="danger">{progress.error.message}</Alert>
                    <Button variant="outline" onClick={startOver}>
                      Try again
                    </Button>
                  </>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-ink-2">
                Your run appears here. It usually takes 15 to 45 seconds.
              </p>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
