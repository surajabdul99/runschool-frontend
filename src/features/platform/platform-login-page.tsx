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
import { getErrorMessage, platformLogin } from '@/lib/platform-api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function PlatformLoginPage() {
  const token = usePlatformAuthStore((state) => state.token)
  const navigate = useNavigate()
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const mutation = useMutation({
    meta: { success: 'Signed in' },
    mutationFn: platformLogin,
    onSuccess: (data) => {
      usePlatformAuthStore.getState().setSession({
        token: data.access_token,
        admin: data.admin,
      })
      navigate('/platform')
    },
  })

  if (token) return <Navigate to="/platform" replace />

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden min-h-svh flex-col justify-center bg-primary px-12 py-16 text-primary-foreground lg:flex">
        <p className="absolute top-10 left-12 text-2xl font-[560] tracking-tight">RunSchool</p>
        <div className="max-w-md">
          <h1 className="text-3xl leading-[1.15] font-[560] tracking-tight">
            Open a school on RunSchool.
          </h1>
          <p className="mt-4 text-sm leading-6 text-primary-foreground/80">
            The super admin opens each school. The owner and staff then sign in on that
            school's own address.
          </p>
        </div>
        <p className="absolute bottom-10 left-12 text-sm text-primary-foreground/70">runschool.ai</p>
      </section>
      <section className="flex min-h-svh items-center justify-center px-4 py-10">
        <Card className="w-full lg:max-w-md">
          <CardHeader>
            <p className="text-2xl font-[560] tracking-tight lg:hidden">RunSchool</p>
            <CardTitle className="text-2xl font-[560] tracking-tight">Super admin</CardTitle>
            <CardDescription>Set up a school and give its owner a dedicated address.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-4"
              onSubmit={form.handleSubmit((values) => {
                mutation.mutate({
                  email: values.email.trim().toLowerCase(),
                  password: values.password,
                })
              })}
            >
              <Field label="Email" htmlFor="platform-email" error={form.formState.errors.email?.message}>
                <Input
                  id="platform-email"
                  type="email"
                  autoComplete="username"
                  aria-invalid={Boolean(form.formState.errors.email)}
                  {...form.register('email')}
                />
              </Field>
              <Field
                label="Password"
                htmlFor="platform-password"
                error={form.formState.errors.password?.message}
              >
                <Input
                  id="platform-password"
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
              <p className="text-center text-sm text-muted-foreground">
                <Link to="/login" className="underline-offset-4 hover:underline">
                  School sign in
                </Link>
              </p>
            </form>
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
