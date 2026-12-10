<template>
  <section class="card bt">
    <div class="bt-head">
      <h3 class="bt-title">Billing tree</h3>
      <div class="bt-totals">
        <span>{{ totals.periods }} period{{ totals.periods === 1 ? '' : 's' }}</span>
        <span>Billed <MoneyText :value="totals.billed" /></span>
        <span class="ok">Paid <MoneyText :value="totals.paid" /></span>
        <span :class="{ due: totals.outstanding > 0 }">Outstanding <MoneyText :value="totals.outstanding" /></span>
      </div>
    </div>

    <ol class="tree">
      <li class="node node--root">
        <span class="dot dot--root" />
        <div class="node-body">
          <strong>{{ title }}</strong>
          <span class="muted">{{ subtitle }}</span>
        </div>

        <ol class="branch">
          <li v-for="p in periods" :key="p.id" class="node" :class="`node--${p.status}`">
            <span class="dot" :class="dotClass(p)" />
            <div class="node-body">
              <div class="row">
                <span class="period">{{ fmtDate(p.period_start) }} – {{ fmtDate(p.period_end) }}</span>
                <RouterLink class="doc-link mono" :to="`/invoices/${p.id}`">{{ p.invoice_number }}</RouterLink>
                <StatusBadge :status="p.overdue ? 'overdue' : p.status" />
                <span class="spacer" />
                <span class="amt"><MoneyText :value="p.invoice_total" /></span>
              </div>
              <div class="meta">
                Issued {{ fmtDate(p.issue_date) }} · due {{ fmtDate(p.due_date) }}
                <template v-if="p.amount_due > 0 && p.status !== 'void'">
                  · <span class="due">owes <MoneyText :value="p.amount_due" /></span>
                </template>
              </div>

              <ol v-if="p.payments.length || p.auto_paid_from_balance" class="leaves">
                <li v-for="(pay, i) in p.payments" :key="i" class="leaf">
                  <span class="leaf-icon">↳</span>
                  Paid <MoneyText :value="pay.amount" />
                  <span v-if="pay.method" class="pill">{{ methodLabel(pay.method) }}</span>
                  <span v-if="pay.reference" class="mono muted">{{ pay.reference }}</span>
                  <span class="muted">· {{ fmtDate(pay.date) }}</span>
                  <RouterLink class="link small" :to="`/payments?search=${pay.payment_id}`">payment #{{ pay.payment_id }}</RouterLink>
                </li>
                <li v-if="p.auto_paid_from_balance" class="leaf muted">
                  <span class="leaf-icon">↳</span> Settled automatically from the client's credit balance
                </li>
              </ol>
              <p v-else-if="p.status !== 'void'" class="leaf muted"><span class="leaf-icon">↳</span> No payment yet</p>
            </div>
          </li>

          <li v-if="next" class="node node--next">
            <span class="dot dot--next" />
            <div class="node-body">
              <div class="row">
                <span class="period">{{ fmtDate(next.period_start) }} – {{ fmtDate(next.period_end) }}</span>
                <span class="pill pill--next">next · bills {{ fmtDate(next.issue_on) }}</span>
                <span class="spacer" />
                <span class="amt muted">≈ <MoneyText :value="next.amount" /></span>
              </div>
            </div>
          </li>

          <li v-if="!periods.length && !next" class="node"><span class="dot" /><div class="node-body muted">Nothing billed yet.</div></li>
        </ol>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { PAYMENT_METHODS } from '@/constants/options'
import type { BillingPeriod, NextPeriod, BillingTotals } from '@/types/subscription'

defineProps<{
  title: string
  subtitle: string
  periods: BillingPeriod[]
  next: NextPeriod | null
  totals: BillingTotals
}>()

function fmtDate(v?: string | null) {
  if (!v) return '—'
  const d = new Date(v.length === 10 ? `${v}T00:00:00` : v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function methodLabel(m: string) {
  return PAYMENT_METHODS.find((o) => o.value === m)?.label ?? m
}

function dotClass(p: BillingPeriod) {
  if (p.status === 'void') return 'dot--void'
  if (p.amount_due <= 0) return 'dot--paid'
  return p.overdue ? 'dot--overdue' : 'dot--open'
}
</script>

<style scoped>
.bt-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin-bottom: 0.75rem;
}
.bt-title {
  margin: 0;
  font-size: 1rem;
}
.bt-totals {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem;
  font-size: 0.85rem;
  color: var(--color-text-muted, #666);
}
.ok {
  color: #157f3b;
}
.due {
  color: #e1251b;
  font-weight: 600;
}
.tree,
.branch,
.leaves {
  list-style: none;
  margin: 0;
  padding: 0;
}
.node {
  position: relative;
  padding-left: 1.6rem;
}
.branch {
  margin-top: 0.6rem;
  border-left: 2px solid #e6e6e6;
  margin-left: 0.4rem;
}
.branch > .node {
  padding: 0.55rem 0 0.55rem 1.6rem;
}
.branch > .node::before {
  content: '';
  position: absolute;
  left: 0;
  top: 1.15rem;
  width: 1rem;
  border-top: 2px solid #e6e6e6;
}
.dot {
  position: absolute;
  left: 0.85rem;
  top: 0.95rem;
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 50%;
  background: #bbb;
}
.dot--root {
  left: 0;
  top: 0.35rem;
  background: #1a1a1a;
}
.dot--paid {
  background: #1f9d55;
}
.dot--open {
  background: #f0a500;
}
.dot--overdue {
  background: #e1251b;
}
.dot--void {
  background: #ccc;
}
.dot--next {
  background: #fff;
  border: 2px dashed #999;
}
.node--root > .node-body {
  display: flex;
  gap: 0.6rem;
  align-items: baseline;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}
.period {
  font-weight: 600;
}
.spacer {
  flex: 1;
}
.amt {
  font-variant-numeric: tabular-nums;
}
.meta {
  font-size: 0.8rem;
  color: var(--color-text-muted, #666);
  margin-top: 0.15rem;
}
.leaves {
  margin-top: 0.35rem;
}
.leaf {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  margin: 0.2rem 0 0;
}
.leaf-icon {
  color: #999;
}
.pill {
  font-size: 0.72rem;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: #f1f1f1;
}
.pill--next {
  background: #fff;
  border: 1px dashed #aaa;
}
.node--void .period {
  text-decoration: line-through;
  color: #999;
}
.node--next .period {
  color: #777;
}
.small {
  font-size: 0.78rem;
}
</style>
