import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface YearState {
  yearBySchool: Record<string, string>
  setYear: (schoolSlug: string, yearId: string) => void
}

export const useYearStore = create<YearState>()(
  persist(
    (set) => ({
      yearBySchool: {},
      setYear: (schoolSlug, yearId) =>
        set((state) => ({
          yearBySchool: { ...state.yearBySchool, [schoolSlug]: yearId },
        })),
    }),
    { name: 'runschool-year' },
  ),
)
