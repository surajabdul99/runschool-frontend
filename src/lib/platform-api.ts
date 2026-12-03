import axios from 'axios'

import { getErrorMessage } from '@/lib/api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'
import type {
  OpenedSchool,
  Page,
  PlatformAdmin,
  PlatformStats,
  PlatformTokenResponse,
  School,
  SchoolDetail,
} from '@/types/auth'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const platformApi = axios.create({
  baseURL: `${apiUrl}/api/v1`,
})

platformApi.interceptors.request.use((config) => {
  const token = usePlatformAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

platformApi.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? ''
      if (!url.includes('/platform/auth/login')) {
        usePlatformAuthStore.getState().clearSession()
      }
    }
    return Promise.reject(error)
  },
)

export interface PlatformLoginInput {
  email: string
  password: string
}

export const PLATFORM_PAGE_SIZE = 10

export interface SchoolInput {
  name: string
  slug: string
  category: School['category']
  region: string
  district: string
  currency: string
}

export interface OpenSchoolInput {
  school: SchoolInput
  proprietor: {
    email: string
    full_name: string
    password: string
  }
}

export interface PlatformAdminInput {
  email: string
  full_name: string
  password: string
}

export async function platformLogin(input: PlatformLoginInput): Promise<PlatformTokenResponse> {
  const { data } = await platformApi.post<PlatformTokenResponse>('/platform/auth/login', input)
  return data
}

export async function fetchPlatformStats(): Promise<PlatformStats> {
  const { data } = await platformApi.get<PlatformStats>('/platform/stats')
  return data
}

export async function fetchSchools(page: number): Promise<Page<School>> {
  const { data } = await platformApi.get<Page<School>>('/platform/schools', {
    params: { page, page_size: PLATFORM_PAGE_SIZE },
  })
  return data
}

export async function fetchSchool(schoolId: string): Promise<SchoolDetail> {
  const { data } = await platformApi.get<SchoolDetail>(`/platform/schools/${schoolId}`)
  return data
}

export async function openSchool(input: OpenSchoolInput): Promise<OpenedSchool> {
  const { data } = await platformApi.post<OpenedSchool>('/platform/schools', input)
  return data
}

export async function updateSchool(schoolId: string, input: SchoolInput): Promise<SchoolDetail> {
  const { data } = await platformApi.patch<SchoolDetail>(`/platform/schools/${schoolId}`, input)
  return data
}

export async function setSchoolActive(schoolId: string, isActive: boolean): Promise<SchoolDetail> {
  const { data } = await platformApi.post<SchoolDetail>(`/platform/schools/${schoolId}/active`, {
    is_active: isActive,
  })
  return data
}

export async function deleteSchool(schoolId: string): Promise<void> {
  await platformApi.delete(`/platform/schools/${schoolId}`)
}

export async function fetchPlatformAdmins(page: number): Promise<Page<PlatformAdmin>> {
  const { data } = await platformApi.get<Page<PlatformAdmin>>('/platform/admins', {
    params: { page, page_size: PLATFORM_PAGE_SIZE },
  })
  return data
}

export async function createPlatformAdmin(input: PlatformAdminInput): Promise<PlatformAdmin> {
  const { data } = await platformApi.post<PlatformAdmin>('/platform/admins', input)
  return data
}

export async function setPlatformAdminActive(adminId: string, isActive: boolean): Promise<PlatformAdmin> {
  const { data } = await platformApi.patch<PlatformAdmin>(`/platform/admins/${adminId}`, {
    is_active: isActive,
  })
  return data
}

export { getErrorMessage }
