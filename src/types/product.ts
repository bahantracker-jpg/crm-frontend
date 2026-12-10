export interface Product {
  id: number
  name: string
  sku?: string | null
  unit_price: number
  vat_rate: number
  description?: string | null
  is_active: boolean
}
