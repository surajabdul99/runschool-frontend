import axios from 'axios'

import type { ApiErrorBody, Page, Role, School, TokenResponse, User } from '@/types/auth'
import { useAuthStore } from '@/stores/auth-store'
import { resolveSchoolSlug } from '@/lib/tenant'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: `${apiUrl}/api/v1`,
})

api.interceptors.request.use((config) => {
  const urlSlug = resolveSchoolSlug()
  const storedSlug = useAuthStore.getState().schoolSlug
  const slug = urlSlug ?? storedSlug
  const token = useAuthStore.getState().token
  if (slug) config.headers['X-School-Slug'] = slug
  if (token && (!urlSlug || storedSlug === urlSlug)) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? ''
      if (!url.includes('/auth/login')) {
        useAuthStore.getState().clearSession()
      }
    }
    return Promise.reject(error)
  },
)

export interface LoginInput {
  email: string
  password: string
  schoolSlug: string
}

export async function login(input: LoginInput): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>(
    '/auth/login',
    { email: input.email, password: input.password },
    { headers: { 'X-School-Slug': input.schoolSlug } },
  )
  return data
}

export async function forgotPassword(input: { email: string }): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/auth/forgot-password', {
    email: input.email,
  })
  return data
}

export async function resetPassword(input: { token: string; password: string }): Promise<void> {
  await api.post('/auth/reset-password', {
    token: input.token,
    password: input.password,
  })
}

export async function fetchCurrentSchool(): Promise<School> {
  const { data } = await api.get<School>('/schools/current')
  return data
}

export type LandingAccent = 'forest' | 'gold' | 'clay' | 'blue'

export interface LandingHighlight {
  title: string
  body: string
}

export interface SchoolLanding {
  school_name: string
  tagline: string
  about: string
  logo: string
  hero_image: string
  highlights: LandingHighlight[]
  address: string
  location: string
  email: string
  phone_number: string
  accent: LandingAccent
}

export async function fetchSchoolLanding(): Promise<SchoolLanding> {
  const { data } = await api.get<SchoolLanding>('/schools/landing')
  return data
}

export async function saveSchoolLanding(input: SchoolLanding): Promise<SchoolLanding> {
  const { data } = await api.put<SchoolLanding>('/schools/landing', input)
  return data
}

export async function fetchCurrentUser(): Promise<User> {
  const { data } = await api.get<User>('/auth/me')
  return data
}

export const STAFF_PAGE_SIZE = 10

export type StaffRole = Extract<Role, 'HEADMASTER' | 'ACCOUNTANT' | 'TEACHER'>

export interface StaffInput {
  email: string
  full_name: string
  password: string
  role: StaffRole
  phone_number: string | null
  class_ids: string[]
  pages: string[]
}

export async function fetchStaff(page: number, q = ''): Promise<Page<User>> {
  const { data } = await api.get<Page<User>>('/users', {
    params: { page, page_size: STAFF_PAGE_SIZE, q: q || undefined },
  })
  return data
}

export async function fetchStaffMember(userId: string): Promise<User> {
  const { data } = await api.get<User>(`/users/${userId}`)
  return data
}

export async function createStaff(input: StaffInput): Promise<User> {
  const { data } = await api.post<User>('/users', input)
  return data
}

export interface StaffUpdate {
  email: string
  full_name: string
  role: StaffRole
  phone_number: string | null
  class_ids: string[]
  pages: string[]
  password?: string
}

export async function updateStaff(userId: string, input: StaffUpdate): Promise<User> {
  const { data } = await api.patch<User>(`/users/${userId}`, input)
  return data
}

export async function deleteStaff(userId: string): Promise<void> {
  await api.delete(`/users/${userId}`)
}

export async function setStaffActive(userId: string, isActive: boolean): Promise<User> {
  const { data } = await api.post<User>(`/users/${userId}/active`, { is_active: isActive })
  return data
}

export interface AcademicYear {
  id: string
  name: string
  starts_on: string
  ends_on: string
  is_current: boolean
}

export interface AcademicTerm {
  id: string
  name: string
  sequence: number
  starts_on: string | null
  ends_on: string | null
  is_current: boolean
  is_locked: boolean
}

export interface AcademicSection {
  id: string
  name: string
  sort_order: number
  label: string
}

export interface AcademicClass {
  id: string
  name: string
  sort_order: number
  sections: AcademicSection[]
}

export interface AcademicSetup {
  years: AcademicYear[]
  classes: AcademicClass[]
  suggested_classes: string[]
}

export interface AcademicYearDetail {
  year: AcademicYear
  terms: AcademicTerm[]
}

export interface YearInput {
  name: string
  starts_on: string
  ends_on: string
}

export interface TermDatesInput {
  starts_on: string | null
  ends_on: string | null
}

export async function fetchAcademics(): Promise<AcademicSetup> {
  const { data } = await api.get<AcademicSetup>('/academics')
  return data
}

export async function fetchAcademicYear(yearId: string): Promise<AcademicYearDetail> {
  const { data } = await api.get<AcademicYearDetail>(`/academics/years/${yearId}`)
  return data
}

