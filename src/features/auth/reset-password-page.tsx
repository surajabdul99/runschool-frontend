import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage, resetPassword } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'

import { AuthField, AuthLayout } from './auth-layout'

const resetSchema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirmPassword: z.string().min(1, 'Confirm the new password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ResetValues = z.infer<typeof resetSchema>

export function ResetPasswordPage() {
  const detectedSlug = resolveSchoolSlug()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })
  const mutation = useMutation({
    meta: { success: 'Password updated' },
    mutationFn: resetPassword,
  })

  if (!detectedSlug) return <Navigate to="/login" replace />

  if (!token) {
    return (
      <AuthLayout title="Reset password" description="This reset link is invalid or has expired.">
        <Link to={schoolPath('/forgot-password')} className="text-sm underline-offset-4 hover:underline">
          Request a new link
        </Link>
      </AuthLayout>
    )
  }

  if (mutation.isSuccess) {
    return (
      <AuthLayout title="Password updated" description="You can sign in with the new password.">
        <Link to={schoolPath('/login')} className="text-sm underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password" description="Use at least 8 characters.">
      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          mutation.mutate({ token, password: values.password })
        })}
      >
        <AuthField
          label="New password"
          htmlFor="reset-password"
          error={form.formState.errors.password?.message}
        >
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register('password')}
          />
        </AuthField>
        <AuthField
          label="Confirm password"
          htmlFor="reset-confirm"
          error={form.formState.errors.confirmPassword?.message}
        >
          <Input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(form.formState.errors.confirmPassword)}
            {...form.register('confirmPassword')}
          />
        </AuthField>
        {mutation.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(mutation.error)}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save password'}
        </Button>
        <Link to={schoolPath('/login')} className="text-center text-sm underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </form>
    </AuthLayout>
  )
}
