import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const dashboardChartIds = [
  'students_by_class',
  'attendance_today',
  'fee_collection',
  'attendance_week',
  'fees_by_class',
  'staff_attendance_today',
  'attendance_by_class',
  'report_progress',
  'average_score_by_class',
  'promotions',
  'payments_by_method',
] as const

export type DashboardChartId = (typeof dashboardChartIds)[number]

export const dashboardChartLabels: Record<DashboardChartId, string> = {
  students_by_class: 'Students by class',
  attendance_today: 'Attendance today',
  fee_collection: 'Fee collection',
  attendance_week: 'Attendance this week',
  fees_by_class: 'Fees by class',
  staff_attendance_today: 'Staff attendance today',
  attendance_by_class: 'Attendance by class',
  report_progress: 'Report progress',
  average_score_by_class: 'Average score by class',
  promotions: 'Promotions',
  payments_by_method: 'Payments by method',
}

interface DashboardChartState {
  hiddenByKey: Record<string, DashboardChartId[]>
  hideChart: (key: string, chartId: DashboardChartId) => void
  showChart: (key: string, chartId: DashboardChartId) => void
  showAll: (key: string) => void
}

export const emptyHiddenCharts: DashboardChartId[] = []

export function dashboardChartKey(schoolSlug: string, userId: string) {
  return `${schoolSlug}:${userId}`
}

export const useDashboardChartStore = create<DashboardChartState>()(
  persist(
    (set) => ({
      hiddenByKey: {},
      hideChart: (key, chartId) =>
        set((state) => {
          const current = state.hiddenByKey[key] ?? []
          if (current.includes(chartId)) return state
          return { hiddenByKey: { ...state.hiddenByKey, [key]: [...current, chartId] } }
        }),
      showChart: (key, chartId) =>
        set((state) => ({
          hiddenByKey: {
            ...state.hiddenByKey,
            [key]: (state.hiddenByKey[key] ?? []).filter((item) => item !== chartId),
          },
        })),
      showAll: (key) =>
        set((state) => ({
          hiddenByKey: { ...state.hiddenByKey, [key]: [] },
        })),
    }),
    { name: 'runschool-dashboard-charts' },
  ),
)
