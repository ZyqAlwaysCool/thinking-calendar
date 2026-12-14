import { create } from 'zustand'
import { toast } from 'react-hot-toast'
import { api, extractErrorMessage } from '@/lib/api'
import { PAGE_TEXT } from '@/lib/constants'
import { type ApiResponse, type DashboardSummary, type MonthDashboard } from '@/types'

type MonthResp = {
  recorded_days: number
  missing_days: number
  rate: number
  days: Array<{
    date: string
    has_record: boolean
  }>
}

type SummaryResp = {
  record_count: number
  confirmed_reports: number
  last_updated: string
}

type DashboardState = {
  data: MonthDashboard | null
  summary: DashboardSummary | null
  loading: boolean
  loadingSummary: boolean
  fetchMonth: (month: string, silent?: boolean) => Promise<void>
  fetchSummary: (silent?: boolean) => Promise<void>
}

const mapMonthResp = (resp: MonthResp): MonthDashboard => ({
  recordedDays: resp.recorded_days,
  missingDays: resp.missing_days,
  rate: resp.rate,
  days: resp.days.map(day => ({
    date: day.date,
    hasRecord: day.has_record
  }))
})

const mapSummaryResp = (resp: SummaryResp): DashboardSummary => ({
  recordCount: resp.record_count,
  confirmedReports: resp.confirmed_reports,
  lastUpdated: resp.last_updated || ''
})

export const useDashboardStore = create<DashboardState>((set) => ({
  data: null,
  summary: null,
  loading: false,
  loadingSummary: false,
  fetchMonth: async (month: string, silent = false) => {
    if (!silent) set({ loading: true })
    try {
      const res = await api.get<ApiResponse<MonthResp>>('/dashboard/month', { params: { month } })
      set({ data: mapMonthResp(res.data.data), loading: false })
    } catch (error) {
      set({ loading: false })
      toast.error(extractErrorMessage(error, PAGE_TEXT.loadFail))
      throw error
    }
  },
  fetchSummary: async (silent = false) => {
    if (!silent) set({ loadingSummary: true })
    try {
      const res = await api.get<ApiResponse<SummaryResp>>('/dashboard/summary')
      set({ summary: mapSummaryResp(res.data.data), loadingSummary: false })
    } catch (error) {
      set({ loadingSummary: false })
      if (!silent) toast.error(extractErrorMessage(error, PAGE_TEXT.loadFail))
      throw error
    }
  }
}))
