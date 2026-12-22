import { MutationCache, QueryClient } from '@tanstack/react-query'

import { getDownloadErrorMessage } from '@/lib/api'
import { notifyError, notifySuccess } from '@/lib/toast'

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      success?: string
    }
  }
}

function isLocalValidationError(error: unknown) {
  return error instanceof Error && error.message === 'invalid amount'
}

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      const message = mutation.meta?.success
      if (message) notifySuccess(message)
    },
    onError: (error) => {
      if (isLocalValidationError(error)) return
      void getDownloadErrorMessage(error).then(notifyError)
    },
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})
