export interface Employee {
  id: number
  user_id?: number | null
  name: string
  full_name?: string
  first_name: string
  last_name: string
  email?: string | null
  phone?: string | null
  department?: string | null
  department_id?: number | null
  designation_id?: number | null
  position?: string | null
  join_date?: string | null
  employment_status?: string | null
  pay_type?: string | null
  pay_rate?: number | null
  is_active: boolean
}
