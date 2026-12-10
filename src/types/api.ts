export interface ApiEnvelope<T = unknown> {
  success: boolean
  message: string
  data: T
}

export interface Paginated<T> {
  data: T[]
  meta?: {
    current_page?: number
    last_page?: number
    per_page?: number
    total?: number
  }
  links?: Record<string, string | null>
}
