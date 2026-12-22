import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getErrorMessage, login } from '@/lib/api'
import { resolveSchoolSlug, schoolPath, schoolPublicAddress } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const token = useAuthStore((state) => state.token)
  const storedSlug = useAuthStore((state) => state.schoolSlug)
  const navigate = useNavigate()
  const detectedSlug = resolveSchoolSlug()
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })
  const mutation = useMutation({
    meta: { success: 'Signed in' },
    mutationFn: login,
    onSuccess: (data) => {
      if (!detectedSlug) return
      useAuthStore.getState().setSession({
        token: data.access_token,
        user: data.user,
        schoolSlug: detectedSlug,
      })
      navigate(schoolPath('/dashboard'))
    },
  })

  if (!detectedSlug) return <SchoolAddressPage />
  if (token && storedSlug === detectedSlug) return <Navigate to={schoolPath('/dashboard')} replace />

  const address = schoolPublicAddress()

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden min-h-svh flex-col justify-center bg-primary px-12 py-16 text-primary-foreground lg:flex">
        <p className="absolute top-10 left-12 text-2xl font-[560] tracking-tight">RunSchool</p>
        <div className="max-w-md">
          <h1 className="text-3xl leading-[1.15] font-[560] tracking-tight">
            The operating system for your school.
          </h1>
          <p className="mt-4 text-sm leading-6 text-primary-foreground/80">
            Fees, reports, and staff in one place. Each school signs in through its own
            address.
          </p>
        </div>
        <p className="absolute bottom-10 left-12 text-sm text-primary-foreground/70">runschool.ai</p>
      </section>
      <section className="flex min-h-svh items-center justify-center px-4 py-10">
        <Card className="w-full lg:max-w-md">
          <CardHeader>
            <p className="text-2xl font-[560] tracking-tight lg:hidden">RunSchool</p>
            <CardTitle className="text-2xl font-[560] tracking-tight">Sign in</CardTitle>
            <CardDescription>{address}</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-4"
              onSubmit={form.handleSubmit((values) => {
                if (!detectedSlug) return
                mutation.mutate({
                  schoolSlug: detectedSlug,
                  email: values.email.trim().toLowerCase(),
                  password: values.password,
                })
              })}
            >
              <Field label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(form.formState.errors.email)}
                  {...form.register('email')}
                />
              </Field>
              <Field
                label="Password"
                htmlFor="password"
                error={form.formState.errors.password?.message}
              >
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(form.formState.errors.password)}
                  {...form.register('password')}
                />
              </Field>
              {mutation.isError ? (
                <p className="text-sm text-destructive" role="alert">
                  {getErrorMessage(mutation.error)}
                </p>
              ) : null}
              <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending ? 'Signing in…' : 'Sign in'}
              </Button>
              <Link
                to={schoolPath('/forgot-password')}
                className="text-center text-sm underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

function SchoolAddressPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden min-h-svh flex-col justify-center bg-primary px-12 py-16 text-primary-foreground lg:flex">
        <p className="absolute top-10 left-12 text-2xl font-[560] tracking-tight">RunSchool</p>
        <div className="max-w-md">
          <h1 className="text-3xl leading-[1.15] font-[560] tracking-tight">
            The operating system for your school.
          </h1>
          <p className="mt-4 text-sm leading-6 text-primary-foreground/80">
            Fees, reports, and staff in one place. Each school signs in through its own
            address.
          </p>
        </div>
        <p className="absolute bottom-10 left-12 text-sm text-primary-foreground/70">runschool.ai</p>
      </section>
      <section className="flex min-h-svh items-center justify-center px-4 py-10">
        <Card className="w-full lg:max-w-md">
          <CardHeader>
            <p className="text-2xl font-[560] tracking-tight lg:hidden">RunSchool</p>
            <CardTitle className="text-2xl font-[560] tracking-tight">Sign in</CardTitle>
            <CardDescription>
              Open your school's address to sign in. On this computer that looks like{' '}
              {window.location.host}/your-school.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-center text-sm text-muted-foreground">
              <Link to="/platform/login" className="underline-offset-4 hover:underline">
                Super admin
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
