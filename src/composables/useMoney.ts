const formatter = new Intl.NumberFormat('en-BD', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatMoney(value: number | string | null | undefined): string {
  const n = typeof value === 'string' ? parseFloat(value) : (value ?? 0)
  if (Number.isNaN(n)) return '৳0.00'
  return `৳${formatter.format(n)}`
}

export function useMoney() {
  return { formatMoney, roundMoney }
}