export async function createAcademicYear(input: YearInput): Promise<AcademicYear> {
  const { data } = await api.post<AcademicYear>('/academics/years', input)
  return data
}

export async function updateAcademicYear(yearId: string, input: YearInput): Promise<AcademicYear> {
  const { data } = await api.patch<AcademicYear>(`/academics/years/${yearId}`, input)
  return data
}

export async function setCurrentAcademicYear(yearId: string): Promise<AcademicYear> {
  const { data } = await api.post<AcademicYear>(`/academics/years/${yearId}/current`)
  return data
}

export async function updateTermDates(termId: string, input: TermDatesInput): Promise<AcademicTerm> {
  const { data } = await api.patch<AcademicTerm>(`/academics/terms/${termId}`, input)
  return data
}

export async function setCurrentTerm(termId: string): Promise<AcademicTerm> {
  const { data } = await api.post<AcademicTerm>(`/academics/terms/${termId}/current`)
  return data
}

export async function createClass(name: string): Promise<AcademicClass> {
  const { data } = await api.post<AcademicClass>('/academics/classes', { name })
  return data
}

export async function addStandardClasses(): Promise<AcademicClass[]> {
  const { data } = await api.post<AcademicClass[]>('/academics/classes/standard')
  return data
}

export async function updateClass(classId: string, name: string): Promise<AcademicClass> {
  const { data } = await api.patch<AcademicClass>(`/academics/classes/${classId}`, { name })
  return data
}

export async function moveClass(classId: string, direction: 'up' | 'down'): Promise<AcademicClass> {
  const { data } = await api.post<AcademicClass>(`/academics/classes/${classId}/move`, { direction })
  return data
}

export async function deleteClass(classId: string): Promise<void> {
  await api.delete(`/academics/classes/${classId}`)
}

export async function fetchClass(classId: string): Promise<AcademicClass> {
  const { data } = await api.get<AcademicClass>(`/academics/classes/${classId}`)
  return data
}

export async function createSection(classId: string, name: string): Promise<AcademicSection> {
  const { data } = await api.post<AcademicSection>(`/academics/classes/${classId}/sections`, { name })
  return data
}

export async function updateSection(
  classId: string,
  sectionId: string,
  name: string,
): Promise<AcademicSection> {
  const { data } = await api.patch<AcademicSection>(
    `/academics/classes/${classId}/sections/${sectionId}`,
    { name },
  )
  return data
}

export async function moveSection(
  classId: string,
  sectionId: string,
  direction: 'up' | 'down',
): Promise<AcademicSection> {
  const { data } = await api.post<AcademicSection>(
    `/academics/classes/${classId}/sections/${sectionId}/move`,
    { direction },
  )
  return data
}

export async function deleteSection(classId: string, sectionId: string): Promise<void> {
  await api.delete(`/academics/classes/${classId}/sections/${sectionId}`)
}

export const STUDENT_PAGE_SIZE = 10

export type Sex = 'MALE' | 'FEMALE'
export type GuardianRelationship = 'MOTHER' | 'FATHER' | 'GUARDIAN'

export interface Student {
  id: string
  first_name: string
  last_name: string
  sex: Sex
  date_of_birth: string | null
  admission_number: string
  unenrolled_on: string | null
  unenrollment_reason: string | null
  created_at: string
}

export interface StudentListItem extends Student {
  placement: string | null
  guardian_phone: string | null
}

export interface StudentSummary {
  total: number
  unplaced: number
  unenrolled: number
  classes: { class_id: string; name: string; count: number }[]
}

export const UNENROLLMENT_REASONS = [
  'Behavior Reasons',
  'Low Attendance',
  'Academic Reasons',
  'Health Reasons',
  'Disciplinary Reasons',
  'Nonpayment of Fees',
  'Graduated',
  'Others',
] as const

export interface Guardian {
  id: string
  full_name: string
  phone_number: string
  relationship: GuardianRelationship
  is_primary: boolean
}

export interface Enrollment {
  id: string
  academic_year_id: string
  year_name: string
  class_id: string
  class_name: string
  section_id: string | null
  section_label: string | null
}

export interface StudentDetail {
  student: Student
  guardians: Guardian[]
  enrollment: Enrollment | null
}

export interface StudentInput {
  first_name: string
  last_name: string
  sex: Sex
  date_of_birth: string | null
  admission_number: string
}

export interface StudentCreateInput extends StudentInput {
  class_id?: string | null
  section_id?: string | null
}

export interface GuardianInput {
  full_name: string
  phone_number: string
  relationship: GuardianRelationship
  is_primary: boolean
}

export async function fetchStudents(
  page: number,
  q = '',
  classId = '',
  unplaced = false,
  pageSize = STUDENT_PAGE_SIZE,
  yearId = '',
  status = '',
): Promise<Page<StudentListItem>> {
  const { data } = await api.get<Page<StudentListItem>>('/students', {
    params: {
      page,
      page_size: pageSize,
      q: q || undefined,
      class_id: classId || undefined,
      unplaced: unplaced || undefined,
      year_id: yearId || undefined,
      status: status || undefined,
    },
  })
  return data
}

