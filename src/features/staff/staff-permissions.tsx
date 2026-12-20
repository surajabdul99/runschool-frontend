import {
  PAGE_GROUPS,
  PAGE_LABELS,
  defaultPagesForRole,
  type SchoolPage,
} from '@/lib/pages'
import type { StaffRole } from '@/lib/api'

export function StaffPermissions({
  role,
  pages,
  onChange,
  readOnly = false,
}: {
  role: StaffRole
  pages: string[]
  onChange?: (pages: string[]) => void
  readOnly?: boolean
}) {
  const allowed = defaultPagesForRole(role)
  const selected = new Set(pages)

  function toggle(page: SchoolPage) {
    if (readOnly || page === 'dashboard' || !onChange) return
    const next = selected.has(page)
      ? pages.filter((item) => item !== page)
      : [...pages, page]
    onChange(next.includes('dashboard') ? next : ['dashboard', ...next])
  }

  return (
    <div className="flex flex-col gap-3">
      {PAGE_GROUPS.map((group) => {
        const groupPages = group.pages.filter((page) => allowed.includes(page))
        if (groupPages.length === 0) return null
        return (
          <div key={group.label} className="rounded-md border">
            <p className="border-b bg-muted/50 px-3 py-2 text-sm font-medium">{group.label}</p>
            <div className="flex flex-col gap-2 px-3 py-2">
              {groupPages.map((page) => {
                const checked = page === 'dashboard' || selected.has(page)
                return (
                  <label key={page} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={readOnly || page === 'dashboard'}
                      onChange={() => toggle(page)}
                    />
                    {PAGE_LABELS[page]}
                  </label>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
