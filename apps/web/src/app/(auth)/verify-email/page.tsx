'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef } from 'react';

import { Alert } from '@/components/ui/feedback';
import { PageSpinner } from '@/components/ui/spinner';
import { useVerifyEmail } from '@/lib/queries';

function VerifyEmail() {
  const token = useSearchParams().get('token');
  const verify = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use: never submit twice (StrictMode runs effects twice in dev).
    if (!token || started.current) return;
    started.current = true;
    verify.mutate(token);
  }, [token, verify]);

  if (!token) return <Alert tone="danger">This link is missing its token.</Alert>;
  if (verify.isError) return <Alert tone="danger">{verify.error.message}</Alert>;
  if (!verify.isSuccess) return <PageSpinner label="Verifying" />;

  return (
    <div className="flex flex-col gap-4">
      <Alert tone="success">Your email is confirmed. You can start creating posts.</Alert>
      <Link
        href="/"
        className="inline-flex h-11 items-center justify-center rounded-sm bg-ink px-5 font-medium text-surface"
      >
        Continue
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <>
      <h1 className="mb-4 text-h5 font-medium">Confirm your email</h1>
      <Suspense fallback={<PageSpinner />}>
        <VerifyEmail />
      </Suspense>
    </>
  );
}