export async function fetchStudentSummary(yearId = ''): Promise<StudentSummary> {
  const { data } = await api.get<StudentSummary>('/students/summary', {
    params: { year_id: yearId || undefined },
  })
  return data
}

export interface PromotionSummary {
  from_year_id: string | null
  from_year_name: string | null
  to_year_id: string | null
  to_year_name: string | null
  pending: number
  needs_next_year: boolean
}

export interface PromotionItem {
  student_id: string
  admission_number: string
  full_name: string
  from_placement: string
  status: 'promoted' | 'unpromoted'
  to_placement: string | null
}

export async function fetchPromotionSummary(): Promise<PromotionSummary> {
  const { data } = await api.get<PromotionSummary>('/students/promotions/summary')
  return data
}

export async function fetchPromotions(input: {
  from_year_id: string
  from_class_id: string
  to_year_id: string
  page: number
  q?: string
  status?: string
}): Promise<Page<PromotionItem>> {
  const { data } = await api.get<Page<PromotionItem>>('/students/promotions', {
    params: {
      from_year_id: input.from_year_id,
      from_class_id: input.from_class_id,
      to_year_id: input.to_year_id,
      page: input.page,
      page_size: STUDENT_PAGE_SIZE,
      q: input.q || undefined,
      status: input.status || undefined,
    },
  })
  return data
}

export async function promoteStudents(input: {
  from_year_id: string
  from_class_id: string
  to_year_id: string
  to_class_id: string
  section_id?: string
  student_ids: string[]
}): Promise<{ promoted: number; skipped: number }> {
  const { data } = await api.post<{ promoted: number; skipped: number }>('/students/promotions', input)
  return data
}

export async function fetchStudent(studentId: string, yearId = ''): Promise<StudentDetail> {
  const { data } = await api.get<StudentDetail>(`/students/${studentId}`, {
    params: { year_id: yearId || undefined },
  })
  return data
}

export async function createStudent(input: StudentCreateInput): Promise<Student> {
  const { data } = await api.post<Student>('/students', input)
  return data
}

export async function updateStudent(studentId: string, input: StudentInput): Promise<Student> {
  const { data } = await api.patch<Student>(`/students/${studentId}`, input)
  return data
}

export async function deleteStudent(studentId: string): Promise<void> {
  await api.delete(`/students/${studentId}`)
}

export async function unenrollStudent(
  studentId: string,
  input: { reason: string; unenrolled_on: string },
): Promise<Student> {
  const { data } = await api.post<Student>(`/students/${studentId}/unenroll`, input)
  return data
}

export async function reenrollStudent(
  studentId: string,
  classId: string,
  sectionId: string | null,
): Promise<Student> {
  const { data } = await api.post<Student>(`/students/${studentId}/reenroll`, {
    class_id: classId,
    section_id: sectionId,
  })
  return data
}

export async function createGuardian(studentId: string, input: GuardianInput): Promise<Guardian> {
  const { data } = await api.post<Guardian>(`/students/${studentId}/guardians`, input)
  return data
}

export async function updateGuardian(
  studentId: string,
  guardianId: string,
  input: GuardianInput,
): Promise<Guardian> {
  const { data } = await api.patch<Guardian>(`/students/${studentId}/guardians/${guardianId}`, input)
  return data
}

export async function deleteGuardian(studentId: string, guardianId: string): Promise<void> {
  await api.delete(`/students/${studentId}/guardians/${guardianId}`)
}

export async function placeStudent(
  studentId: string,
  classId: string,
  sectionId: string | null,
): Promise<Enrollment> {
  const { data } = await api.put<Enrollment>(`/students/${studentId}/enrollment`, {
    class_id: classId,
    section_id: sectionId,
  })
  return data
}

export async function clearStudentPlacement(studentId: string): Promise<void> {
  await api.delete(`/students/${studentId}/enrollment`)
}

export type FeeCadence = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY' | 'YEARLY'
export type PaymentMethod = 'CASH' | 'BANK'

export interface FeeYear {
  id: string
  name: string
}

export interface FeeType {
  id: string
  name: string
  is_active: boolean
}

export interface FeeAmount {
  id: string
  fee_type_id: string
  fee_type_name: string
  class_id: string | null
  class_name: string | null
  cadence: FeeCadence
  term_sequence: number | null
  periods: number[] | null
  amount: number
}

export interface FeesScreen {
  year: FeeYear | null
  types: FeeType[]
  amounts: FeeAmount[]
}

export interface FeeTypeInput {
  name: string
  is_active: boolean
}

export interface FeeAmountInput {
  fee_type_id: string
  class_id: string | null
  cadence: FeeCadence
  term_sequence: number | null
  periods: number[] | null
  amount: number
}

export interface BillListItem {
  id: string
  student_id: string
  student_name: string
  admission_number: string
  class_id: string | null
  placement: string | null
  total: number
  paid: number
  balance: number
  due_now: number
}

export interface BillsScreen {
  year_name: string | null
  current_term: number | null
  to_collect_now: number
  still_to_pay: number
  pupils_to_collect: number
  classes: { class_id: string; name: string; count: number }[]
  items: BillListItem[]
  total: number
  page: number
  page_size: number
}

