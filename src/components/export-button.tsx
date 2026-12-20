import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { getDownloadErrorMessage } from '@/lib/api'

export function ExportButton({
  disabled,
  onExport,
}: {
  disabled?: boolean
  onExport: () => Promise<void>
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  return (
    <div className="flex flex-col items-stretch gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={disabled || pending}
        onClick={() => {
          setError('')
          setPending(true)
          void onExport()
            .catch(async (caught) => setError(await getDownloadErrorMessage(caught)))
            .finally(() => setPending(false))
        }}
      >
        {pending ? 'Exporting…' : 'Export'}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
