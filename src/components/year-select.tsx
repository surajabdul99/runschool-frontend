import { Select } from '@/components/ui/select'
import type { AcademicYear } from '@/lib/api'

export function YearSelect({
  years,
  value,
  onValueChange,
  id = 'academic-year',
}: {
  years: readonly AcademicYear[]
  value: string
  onValueChange: (value: string) => void
  id?: string
}) {
  if (years.length === 0) return null
  return (
    <div className="w-56 shrink-0">
      <Select
        id={id}
        value={value}
        onValueChange={onValueChange}
        options={years.map((year) => ({
          value: year.id,
          label: year.is_current ? `${year.name} · Current` : year.name,
        }))}
        placeholder="Academic year"
      />
    </div>
  )
}