export interface BillLineView {
  fee_name: string
  cadence: FeeCadence
  term_sequence: number
  period_count: number
  amount: number
  paid: number
  balance: number
}

export interface PaymentRecord {
  id: string
  amount: number
  method: PaymentMethod
  paid_on: string
  fee_name: string
  note: string
  receipt_number: string | null
  created_at: string
}

export interface DiscountRecord {
  id: string
  amount: number
  applied_on: string
  fee_name: string
  note: string
  created_at: string
}

export interface BillDetail {
  id: string
  student_id: string
  student_name: string
  admission_number: string
  year_name: string
  current_term: number
  total: number
  paid: number
  discounted: number
  balance: number
  due_now: number
  later: number
  lines: BillLineView[]
  payments: PaymentRecord[]
  discounts: DiscountRecord[]
}

export interface GenerateBillsResult {
  created: number
  refreshed: number
  skipped: number
}

export interface TransactionItem {
  id: string
  bill_id: string
  student_id: string
  student_name: string
  admission_number: string
  class_id: string | null
  placement: string | null
  fee_name: string
  amount: number
  method: PaymentMethod | null
  kind: 'PAYMENT' | 'DISCOUNT'
  receipt_number: string | null
  paid_on: string
  note: string
}

export interface TransactionsScreen {
  year_name: string | null
  collected: number
  discounted: number
  classes: { class_id: string; name: string; count: number }[]
  fee_names: string[]
  items: TransactionItem[]
  total: number
  page: number
  page_size: number
}

export const BILL_PAGE_SIZE = 10
export const TRANSACTION_PAGE_SIZE = 10

export async function fetchFees(yearId = ''): Promise<FeesScreen> {
  const { data } = await api.get<FeesScreen>('/fees', {
    params: { year_id: yearId || undefined },
  })
  return data
}

export async function createFeeType(input: FeeTypeInput): Promise<FeeType> {
  const { data } = await api.post<FeeType>('/fees/types', input)
  return data
}

export async function updateFeeType(feeTypeId: string, input: FeeTypeInput): Promise<FeeType> {
  const { data } = await api.patch<FeeType>(`/fees/types/${feeTypeId}`, input)
  return data
}

export async function createFeeAmount(input: FeeAmountInput): Promise<FeeAmount> {
  const { data } = await api.post<FeeAmount>('/fees/amounts', input)
  return data
}

export async function updateFeeAmount(amountId: string, input: FeeAmountInput): Promise<FeeAmount> {
  const { data } = await api.patch<FeeAmount>(`/fees/amounts/${amountId}`, input)
  return data
}

export async function deleteFeeAmount(amountId: string): Promise<void> {
  await api.delete(`/fees/amounts/${amountId}`)
}

export async function fetchBills(
  page: number,
  q = '',
  classId = '',
  status = '',
  yearId = '',
): Promise<BillsScreen> {
  const { data } = await api.get<BillsScreen>('/fees/bills', {
    params: {
      page,
      page_size: BILL_PAGE_SIZE,
      q: q || undefined,
      class_id: classId || undefined,
      status: status || undefined,
      year_id: yearId || undefined,
    },
  })
  return data
}

export async function fetchTransactions(
  page: number,
  q = '',
  classId = '',
  feeName = '',
  method = '',
  dateFrom = '',
  dateTo = '',
  yearId = '',
): Promise<TransactionsScreen> {
  const { data } = await api.get<TransactionsScreen>('/fees/transactions', {
    params: {
      page,
      page_size: TRANSACTION_PAGE_SIZE,
      q: q || undefined,
      class_id: classId || undefined,
      fee_name: feeName || undefined,
      method: method || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      year_id: yearId || undefined,
    },
  })
  return data
}

export async function generateBills(): Promise<GenerateBillsResult> {
  const { data } = await api.post<GenerateBillsResult>('/fees/bills/generate')
  return data
}

export async function fetchBill(billId: string): Promise<BillDetail> {
  const { data } = await api.get<BillDetail>(`/fees/bills/${billId}`)
  return data
}

export async function fetchStudentBill(studentId: string, yearId = ''): Promise<BillDetail> {
  const { data } = await api.get<BillDetail>(`/fees/students/${studentId}/bill`, {
    params: { year_id: yearId || undefined },
  })
  return data
}

export async function createPayment(
  billId: string,
  input: { amount: number; method: PaymentMethod; paid_on: string; fee_name: string; note: string },
): Promise<PaymentRecord> {
  const { data } = await api.post<PaymentRecord>(`/fees/bills/${billId}/payments`, input)
  return data
}

export async function deletePayment(billId: string, paymentId: string): Promise<void> {
  await api.delete(`/fees/bills/${billId}/payments/${paymentId}`)
}

export async function createDiscount(
  billId: string,
  input: { amount: number; applied_on: string; fee_name: string; note: string },
): Promise<DiscountRecord> {
  const { data } = await api.post<DiscountRecord>(`/fees/bills/${billId}/discounts`, input)
  return data
}

