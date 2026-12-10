'use client';

import { PASSWORD_MIN_LENGTH } from '@acs/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/field';
import { ApiRequestError, fieldErrors } from '@/lib/api';
import { useSignUp } from '@/lib/queries';

export default function SignUpPage() {
  const router = useRouter();
  const signUp = useSignUp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const errors = fieldErrors(signUp.error);
  const formError =
    signUp.error instanceof ApiRequestError && Object.keys(errors).length === 0
      ? signUp.error.message
      : null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signUp.mutate({ name, email, password }, { onSuccess: () => router.replace('/onboarding') });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div>
        <h1 className="text-h5 font-medium">Create your account</h1>
        <p className="mt-1 text-sm text-ink-2">Free plan: 20 credits a month, no card needed.</p>
      </div>

      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      <Field label="Name" error={errors['name']}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            autoComplete="name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </Field>
      <Field label="Work email" error={errors['email']}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </Field>
      <Field
        label="Password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={errors['password']}
      >
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </Field>

      <Button
        type="submit"
        size="lg"
        loading={signUp.isPending}
        disabled={!name || !email || password.length < PASSWORD_MIN_LENGTH}
      >
        Create account
      </Button>
      <p className="text-center text-sm text-ink-2">
        Already have an account?{' '}
        <Link href="/sign-in" className="font-medium text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </form>
  );
}
