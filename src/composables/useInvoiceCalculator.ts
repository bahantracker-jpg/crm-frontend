import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import type { FeeType, InvoiceLineInput, InvoiceLineComputed } from '@/types/invoice'
import { roundMoney } from '@/composables/useMoney'

export interface InvoiceCalcHeader {
  header_discount: number
  fee_type: FeeType
  fee_amount: number
}

export function calculateLine(line: InvoiceLineInput): InvoiceLineComputed {
  const qty = Number(line.quantity) || 0
  const unitPrice = Number(line.unit_price) || 0
  const months = Math.max(Number(line.months) || 1, 1)
  const rowDiscount = Number(line.row_discount) || 0
  const vatRate = Number(line.vat_rate) || 0

  const rowNet = roundMoney(qty * unitPrice * months - rowDiscount)
  const vatAmount = roundMoney((rowNet * vatRate) / 100)
  const lineTotal = roundMoney(rowNet + vatAmount)

  return {
    ...line,
    row_net: rowNet,
    vat_amount: vatAmount,
    line_total: lineTotal,
  }
}

export function calculateInvoiceTotals(
  lines: InvoiceLineComputed[],
  header: InvoiceCalcHeader,
) {
  const subtotal = roundMoney(lines.reduce((sum, l) => sum + l.line_total, 0))
  const afterDiscount = roundMoney(subtotal - (Number(header.header_discount) || 0))
  let feeTotal = 0
  if (header.fee_type === 'percentage') {
    feeTotal = roundMoney((afterDiscount * (Number(header.fee_amount) || 0)) / 100)
  } else if (header.fee_type === 'fixed') {
    feeTotal = roundMoney(Number(header.fee_amount) || 0)
  }
  const invoiceTotal = roundMoney(afterDiscount + feeTotal)
  return { subtotal, afterDiscount, feeTotal, invoiceTotal }
}

export function useInvoiceCalculator(
  lines: MaybeRefOrGetter<InvoiceLineInput[]>,
  header: MaybeRefOrGetter<InvoiceCalcHeader>,
) {
  const computedLines = computed(() => toValue(lines).map(calculateLine))
  const totals = computed(() => calculateInvoiceTotals(computedLines.value, toValue(header)))
  return { computedLines, totals, calculateLine }
}