export async function deleteDiscount(billId: string, discountId: string): Promise<void> {
  await api.delete(`/fees/bills/${billId}/discounts/${discountId}`)
}

export async function downloadPaymentReceipt(billId: string, paymentId: string): Promise<void> {
  await downloadPdf(`/fees/bills/${billId}/payments/${paymentId}/receipt`, {}, 'receipt.pdf')
}

export interface SchoolSubject {
  id: string
  name: string
  sort_order: number
  class_ids: string[]
}

export interface TestType {
  id: string
  name: string
}

export interface AssessmentComponent {
  id: string
  name: string
  test_type_id: string | null
  test_type_name: string | null
  weight: number
  max_score: number
  sort_order: number
  has_scores: boolean
}

export interface AssessmentScheme {
  components: AssessmentComponent[]
  weight_total: number
}

export interface ScoreSheetStudent {
  student_id: string
  admission_number: string
  full_name: string
  scores: { component_id: string; points: number | null }[]
}

export interface ScoreSheet {
  term_id: string
  subject_id: string
  is_locked: boolean
  scheme_ready: boolean
  components: AssessmentComponent[]
  students: ScoreSheetStudent[]
}

export interface ReportCard {
  student_id: string
  first_name: string
  last_name: string
  full_name: string
  admission_number: string
  guardian_name: string | null
  term_id: string
  term_name: string
  year_name: string
  placement: string | null
  is_locked: boolean
  scheme_ready: boolean
  subjects: {
    name: string
    total: number | null
    components: { name: string; weight: number; max_score: number; points: number | null }[]
  }[]
}

export interface ReportCardTemplate {
  school_name: string
  address: string
  location: string
  email: string
  phone_number: string
  logo: string
  additional_columns: string[]
  additional_sections: string[]
}

export async function fetchSubjects(): Promise<SchoolSubject[]> {
  const { data } = await api.get<SchoolSubject[]>('/marks/subjects')
  return data
}

export async function createSubject(name: string): Promise<SchoolSubject> {
  const { data } = await api.post<SchoolSubject>('/marks/subjects', { name })
  return data
}

export async function updateSubject(subjectId: string, name: string): Promise<SchoolSubject> {
  const { data } = await api.patch<SchoolSubject>(`/marks/subjects/${subjectId}`, { name })
  return data
}

export async function setClassSubjects(classId: string, subjectIds: string[]): Promise<string[]> {
  const { data } = await api.put<string[]>(`/marks/classes/${classId}/subjects`, { subject_ids: subjectIds })
  return data
}

export async function fetchTestTypes(): Promise<TestType[]> {
  const { data } = await api.get<TestType[]>('/marks/test-types')
  return data
}

export async function createTestType(name: string): Promise<TestType> {
  const { data } = await api.post<TestType>('/marks/test-types', { name })
  return data
}

export async function updateTestType(typeId: string, name: string): Promise<TestType> {
  const { data } = await api.patch<TestType>(`/marks/test-types/${typeId}`, { name })
  return data
}

export async function fetchScheme(yearId: string): Promise<AssessmentScheme> {
  const { data } = await api.get<AssessmentScheme>(`/marks/years/${yearId}/components`)
  return data
}

export async function createComponent(
  yearId: string,
  input: { name: string; test_type_id: string; weight: number; max_score: number; sort_order: number },
): Promise<AssessmentComponent> {
  const { data } = await api.post<AssessmentComponent>(`/marks/years/${yearId}/components`, input)
  return data
}

export async function updateComponent(
  componentId: string,
  input: { name: string; test_type_id: string; weight: number; max_score: number; sort_order: number },
): Promise<AssessmentComponent> {
  const { data } = await api.patch<AssessmentComponent>(`/marks/components/${componentId}`, input)
  return data
}

export async function deleteComponent(componentId: string): Promise<void> {
  await api.delete(`/marks/components/${componentId}`)
}

export async function setTermLocked(termId: string, locked: boolean): Promise<AcademicTerm> {
  const { data } = await api.post<AcademicTerm>(`/marks/terms/${termId}/lock`, { locked })
  return data
}

export async function fetchScoreSheet(classId: string, termId: string, subjectId: string): Promise<ScoreSheet> {
  const { data } = await api.get<ScoreSheet>('/marks/scores', {
    params: { class_id: classId, term_id: termId, subject_id: subjectId },
  })
  return data
}

export async function saveScoreSheet(input: {
  term_id: string
  subject_id: string
  entries: { student_id: string; component_id: string; points: number }[]
}): Promise<ScoreSheet> {
  const { data } = await api.put<ScoreSheet>('/marks/scores', input)
  return data
}

export async function fetchReportCard(studentId: string, termId: string): Promise<ReportCard> {
  const { data } = await api.get<ReportCard>(`/marks/report-cards/${studentId}`, { params: { term_id: termId } })
  return data
}

export async function fetchReportCardTemplate(): Promise<ReportCardTemplate> {
  const { data } = await api.get<ReportCardTemplate>('/marks/report-card-template')
  return data
}

export async function saveReportCardTemplate(input: ReportCardTemplate): Promise<ReportCardTemplate> {
  const { data } = await api.put<ReportCardTemplate>('/marks/report-card-template', input)
  return data
}

