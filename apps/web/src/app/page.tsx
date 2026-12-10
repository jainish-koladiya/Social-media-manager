'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { PageSpinner } from '@/components/ui/spinner';
import { isUnauthenticated } from '@/lib/api';
import { useMe } from '@/lib/queries';

/** Routes to the first workspace, onboarding, or sign-in. */
export default function HomePage() {
  const router = useRouter();
  const me = useMe();

  useEffect(() => {
    if (me.isError && isUnauthenticated(me.error)) {
      router.replace('/sign-in');
      return;
    }
    if (!me.data) return;
    const first = me.data.workspaces[0];
    router.replace(first ? `/w/${first.id}` : '/onboarding');
  }, [me.data, me.error, me.isError, router]);

  return <PageSpinner />;
}
