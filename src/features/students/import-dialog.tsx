import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import { AppDialog } from '@/components/app-dialog'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  downloadStudentImportTemplate,
  getErrorMessage,
  importStudents,
  validateStudentImport,
  type StudentImportPreview,
} from '@/lib/api'

export function ImportStudentsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<StudentImportPreview | null>(null)
  const [fileError, setFileError] = useState('')
  const validateMutation = useMutation({
    mutationFn: (text: string) => validateStudentImport(text),
    onSuccess: (result) => setPreview(result),
  })
  const importMutation = useMutation({
    meta: { success: 'Students imported' },
    mutationFn: () => importStudents(csv),
    onSuccess: async () => {
      onOpenChange(false)
      reset()
      await queryClient.invalidateQueries({ queryKey: ['school'] })
    },
  })

  function reset() {
    setFileName('')
    setCsv('')
    setPreview(null)
    setFileError('')
    validateMutation.reset()
    importMutation.reset()
    if (inputRef.current) inputRef.current.value = ''
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return
    setFileError('')
    setPreview(null)
    const text = await file.text()
    setFileName(file.name)
    setCsv(text)
    validateMutation.mutate(text)
  }

  const canImport = Boolean(preview && preview.invalid === 0 && preview.valid > 0 && csv)

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
      title="Import students"
      description="Download the template, fill one student per row, then review the file before importing."
      error={
        fileError ||
        (validateMutation.isError ? getErrorMessage(validateMutation.error) : undefined) ||
        (importMutation.isError ? getErrorMessage(importMutation.error) : undefined)
      }
      pending={validateMutation.isPending || importMutation.isPending}
      actionLabel={
        canImport ? `Import ${preview?.valid} student${preview?.valid === 1 ? '' : 's'}` : undefined
      }
      pendingLabel={importMutation.isPending ? 'Importing…' : 'Checking…'}
      size="lg"
      onAction={() => importMutation.mutate()}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFileError('')
              void downloadStudentImportTemplate().catch((caught) =>
                setFileError(getErrorMessage(caught)),
              )
            }}
          >
            Download template
          </Button>
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
            Choose CSV
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => void chooseFile(event.target.files?.[0])}
          />
          {fileName ? <p className="text-sm text-muted-foreground">{fileName}</p> : null}
        </div>
        {preview ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              {preview.valid} ready to import
              {preview.invalid ? ` · ${preview.invalid} need a fix` : ''}
            </p>
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableHead>Row</TableHead>
                    <TableHead>ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Check</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((row) => (
                    <TableRow key={row.row}>
                      <TableCell>{row.row}</TableCell>
                      <TableCell>{row.admission_number || '—'}</TableCell>
                      <TableCell>
                        {row.first_name} {row.last_name}
                      </TableCell>
                      <TableCell>{row.class_name || 'Not placed'}</TableCell>
                      <TableCell
                        className={row.errors.length ? 'text-destructive' : 'text-muted-foreground'}
                      >
                        {row.errors.length ? row.errors.join(' ') : 'Ready'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Use Male or Female for sex, a date like 2018-03-12, and the class name. Guardian and phone can stay empty.
          </p>
        )}
      </div>
    </AppDialog>
  )
}