export interface ReportListItem {
  student_id: string
  admission_number: string
  full_name: string
  completed_tests: number
  expected_tests: number
  average_score: number | null
  status: 'no_records' | 'in_progress' | 'complete'
}

export interface ReportList {
  class_id: string
  class_name: string
  term_id: string
  term_name: string
  year_name: string
  is_locked: boolean
  scheme_ready: boolean
  items: ReportListItem[]
}

export async function fetchClassReports(classId: string, termId: string, q = ''): Promise<ReportList> {
  const { data } = await api.get<ReportList>('/marks/reports', {
    params: { class_id: classId, term_id: termId, q: q || undefined },
  })
  return data
}

export async function downloadStudentReportPdf(studentId: string, termId: string): Promise<void> {
  await downloadPdf(`/marks/report-cards/${studentId}/pdf`, { term_id: termId }, 'report-card.pdf')
}

export async function downloadClassReportPdf(classId: string, termId: string): Promise<void> {
  await downloadPdf('/marks/reports/pdf', { class_id: classId, term_id: termId }, 'class-reports.pdf')
}

export async function downloadBlankClassReportPdf(classId: string, termId: string): Promise<void> {
  await downloadPdf(
    '/marks/reports/blank-pdf',
    { class_id: classId, term_id: termId },
    'blank-reports.pdf',
  )
}

export interface StudentImportRow {
  row: number
  admission_number: string
  first_name: string
  last_name: string
  sex: string
  date_of_birth: string
  class_name: string
  section_name: string
  guardian_name: string
  guardian_phone: string
  relationship: string
  errors: string[]
}

export interface StudentImportPreview {
  rows: StudentImportRow[]
  valid: number
  invalid: number
}

export async function downloadStudentImportTemplate(): Promise<void> {
  await downloadCsv('/students/import/template', {}, 'students-import.csv')
}

export async function validateStudentImport(csv: string): Promise<StudentImportPreview> {
  const { data } = await api.post<StudentImportPreview>('/students/import/validate', csv, {
    headers: { 'Content-Type': 'text/csv' },
  })
  return data
}

export async function importStudents(csv: string): Promise<{ created: number }> {
  const { data } = await api.post<{ created: number }>('/students/import', csv, {
    headers: { 'Content-Type': 'text/csv' },
  })
  return data
}

export async function exportStudents(
  q: string,
  classId: string,
  unplaced: boolean,
  yearId?: string,
  status?: string,
): Promise<void> {
  await downloadCsv(
    '/students/export',
    {
      q: q || undefined,
      class_id: classId || undefined,
      unplaced: unplaced ? 'true' : undefined,
      year_id: yearId,
      status: status || undefined,
    },
    'students.csv',
  )
}

export async function exportStaff(q: string): Promise<void> {
  await downloadCsv('/users/export', { q: q || undefined }, 'staff.csv')
}

export async function exportBills(
  q: string,
  classId: string,
  status: string,
  yearId?: string,
): Promise<void> {
  await downloadCsv(
    '/fees/bills/export',
    {
      q: q || undefined,
      class_id: classId || undefined,
      status: status || undefined,
      year_id: yearId,
    },
    'fees-collection.csv',
  )
}

export async function exportTransactions(
  q: string,
  classId: string,
  feeName: string,
  method: string,
  dateFrom: string,
  dateTo: string,
  yearId?: string,
): Promise<void> {
  await downloadCsv(
    '/fees/transactions/export',
    {
      q: q || undefined,
      class_id: classId || undefined,
      fee_name: feeName || undefined,
      method: method || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      year_id: yearId,
    },
    'fee-transactions.csv',
  )
}

export async function exportStudentAttendance(params: {
  day?: string
  dateFrom?: string
  dateTo?: string
  classId?: string
  mark?: string
  q?: string
  yearId?: string
}): Promise<void> {
  await downloadCsv(
    '/attendance/students/export',
    {
      day: params.day,
      date_from: params.dateFrom,
      date_to: params.dateTo,
      class_id: params.classId || undefined,
      mark: params.mark || undefined,
      q: params.q || undefined,
      year_id: params.yearId,
    },
    'student-attendance.csv',
  )
}

export async function exportStaffAttendance(params: {
  day?: string
  dateFrom?: string
  dateTo?: string
  mark?: string
  q?: string
  yearId?: string
}): Promise<void> {
  await downloadCsv(
    '/attendance/staff/export',
    {
      day: params.day,
      date_from: params.dateFrom,
      date_to: params.dateTo,
      mark: params.mark || undefined,
      q: params.q || undefined,
      year_id: params.yearId,
    },
    'staff-attendance.csv',
  )
}

export async function exportScores(classId: string, termId: string, subjectId: string): Promise<void> {
  await downloadCsv(
    '/marks/scores/export',
    { class_id: classId, term_id: termId, subject_id: subjectId },
    'scores.csv',
  )
}

export async function exportReports(classId: string, termId: string, q: string): Promise<void> {
  await downloadCsv(
    '/marks/reports/export',
    { class_id: classId, term_id: termId, q: q || undefined },
    'reports.csv',
  )
}

