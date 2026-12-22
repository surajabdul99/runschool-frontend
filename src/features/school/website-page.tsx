import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from 'react-router'

import { Field } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LANDING_ACCENTS } from '@/features/school/landing-theme'
import { SchoolLandingView } from '@/features/school/school-landing-view'
import {
  fetchSchoolLanding,
  getErrorMessage,
  saveSchoolLanding,
  type LandingAccent,
  type LandingHighlight,
  type SchoolLanding,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canManageAcademics } from '@/types/auth'

const emptyHighlight = (): LandingHighlight => ({ title: '', body: '' })

export function WebsitePage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canEdit = canManageAcademics(user?.role)
  const queryClient = useQueryClient()
  const landingQuery = useQuery({
    queryKey: ['school', 'landing', schoolSlug],
    queryFn: fetchSchoolLanding,
    enabled: Boolean(token && schoolSlug && canEdit),
  })
  const [draft, setDraft] = useState<SchoolLanding | null>(null)
  const [imageError, setImageError] = useState('')
  const current = draft ?? landingQuery.data ?? null
  const saveMutation = useMutation({
    meta: { success: 'Website saved' },
    mutationFn: (input: SchoolLanding) => saveSchoolLanding(cleanLanding(input)),
    onSuccess: async (saved) => {
      setDraft(saved)
      await queryClient.invalidateQueries({ queryKey: ['school', 'landing'] })
    },
  })

  if (!canEdit) return <Navigate to={schoolPath('/dashboard')} replace />

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Website</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This is the public page visitors see at the school address.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to={schoolPath('/')} target="_blank" rel="noreferrer">
              Open public page
            </Link>
          </Button>
          <Button
            type="button"
            disabled={!current || saveMutation.isPending}
            onClick={() => current && saveMutation.mutate(current)}
          >
            {saveMutation.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
      {landingQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(landingQuery.error)}
        </p>
      ) : null}
      {saveMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(saveMutation.error)}
        </p>
      ) : null}
      {imageError ? (
        <p className="text-sm text-destructive" role="alert">
          {imageError}
        </p>
      ) : null}
      {landingQuery.isPending || !current ? (
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      ) : null}
      {current ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <form className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
            <Field label="School name" htmlFor="landing-name">
              <Input
                id="landing-name"
                value={current.school_name}
                onChange={(event) => setDraft({ ...current, school_name: event.target.value })}
              />
            </Field>
            <Field label="Tagline" htmlFor="landing-tagline">
              <Input
                id="landing-tagline"
                value={current.tagline}
                onChange={(event) => setDraft({ ...current, tagline: event.target.value })}
              />
            </Field>
            <Field label="About" htmlFor="landing-about">
              <textarea
                id="landing-about"
                value={current.about}
                onChange={(event) => setDraft({ ...current, about: event.target.value })}
                className="min-h-28 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </Field>
            <Field label="Colour" htmlFor="landing-accent">
              <div id="landing-accent" className="flex flex-wrap gap-2">
                {LANDING_ACCENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`rounded-full border px-3 py-1 text-sm ${
                      current.accent === item.id ? 'border-foreground bg-muted' : 'hover:bg-muted'
                    }`}
                    onClick={() => setDraft({ ...current, accent: item.id as LandingAccent })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </Field>
            <ImageField
              id="landing-logo"
              label="Logo"
              value={current.logo}
              onError={setImageError}
              onChange={(logo) => setDraft({ ...current, logo })}
            />
            <ImageField
              id="landing-hero"
              label="Photo"
              value={current.hero_image}
              onError={setImageError}
              onChange={(hero_image) => setDraft({ ...current, hero_image })}
            />
            {[0, 1, 2].map((index) => {
              const highlight = current.highlights[index] ?? emptyHighlight()
              return (
                <div key={index} className="flex flex-col gap-3 rounded-xl border p-3">
                  <Field label={`Highlight ${index + 1}`} htmlFor={`landing-highlight-${index}`}>
                    <Input
                      id={`landing-highlight-${index}`}
                      value={highlight.title}
                      onChange={(event) =>
                        setDraft({
                          ...current,
                          highlights: replaceHighlight(current.highlights, index, {
                            ...highlight,
                            title: event.target.value,
                          }),
                        })
                      }
                    />
                  </Field>
                  <Field label="Text" htmlFor={`landing-highlight-body-${index}`}>
                    <Input
                      id={`landing-highlight-body-${index}`}
                      value={highlight.body}
                      onChange={(event) =>
                        setDraft({
                          ...current,
                          highlights: replaceHighlight(current.highlights, index, {
                            ...highlight,
                            body: event.target.value,
                          }),
                        })
                      }
                    />
                  </Field>
                </div>
              )
            })}
            <Field label="Address" htmlFor="landing-address">
              <Input
                id="landing-address"
                value={current.address}
                onChange={(event) => setDraft({ ...current, address: event.target.value })}
              />
            </Field>
            <Field label="Location" htmlFor="landing-location">
              <Input
                id="landing-location"
                value={current.location}
                onChange={(event) => setDraft({ ...current, location: event.target.value })}
              />
            </Field>
            <Field label="Phone" htmlFor="landing-phone">
              <Input
                id="landing-phone"
                value={current.phone_number}
                onChange={(event) => setDraft({ ...current, phone_number: event.target.value })}
              />
            </Field>
            <Field label="Email" htmlFor="landing-email">
              <Input
                id="landing-email"
                value={current.email}
                onChange={(event) => setDraft({ ...current, email: event.target.value })}
              />
            </Field>
          </form>
          <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <SchoolLandingView landing={cleanLanding(current)} preview />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ImageField({
  id,
  label,
  value,
  onChange,
  onError,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onError: (value: string) => void
}) {
  return (
    <div>
      <Field label={label} htmlFor={id}>
        <Input
          id={id}
          type="file"
          accept="image/png,image/jpeg"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            if (file.size > 200_000) {
              onError('Use an image smaller than 200 KB.')
              return
            }
            const reader = new FileReader()
            reader.onload = () => {
              onError('')
              onChange(String(reader.result ?? ''))
            }
            reader.readAsDataURL(file)
          }}
        />
      </Field>
      {value ? (
        <Button type="button" variant="ghost" className="mt-2" onClick={() => onChange('')}>
          Remove {label.toLowerCase()}
        </Button>
      ) : null}
    </div>
  )
}

function replaceHighlight(
  highlights: LandingHighlight[],
  index: number,
  next: LandingHighlight,
): LandingHighlight[] {
  const copy = [0, 1, 2].map((slot) => highlights[slot] ?? emptyHighlight())
  copy[index] = next
  return copy
}

function cleanLanding(landing: SchoolLanding): SchoolLanding {
  return {
    ...landing,
    school_name: landing.school_name.trim(),
    tagline: landing.tagline.trim(),
    about: landing.about.trim(),
    highlights: landing.highlights
      .map((item) => ({ title: item.title.trim(), body: item.body.trim() }))
      .filter((item) => item.title),
    address: landing.address.trim(),
    location: landing.location.trim(),
    email: landing.email.trim(),
    phone_number: landing.phone_number.trim(),
  }
}
