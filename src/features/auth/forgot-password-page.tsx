import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { forgotPassword, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug, schoolPath, schoolPublicAddress } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { AuthField, AuthLayout } from './auth-layout'

const forgotSchema = z.object({
  email: z.email('Enter a valid email'),
})

type ForgotValues = z.infer<typeof forgotSchema>

export function ForgotPasswordPage() {
  const token = useAuthStore((state) => state.token)
  const storedSlug = useAuthStore((state) => state.schoolSlug)
  const detectedSlug = resolveSchoolSlug()
  const [sent, setSent] = useState(false)
  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })
  const mutation = useMutation({
    meta: { success: 'If that email is registered, a reset link is on its way' },
    mutationFn: forgotPassword,
    onSuccess: () => setSent(true),
  })

  if (!detectedSlug) return <Navigate to="/login" replace />
  if (token && storedSlug === detectedSlug) return <Navigate to={schoolPath('/dashboard')} replace />

  return (
    <AuthLayout
      title={sent ? 'Check your email' : 'Forgot password'}
      description={
        sent
          ? 'If that email is on this school, a reset link is on its way.'
          : (schoolPublicAddress() ?? undefined)
      }
    >
      {sent ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            The link expires in 1 hour. If it does not arrive, try again with the same email.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ email: form.getValues('email').trim().toLowerCase() })}
          >
            {mutation.isPending ? 'Sending…' : 'Send again'}
          </Button>
          <Link to={schoolPath('/login')} className="text-center text-sm underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => {
            mutation.mutate({ email: values.email.trim().toLowerCase() })
          })}
        >
          <AuthField label="Email" htmlFor="forgot-email" error={form.formState.errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(form.formState.errors.email)}
              {...form.register('email')}
            />
          </AuthField>
          {mutation.isError ? (
            <p className="text-sm text-destructive" role="alert">
              {getErrorMessage(mutation.error)}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'Sending…' : 'Send reset link'}
          </Button>
          <Link to={schoolPath('/login')} className="text-center text-sm underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthLayout>
  )
}