async function downloadPdf(
  path: string,
  params: Record<string, string>,
  fallbackName: string,
): Promise<void> {
  await downloadFile(path, params, fallbackName)
}

export async function downloadCsv(
  path: string,
  params: Record<string, string | undefined>,
  fallbackName: string,
): Promise<void> {
  await downloadFile(path, params, fallbackName)
}

async function downloadFile(
  path: string,
  params: Record<string, string | undefined>,
  fallbackName: string,
): Promise<void> {
  const response = await api.get<Blob>(path, { params, responseType: 'blob' })
  const filename = filenameFromDisposition(response.headers['content-disposition']) ?? fallbackName
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function filenameFromDisposition(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = /filename="([^"]+)"/.exec(value)
  return match?.[1] ?? null
}

export async function getDownloadErrorMessage(error: unknown): Promise<string> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text()) as ApiErrorBody
      return getErrorMessage({
        ...error,
        response: { ...error.response, data: body },
      })
    } catch {
      return getErrorMessage(error)
    }
  }
  return getErrorMessage(error)
}

export type AttendanceMark = 'PRESENT' | 'ABSENT'

export interface AttendanceStudent {
  student_id: string
  admission_number: string
  full_name: string
  mark: AttendanceMark | null
}

export interface AttendanceRoll {
  class_id: string
  class_name: string
  day: string
  year_name: string
  present: number
  absent: number
  unmarked: number
  items: AttendanceStudent[]
}

export interface AttendanceHistoryItem {
  id: string
  student_id: string
  admission_number: string
  full_name: string
  class_id: string
  class_name: string
  day: string
  mark: AttendanceMark
}

export interface AttendanceHistory {
  items: AttendanceHistoryItem[]
  total: number
}

export interface AttendanceDaySummary {
  day: string
  present: number
  absent: number
  unmarked: number
  total: number
}

export async function fetchAttendanceRoll(
  classId: string,
  day: string,
  yearId = '',
): Promise<AttendanceRoll> {
  const { data } = await api.get<AttendanceRoll>('/attendance/students', {
    params: { class_id: classId, day, year_id: yearId || undefined },
  })
  return data
}

export async function saveAttendanceRoll(input: {
  class_id: string
  day: string
  entries: { student_id: string; mark: AttendanceMark }[]
}): Promise<AttendanceRoll> {
  const { data } = await api.put<AttendanceRoll>('/attendance/students', input)
  return data
}

export interface AttendanceInsightDay {
  day: string
  present: number
  absent: number
  unmarked: number
  total: number
}

export interface AttendanceInsightClass {
  class_id: string
  name: string
  present: number
  absent: number
  unmarked: number
  total: number
  attendance_rate: number | null
}

export interface AttendanceInsightStudent {
  student_id: string
  full_name: string
  admission_number: string
  class_id: string
  class_name: string
  present: number
  absent: number
  unmarked: number
}

export interface AttendanceInsightStaffPerson {
  user_id: string
  full_name: string
  role: string
  present: number
  absent: number
  unmarked: number
}

export interface AttendanceInsightStaff {
  present: number
  absent: number
  unmarked: number
  total: number
  people: AttendanceInsightStaffPerson[]
}

export interface AttendanceInsights {
  year_name: string
  date_from: string
  date_to: string
  present: number
  absent: number
  unmarked: number
  total: number
  attendance_rate: number | null
  days: AttendanceInsightDay[]
  classes: AttendanceInsightClass[]
  students: AttendanceInsightStudent[]
  staff: AttendanceInsightStaff | null
}

export async function fetchAttendanceInsights(input: {
  date_from: string
  date_to: string
  class_id?: string
  year_id?: string
}): Promise<AttendanceInsights> {
  const { data } = await api.get<AttendanceInsights>('/attendance/insights', {
    params: {
      date_from: input.date_from,
      date_to: input.date_to,
      class_id: input.class_id || undefined,
      year_id: input.year_id || undefined,
    },
  })
  return data
}

export async function fetchAttendanceHistory(input: {
  date_from: string
  date_to: string
  class_id?: string
  mark?: AttendanceMark
  q?: string
  year_id?: string
}): Promise<AttendanceHistory> {
  const { data } = await api.get<AttendanceHistory>('/attendance/students/history', {
    params: {
      date_from: input.date_from,
      date_to: input.date_to,
      class_id: input.class_id || undefined,
      mark: input.mark,
      q: input.q || undefined,
      year_id: input.year_id || undefined,
    },
  })
  return data
}

export interface StaffAttendancePerson {
  user_id: string
  full_name: string
  role: string
  mark: AttendanceMark | null
  check_in: string | null
  check_out: string | null
}

export interface StaffAttendanceRoll {
  day: string
  year_name: string
  present: number
  absent: number
  unmarked: number
  items: StaffAttendancePerson[]
}

export interface StaffAttendanceHistoryItem {
  id: string
  user_id: string
  full_name: string
  role: string
  day: string
  mark: AttendanceMark
  check_in: string | null
  check_out: string | null
}

export interface StaffAttendanceHistory {
  items: StaffAttendanceHistoryItem[]
  total: number
}

