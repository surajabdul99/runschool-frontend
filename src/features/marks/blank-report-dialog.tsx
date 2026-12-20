import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Select } from '@/components/ui/select'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  downloadBlankClassReportPdf,
  fetchAcademicYear,
  getDownloadErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function BlankReportDialog({
  open,
  onOpenChange,
  initialClassId = '',
  initialTermId = '',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialClassId?: string
  initialTermId?: string
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const { yearId, classes } = useViewingYear()
  const [classId, setClassId] = useState(initialClassId)
  const [termId, setTermId] = useState(initialTermId)
  const [error, setError] = useState('')
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', 'year', schoolSlug, yearId],
    queryFn: () => fetchAcademicYear(yearId),
    enabled: Boolean(token && yearId && open),
  })
  const terms = yearQuery.data?.terms ?? []
  const chosenClass = classes.some((item) => item.id === classId) ? classId : (classes[0]?.id ?? '')
  const chosenTerm = terms.some((item) => item.id === termId)
    ? termId
    : (terms.find((item) => item.is_current)?.id ?? terms[0]?.id ?? '')
  const downloadMutation = useMutation({
    mutationFn: () => downloadBlankClassReportPdf(chosenClass, chosenTerm),
    onSuccess: () => {
      setError('')
      onOpenChange(false)
    },
    onError: async (downloadError) => {
      setError(await getDownloadErrorMessage(downloadError))
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError('')
        onOpenChange(next)
      }}
      title="Download blank report cards"
      description="Each student in the class gets a page with their name filled in and the scores left empty for writing after print."
      actionLabel="Download"
      pending={downloadMutation.isPending}
      pendingLabel="Downloading…"
      error={error || undefined}
      onAction={() => {
        if (!chosenClass || !chosenTerm) {
          setError('Choose a class and a term.')
          return
        }
        downloadMutation.mutate()
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="Class" htmlFor="blank-report-class">
          <Select
            id="blank-report-class"
            value={chosenClass}
            onValueChange={setClassId}
            placeholder="Choose a class"
            options={classes.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field label="Term" htmlFor="blank-report-term">
          <Select
            id="blank-report-term"
            value={chosenTerm}
            onValueChange={setTermId}
            placeholder="Choose a term"
            options={terms.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
      </div>
    </AppDialog>
  )
}
