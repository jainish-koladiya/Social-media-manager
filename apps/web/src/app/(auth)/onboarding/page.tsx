'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/field';
import { isUnauthenticated } from '@/lib/api';
import { useCreateWorkspace, useMe } from '@/lib/queries';

export default function OnboardingPage() {
  const router = useRouter();
  const me = useMe();
  const create = useCreateWorkspace();
  const [name, setName] = useState('');

  useEffect(() => {
    if (me.isError && isUnauthenticated(me.error)) router.replace('/sign-in');
  }, [me.error, me.isError, router]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate(name.trim(), {
      onSuccess: (workspace) => router.replace(`/w/${workspace.id}`),
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-h5 font-medium">Name your workspace</h1>
        <p className="mt-1 text-sm text-ink-2">
          Usually your company or client name. You can create more later.
        </p>
      </div>
      {create.error ? <Alert tone="danger">{create.error.message}</Alert> : null}
      <Field label="Workspace name">
        {({ id, describedBy }) => (
          <Input
            id={id}
            required
            minLength={2}
            maxLength={60}
            placeholder="Obsio Solutions"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-describedby={describedBy}
          />
        )}
      </Field>
      <Button type="submit" size="lg" loading={create.isPending} disabled={name.trim().length < 2}>
        Create workspace
      </Button>
    </form>
  );
}
