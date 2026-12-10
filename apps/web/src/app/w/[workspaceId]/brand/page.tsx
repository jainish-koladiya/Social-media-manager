'use client';

import type { BrandInput } from '@acs/contracts';
import { Palette, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert, EmptyState } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/field';
import { PageSpinner } from '@/components/ui/spinner';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { fieldErrors } from '@/lib/api';
import { useBrands, useCreateBrand, useDeleteBrand } from '@/lib/queries';

const EMPTY: BrandInput = {
  name: '',
  voice: '',
  audience: '',
  website: null,
  colors: { primary: '#000000', secondary: '#4976F4' },
  bannedPhrases: [],
};

export default function BrandPage() {
  const { workspace } = useWorkspace();
  const brands = useBrands(workspace.id);
  const create = useCreateBrand(workspace.id);
  const remove = useDeleteBrand(workspace.id);
  const [form, setForm] = useState<BrandInput>(EMPTY);
  const [banned, setBanned] = useState('');
  const errors = fieldErrors(create.error);
  const canEdit = workspace.role !== 'viewer';

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bannedPhrases = banned
      .split(',')
      .map((phrase) => phrase.trim())
      .filter(Boolean);
    create.mutate(
      { ...form, website: form.website?.trim() ? form.website.trim() : null, bannedPhrases },
      {
        onSuccess: () => {
          setForm(EMPTY);
          setBanned('');
        },
      },
    );
  }

  return (
    <>
      <PageHeader title="Brand kit" />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader
            title="Brands"
            description="The writer uses a brand's voice, audience and banned phrases."
          />
          <CardBody>
            {brands.isPending ? <PageSpinner /> : null}
            {brands.isError ? <Alert tone="danger">{brands.error.message}</Alert> : null}
            {brands.data?.length === 0 ? (
              <EmptyState icon={<Palette className="size-5" />} title="No brands yet" />
            ) : null}
            <ul className="flex flex-col gap-3">
              {brands.data?.map((brand) => (
                <li
                  key={brand.id}
                  className="flex items-start gap-4 rounded-sm border border-line p-4"
                >
                  <div className="flex gap-1" aria-hidden>
                    <span
                      className="size-5 rounded-sm"
                      style={{ background: brand.colors.primary }}
                    />
                    <span
                      className="size-5 rounded-sm"
                      style={{ background: brand.colors.secondary }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{brand.name}</p>
                    {brand.voice ? <p className="mt-1 text-sm text-ink-2">{brand.voice}</p> : null}
                    {brand.bannedPhrases.length > 0 ? (
                      <p className="mt-1 text-xs text-ink-2">
                        Never says: {brand.bannedPhrases.join(', ')}
                      </p>
                    ) : null}
                  </div>
                  {workspace.role === 'owner' || workspace.role === 'admin' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${brand.name}`}
                      onClick={() => remove.mutate(brand.id)}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        {canEdit ? (
          <Card>
            <CardHeader title="Add a brand" />
            <CardBody>
              <form onSubmit={onSubmit} className="flex flex-col gap-4">
                {create.error && Object.keys(errors).length === 0 ? (
                  <Alert tone="danger">{create.error.message}</Alert>
                ) : null}
                <Field label="Name" error={errors['name']}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <Field
                  label="Voice"
                  hint="How the brand sounds, e.g. calm, expert, no hype."
                  error={errors['voice']}
                >
                  {({ id, describedBy, invalid }) => (
                    <Textarea
                      id={id}
                      maxLength={500}
                      value={form.voice}
                      onChange={(e) => setForm({ ...form, voice: e.target.value })}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <Field label="Audience" error={errors['audience']}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      maxLength={300}
                      placeholder="CTOs at mid-size retailers"
                      value={form.audience}
                      onChange={(e) => setForm({ ...form, audience: e.target.value })}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <Field label="Website" error={errors['website']}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      type="url"
                      placeholder="https://"
                      value={form.website ?? ''}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  {(['primary', 'secondary'] as const).map((key) => (
                    <Field
                      key={key}
                      label={key === 'primary' ? 'Primary colour' : 'Secondary colour'}
                    >
                      {({ id }) => (
                        <Input
                          id={id}
                          type="color"
                          className="h-9 cursor-pointer p-1"
                          value={form.colors[key]}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              colors: { ...form.colors, [key]: e.target.value.toUpperCase() },
                            })
                          }
                        />
                      )}
                    </Field>
                  ))}
                </div>
                <Field label="Banned phrases" hint="Comma separated.">
                  {({ id, describedBy }) => (
                    <Input
                      id={id}
                      placeholder="synergy, game-changer"
                      value={banned}
                      onChange={(e) => setBanned(e.target.value)}
                      aria-describedby={describedBy}
                    />
                  )}
                </Field>
                <Button type="submit" loading={create.isPending} disabled={!form.name.trim()}>
                  Save brand
                </Button>
              </form>
            </CardBody>
          </Card>
        ) : null}
      </div>
    </>
  );
}
