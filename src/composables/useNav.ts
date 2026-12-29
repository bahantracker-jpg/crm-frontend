import { computed } from 'vue'
import { usePermissions } from '@/composables/usePermissions'

export interface NavLink {
  to: string
  label: string
  icon: string
  permission: string
}

export interface NavSection {
  id: string
  label: string
  links: NavLink[]
}

export function useNavSections() {
  const { canAccessModule } = usePermissions()

  const sections = computed<NavSection[]>(() => {
    const all: NavSection[] = [
      {
        id: 'overview',
        label: 'Overview',
        links: [
          { to: '/', label: 'Dashboard', icon: 'dashboard', permission: 'dashboard' },
        ],
      },
      {
        id: 'crm',
        label: 'CRM & fleet',
        links: [
          { to: '/clients', label: 'Clients', icon: 'clients', permission: 'crm.clients' },
          { to: '/pipeline', label: 'Pipeline', icon: 'pipeline', permission: 'crm.clients' },
          { to: '/tasks', label: 'Tasks', icon: 'tickets', permission: 'crm.tasks' },
          { to: '/devices', label: 'Devices', icon: 'devices', permission: 'crm.devices' },
        ],
      },
      {
        id: 'sales',
        label: 'Sales',
        links: [
          { to: '/products', label: 'Products', icon: 'products', permission: 'sales.products' },
          { to: '/invoices', label: 'Invoices', icon: 'invoices', permission: 'sales.invoices' },
          { to: '/payments', label: 'Payments', icon: 'payments', permission: 'sales.payments' },
          { to: '/quotations', label: 'Quotations', icon: 'quotations', permission: 'sales.quotations' },
          { to: '/subscriptions', label: 'Recurring billing', icon: 'subscriptions', permission: 'sales.subscriptions' },
        ],
      },
      {
        id: 'ops',
        label: 'Operations',
        links: [
          { to: '/tracking', label: 'Live tracking', icon: 'tracking', permission: 'tracking.platforms' },
          { to: '/inventory', label: 'Inventory', icon: 'inventory', permission: 'inventory.stock' },
          { to: '/accounts', label: 'Accounts', icon: 'accounts', permission: 'accounts.ledger' },
          { to: '/journals', label: 'Journals', icon: 'journals', permission: 'transactions.journals' },
          { to: '/gateways', label: 'Gateways', icon: 'gateways', permission: 'gateway.payments' },
          { to: '/tickets', label: 'Tickets', icon: 'tickets', permission: 'support.tickets' },
          { to: '/reports', label: 'Reports', icon: 'reports', permission: 'reports.reports' },
        ],
      },
      {
        id: 'growth',
        label: 'Growth',
        links: [
          { to: '/campaigns', label: 'Campaigns', icon: 'campaigns', permission: 'campaign.campaigns' },
          { to: '/rewards', label: 'Rewards', icon: 'rewards', permission: 'rewards.points' },
          { to: '/knowledge', label: 'Knowledge', icon: 'knowledge', permission: 'knowledge.articles' },
        ],
      },
      {
        id: 'hrm',
        label: 'People',
        links: [
          { to: '/employees', label: 'Employees', icon: 'employees', permission: 'hrm.employees' },
          { to: '/hrm/departments', label: 'Departments', icon: 'departments', permission: 'hrm.departments' },
          { to: '/hrm/attendance', label: 'Attendance', icon: 'attendance', permission: 'hrm.attendance' },
          { to: '/hrm/leaves', label: 'Leave', icon: 'leave', permission: 'hrm.leaves' },
          { to: '/hrm/payroll', label: 'Payroll', icon: 'payroll', permission: 'hrm.payroll' },
        ],
      },
      {
        id: 'settings',
        label: 'Admin',
        links: [
          { to: '/settings/users', label: 'Users', icon: 'users', permission: 'settings.users' },
          { to: '/settings/roles', label: 'Roles', icon: 'roles', permission: 'settings.roles' },
          { to: '/api-keys', label: 'API keys', icon: 'api', permission: 'api.keys' },
          { to: '/settings/company', label: 'Configuration', icon: 'company', permission: 'core.settings' },
        ],
      },
    ]

    return all
      .map((section) => ({
        ...section,
        links: section.links.filter((link) => canAccessModule(link.permission)),
      }))
      .filter((section) => section.links.length > 0)
  })

  return { sections }
}
