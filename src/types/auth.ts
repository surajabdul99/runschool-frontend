export type Role = 'PROPRIETOR' | 'HEADMASTER' | 'ACCOUNTANT' | 'TEACHER' | 'PARENT'

export interface User {
  id: string
  school_id: string
  email: string
  full_name: string
  phone_number: string | null
  role: Role
  is_active: boolean
  class_ids: string[]
  pages?: string[]
  created_at: string
}

export function canManageAcademics(role?: Role) {
  return role === 'PROPRIETOR' || role === 'HEADMASTER'
}

export function canTeach(role?: Role) {
  return canManageAcademics(role) || role === 'TEACHER'
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface School {
  id: string
  name: string
  slug: string
  category: 'BASIC' | 'SHS' | 'COMBINED'
  region: string
  district: string
  currency: string
  is_active: boolean
  created_at: string
}

export interface ApiErrorBody {
  code: string
  message: string
  request_id?: string | null
  errors?: { field?: string; message?: string }[]
}

export const ROLE_LABELS: Record<Role, string> = {
  PROPRIETOR: 'Proprietor',
  HEADMASTER: 'Headmaster',
  ACCOUNTANT: 'Accountant',
  TEACHER: 'Teacher',
  PARENT: 'Parent',
}

export interface PlatformAdmin {
  id: string
  email: string
  full_name: string
  is_active: boolean
  created_at: string
}

export interface PlatformTokenResponse {
  access_token: string
  token_type: string
  admin: PlatformAdmin
}

export interface OpenedSchool {
  school: School
  proprietor: User
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface SchoolOwner {
  id: string
  email: string
  full_name: string
  is_active: boolean
}

export interface SchoolDetail extends School {
  owner: SchoolOwner | null
}

export interface PlatformStats {
  school_count: number
  active_school_count: number
  platform_admin_count: number
}
