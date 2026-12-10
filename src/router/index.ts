import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guest: true },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { permission: 'dashboard' },
        },
        {
          path: 'clients',
          name: 'clients',
          component: () => import('@/views/clients/ClientListView.vue'),
          meta: { permission: 'crm.clients' },
        },
        {
          path: 'clients/:id',
          name: 'client-detail',
          component: () => import('@/views/clients/ClientDetailView.vue'),
          meta: { permission: 'crm.clients' },
        },
        {
          path: 'devices',
          name: 'devices',
          component: () => import('@/views/devices/DeviceListView.vue'),
          meta: { permission: 'crm.devices' },
        },
        {
          path: 'devices/:id',
          name: 'device-detail',
          component: () => import('@/views/devices/DeviceDetailView.vue'),
          meta: { permission: 'crm.devices' },
        },
        {
          path: 'pipeline',
          name: 'pipeline',
          component: () => import('@/views/PipelineView.vue'),
          meta: { permission: 'crm.clients' },
        },
        {
          path: 'tasks',
          name: 'crm-tasks',
          component: () => import('@/views/crm/TasksView.vue'),
          meta: { permission: 'crm.tasks' },
        },
        {
          path: 'products',
          name: 'products',
          component: () => import('@/views/products/ProductListView.vue'),
          meta: { permission: 'sales.products' },
        },
        {
          path: 'invoices',
          name: 'invoices',
          component: () => import('@/views/invoices/InvoiceListView.vue'),
          meta: { permission: 'sales.invoices' },
        },
        {
          path: 'invoices/create',
          name: 'invoice-create',
          component: () => import('@/views/invoices/InvoiceFormView.vue'),
          meta: { permission: 'sales.invoices' },
        },
        {
          path: 'invoices/:id',
          name: 'invoice-detail',
          component: () => import('@/views/invoices/InvoiceDetailView.vue'),
          meta: { permission: 'sales.invoices' },
        },
        {
          path: 'invoices/:id/edit',
          name: 'invoice-edit',
          component: () => import('@/views/invoices/InvoiceFormView.vue'),
          meta: { permission: 'sales.invoices' },
        },
        {
          path: 'payments',
          name: 'payments',
          component: () => import('@/views/payments/PaymentListView.vue'),
          meta: { permission: 'sales.payments' },
        },
        {
          path: 'payments/create',
          name: 'payment-create',
          component: () => import('@/views/payments/PaymentCreateView.vue'),
          meta: { permission: 'sales.payments' },
        },
        {
          path: 'quotations',
          name: 'quotations',
          component: () => import('@/views/quotations/QuotationListView.vue'),
          meta: { permission: 'sales.quotations' },
        },
        {
          path: 'quotations/create',
          name: 'quotation-create',
          component: () => import('@/views/quotations/QuotationFormView.vue'),
          meta: { permission: 'sales.quotations' },
        },
        {
          path: 'quotations/:id',
          name: 'quotation-detail',
          component: () => import('@/views/quotations/QuotationDetailView.vue'),
          meta: { permission: 'sales.quotations' },
        },
        {
          path: 'quotations/:id/edit',
          name: 'quotation-edit',
          component: () => import('@/views/quotations/QuotationFormView.vue'),
          meta: { permission: 'sales.quotations' },
        },
        {
          path: 'inventory',
          name: 'inventory',
          component: () => import('@/views/inventory/InventoryView.vue'),
          meta: { permission: 'inventory.stock' },
        },
        {
          path: 'inventory/purchases/create',
          name: 'purchase-create',
          component: () => import('@/views/inventory/PurchaseFormView.vue'),
          meta: { permission: 'inventory.stock' },
        },
        {
          path: 'inventory/purchases/:id',
          name: 'purchase-detail',
          component: () => import('@/views/inventory/PurchaseDetailView.vue'),
          meta: { permission: 'inventory.stock' },
        },
        {
          path: 'inventory/sims/:id',
          name: 'sim-detail',
          component: () => import('@/views/inventory/SimCardDetailView.vue'),
          meta: { permission: 'inventory.stock' },
        },
        {
          path: 'subscriptions',
          name: 'subscriptions',
          component: () => import('@/views/subscriptions/SubscriptionListView.vue'),
          meta: { permission: 'sales.subscriptions' },
        },
        {
          path: 'subscriptions/:id',
          name: 'subscription-detail',
          component: () => import('@/views/subscriptions/SubscriptionDetailView.vue'),
          meta: { permission: 'sales.subscriptions' },
        },
        {
          path: 'accounts',
          name: 'accounts',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'accounts.ledger', module: 'accounts', title: 'Accounts', subtitle: 'Chart of accounts' },
        },
        {
          path: 'journals',
          name: 'journals',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'transactions.journals', module: 'journals', title: 'Journals', subtitle: 'Balanced entries from invoices and payments' },
        },
        {
          path: 'tracking',
          name: 'tracking',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'tracking.platforms', module: 'tracking', title: 'Tracking', subtitle: 'Live GPS fixes from the device parsers, plus the expiry queue' },
        },
        {
          path: 'gateways',
          name: 'gateways',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'gateway.payments', module: 'gateways', title: 'Payment gateways', subtitle: 'Captured gateway payments apply immediately' },
        },
        {
          path: 'campaigns',
          name: 'campaigns',
          component: () => import('@/views/campaigns/CampaignListView.vue'),
          meta: { permission: 'campaign.campaigns' },
        },
        {
          path: 'campaigns/new',
          name: 'campaign-create',
          component: () => import('@/views/campaigns/CampaignFormView.vue'),
          meta: { permission: 'campaign.campaigns' },
        },
        {
          path: 'campaigns/:id',
          name: 'campaign-detail',
          component: () => import('@/views/campaigns/CampaignDetailView.vue'),
          meta: { permission: 'campaign.campaigns' },
        },
        {
          path: 'campaigns/:id/edit',
          name: 'campaign-edit',
          component: () => import('@/views/campaigns/CampaignFormView.vue'),
          meta: { permission: 'campaign.campaigns' },
        },
        {
          path: 'rewards',
          name: 'rewards',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'rewards.points', module: 'rewards', title: 'Reward points', subtitle: '1 point per 100 collected' },
        },
        {
          path: 'reports',
          name: 'reports',
          component: () => import('@/views/reports/ReportsView.vue'),
          meta: { permission: 'reports.reports' },
        },
        {
          path: 'knowledge',
          name: 'knowledge',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'knowledge.articles', module: 'knowledge', title: 'Knowledge base', subtitle: 'Internal articles' },
        },
        {
          path: 'api-keys',
          name: 'api-keys',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'api.keys', module: 'api-keys', title: 'API keys', subtitle: 'The secret is shown once' },
        },
        {
          path: 'settings/company',
          name: 'company-settings',
          component: () => import('@/views/modules/ModuleView.vue'),
          meta: { permission: 'core.settings', module: 'company', title: 'Company', subtitle: 'Core settings' },
        },
        {
          path: 'tickets',
          name: 'tickets',
          component: () => import('@/views/tickets/TicketListView.vue'),
          meta: { permission: 'support.tickets' },
        },
        {
          path: 'tickets/:id',
          name: 'ticket-detail',
          component: () => import('@/views/tickets/TicketDetailView.vue'),
          meta: { permission: 'support.tickets' },
        },
        {
          path: 'employees',
          name: 'employees',
          component: () => import('@/views/employees/EmployeeListView.vue'),
          meta: { permission: 'hrm.employees' },
        },
        {
          path: 'hrm/departments',
          name: 'hrm-departments',
          component: () => import('@/views/hrm/HrmView.vue'),
          meta: { permission: 'hrm.departments', hrm: 'departments', title: 'Departments', subtitle: 'Teams and org structure' },
        },
        {
          path: 'hrm/attendance',
          name: 'hrm-attendance',
          component: () => import('@/views/hrm/HrmView.vue'),
          meta: { permission: 'hrm.attendance', hrm: 'attendance', title: 'Attendance', subtitle: 'Late is calculated from 09:00' },
        },
        {
          path: 'hrm/leaves',
          name: 'hrm-leaves',
          component: () => import('@/views/hrm/HrmView.vue'),
          meta: { permission: 'hrm.leaves', hrm: 'leaves', title: 'Leave', subtitle: 'Approve only if balance remains' },
        },
        {
          path: 'hrm/payroll',
          name: 'hrm-payroll',
          component: () => import('@/views/hrm/HrmView.vue'),
          meta: { permission: 'hrm.payroll', hrm: 'payroll', title: 'Payroll', subtitle: 'Net = earnings − deductions' },
        },
        {
          path: 'settings/users',
          name: 'settings-users',
          component: () => import('@/views/settings/UsersView.vue'),
          meta: { permission: 'settings.users' },
        },
        {
          path: 'settings/roles',
          name: 'settings-roles',
          component: () => import('@/views/settings/RolesView.vue'),
          meta: { permission: 'settings.roles' },
        },
        {
          path: 'profile',
          name: 'profile',
          component: () => import('@/views/settings/ProfileView.vue'),
        },
      ],
    },
  ],
})