export async function fetchStaffAttendanceRoll(day: string, yearId = ''): Promise<StaffAttendanceRoll> {
  const { data } = await api.get<StaffAttendanceRoll>('/attendance/staff', {
    params: { day, year_id: yearId || undefined },
  })
  return data
}

export async function saveStaffAttendanceRoll(input: {
  day: string
  entries: {
    user_id: string
    mark: AttendanceMark
    check_in: string | null
    check_out: string | null
  }[]
}): Promise<StaffAttendanceRoll> {
  const { data } = await api.put<StaffAttendanceRoll>('/attendance/staff', input)
  return data
}

export async function fetchStaffAttendanceHistory(input: {
  date_from: string
  date_to: string
  mark?: AttendanceMark
  q?: string
  year_id?: string
}): Promise<StaffAttendanceHistory> {
  const { data } = await api.get<StaffAttendanceHistory>('/attendance/staff/history', {
    params: {
      date_from: input.date_from,
      date_to: input.date_to,
      mark: input.mark,
      q: input.q || undefined,
      year_id: input.year_id || undefined,
    },
  })
  return data
}

export async function fetchStaffAttendanceSummary(
  day: string,
  yearId = '',
): Promise<AttendanceDaySummary> {
  const { data } = await api.get<AttendanceDaySummary>('/attendance/staff/summary', {
    params: { day, year_id: yearId || undefined },
  })
  return data
}

export async function fetchAttendanceSummary(day: string, yearId = ''): Promise<AttendanceDaySummary> {
  const { data } = await api.get<AttendanceDaySummary>('/attendance/students/summary', {
    params: { day, year_id: yearId || undefined },
  })
  return data
}

export interface DashboardClassCount {
  class_id: string
  name: string
  count: number
}

export interface DashboardAttendanceClass {
  class_id: string
  name: string
  present: number
  absent: number
  unmarked: number
  total: number
}

export interface DashboardDayPoint {
  day: string
  present: number
  absent: number
  unmarked: number
  total: number
}

export interface DashboardFeeClass {
  class_id: string
  name: string
  collected: number
  outstanding: number
}

export interface DashboardPayment {
  id: string
  student_name: string
  fee_name: string
  amount: number
  method: string | null
  paid_on: string
  receipt_number: string | null
}

export interface DashboardStudents {
  total: number
  unplaced: number
  classes: DashboardClassCount[]
}

export interface DashboardAttendance {
  day: string
  present: number
  absent: number
  unmarked: number
  total: number
  classes: DashboardAttendanceClass[]
  trend: DashboardDayPoint[]
}

export interface DashboardFees {
  collected: number
  discounted: number
  still_to_pay: number
  to_collect_now: number
  pupils_to_collect: number
  billed: number
  classes: DashboardFeeClass[]
  recent: DashboardPayment[]
}

export interface DashboardPaymentMethods {
  cash: number
  bank: number
}

export interface DashboardReportClass {
  class_id: string
  name: string
  average: number | null
  complete: number
  in_progress: number
  no_records: number
}

export interface DashboardReports {
  complete: number
  in_progress: number
  no_records: number
  classes: DashboardReportClass[]
}

export interface DashboardPromotions {
  pending: number
  promoted: number
  needs_next_year: boolean
  to_year_name: string | null
}

export interface SchoolDashboard {
  school_name: string
  year_name: string | null
  term_name: string | null
  day: string
  students: DashboardStudents | null
  attendance: DashboardAttendance | null
  staff_attendance: AttendanceDaySummary | null
  fees: DashboardFees | null
  payment_methods: DashboardPaymentMethods | null
  reports: DashboardReports | null
  promotions: DashboardPromotions | null
  scheme_weight_total: number | null
}

export async function fetchDashboard(): Promise<SchoolDashboard> {
  const { data } = await api.get<SchoolDashboard>('/dashboard')
  return data
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.code === 'ECONNABORTED') return 'The request took too long. Try again.'
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.'
    const status = error.response.status
    if (status >= 500) return 'The server had a problem. Try again in a moment.'
    const body = error.response.data
    const detail = body && typeof body === 'object' && !(body instanceof Blob) ? body.errors?.[0]?.message : undefined
    if (detail) return friendlyValidationMessage(detail)
    const message = body && typeof body === 'object' && !(body instanceof Blob) ? body.message : undefined
    if (message) return friendlyValidationMessage(message)
    if (status === 401) return 'Sign in again to continue.'
    if (status === 403) return 'You do not have permission to do that.'
    if (status === 404) return 'That record could not be found.'
    if (status === 409) return 'That change conflicts with an existing record.'
    if (status === 413) return 'That file is too large.'
    if (status === 422) return 'Check the form and try again.'
    return 'Something went wrong. Try again.'
  }
  if (error instanceof Error && error.message.trim()) return error.message
  return 'Something went wrong. Try again.'
}

function friendlyValidationMessage(message: string) {
  const text = message.trim()
  if (/valid email/i.test(text)) return 'Enter a valid email address.'
  if (text === 'Request validation failed.') return 'Check the form and try again.'
  return text
}
