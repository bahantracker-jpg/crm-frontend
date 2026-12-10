export type DeviceStatus = 'in_stock' | 'assigned' | 'active' | 'suspended' | 'inactive'

export interface Device {
  id: number
  imei: string
  serial?: string | null
  model?: string | null
  status: DeviceStatus
  client_id?: number | null
  vehicle_id?: number | null
  expires_at?: string | null
  activated_at?: string | null
  suspended_at?: string | null
  suspend_reason?: string | null
  notes?: string | null
  last_latitude?: string | number | null
  last_longitude?: string | number | null
  last_speed?: string | number | null
  last_engine?: boolean | null
  last_seen_at?: string | null
  client?: { id: number; name: string }
  service_months?: number
}

export interface DeviceCreateInput {
  imei: string
  model?: string
  serial?: string
  client_id?: number | null
  notes?: string
}

export interface InvoiceDeviceInput {
  device_id: number
  service_months: number
}
