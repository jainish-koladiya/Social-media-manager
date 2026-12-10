'use client';

import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { useResendVerification } from '@/lib/queries';

import { useWorkspace } from './workspace-context';

export function VerifyEmailBanner() {
  const { user } = useWorkspace();
  const resend = useResendVerification();
  if (user.emailVerified) return null;

  return (
    <Alert
      tone="info"
      className="mb-6"
      action={
        <Button
          size="sm"
          variant="outline"
          loading={resend.isPending}
          disabled={resend.isSuccess}
          onClick={() => resend.mutate()}
        >
          {resend.isSuccess ? 'Sent' : 'Resend email'}
        </Button>
      }
    >
      Confirm your email ({user.email}) to start creating posts.
      {resend.error ? <span className="block text-danger">{resend.error.message}</span> : null}
    </Alert>
  );
}