function canAccessRoute(permissionBase: string | undefined, user: ReturnType<typeof useAuthStore>['user']): boolean {
  if (!permissionBase) return true
  if (!user) return false
  if (user.is_super_admin) return true
  return user.permissions?.includes(`${permissionBase}.access`) ?? false
}

// First landing page the user is actually allowed to see. Prefer dashboard,
// then the first permission-gated route they pass, then the always-open profile.
function firstPermittedRouteName(user: ReturnType<typeof useAuthStore>['user']): string {
  if (canAccessRoute('dashboard', user)) return 'dashboard'
  for (const r of router.getRoutes()) {
    if (!r.name || r.name === 'login' || r.name === 'profile') continue
    if (r.path.includes(':')) continue // skip detail routes needing params
    const perm = r.meta.permission as string | undefined
    if (canAccessRoute(perm, user)) return r.name as string
  }
  return 'profile' // permission-less, always reachable — guaranteed no loop
}

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const requiresAuth = to.matched.some((r) => r.meta.requiresAuth)
  const isGuest = to.matched.some((r) => r.meta.guest)

  if (requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (requiresAuth && auth.isAuthenticated && !auth.user) {
    await auth.fetchMe()
  }
  if (isGuest && auth.isAuthenticated) {
    return { name: firstPermittedRouteName(auth.user) }
  }

  const permissionRecord = [...to.matched].reverse().find((r) => r.meta.permission)
  const permission = permissionRecord?.meta.permission as string | undefined
  if (permission && !canAccessRoute(permission, auth.user)) {
    const fallback = firstPermittedRouteName(auth.user)
    // Never bounce a forbidden route back to itself — that is the loop.
    if (to.name === fallback) return true
    return { name: fallback }
  }
})

export default router
