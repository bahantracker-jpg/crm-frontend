<template>
  <svg
    class="app-icon"
    :class="[`app-icon--${name}`]"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <g v-if="name === 'dashboard'">
      <rect x="3" y="3" width="8" height="10" rx="1.5" />
      <rect x="3" y="15" width="8" height="6" rx="1.5" />
      <rect x="13" y="11" width="8" height="10" rx="1.5" />
      <rect x="13" y="3" width="8" height="6" rx="1.5" />
    </g>
    <g v-else-if="name === 'clients'">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 7h5M18.5 4.5v5" />
    </g>
    <path v-else-if="name === 'pipeline'" d="M4 6h16M4 12h10M4 18h6" />
    <g v-else-if="name === 'devices'">
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 18h2" />
    </g>
    <path v-else-if="name === 'products'" d="M21 8l-9-5-9 5v8l9 5 9-5V8zM12 3v18" />
    <path v-else-if="name === 'invoices'" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM14 2v6h6M9 13h6M9 17h4" />
    <path v-else-if="name === 'payments'" d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
    <path v-else-if="name === 'subscriptions'" d="M21 12a9 9 0 01-15.5 6.2M3 12a9 9 0 0115.5-6.2M18.5 2v4h-4M5.5 22v-4h4" />
    <path v-else-if="name === 'quotations'" d="M8 3h8l4 4v14H8V3zm0 0v4h8" />
    <path v-else-if="name === 'inventory'" d="M3 7l9-4 9 4-9 4-9-4zm0 6l9 4 9-4M3 13v6l9 4 9-4v-6" />
    <path v-else-if="name === 'accounts'" d="M4 19h16M6 16V8M10 16V5M14 16v-4M18 16v-7" />
    <path v-else-if="name === 'journals'" d="M12 6.5V20M6 4h12a2 2 0 012 2v14H6V4z" />
    <g v-else-if="name === 'tracking'">
      <circle cx="12" cy="10" r="3" />
      <path d="M12 21s7-4.5 7-11a7 7 0 10-14 0c0 6.5 7 11 7 11z" />
    </g>
    <path v-else-if="name === 'gateways'" d="M12 2v4M8 6h8a4 4 0 010 8H8a4 4 0 110-8zM12 18v4" />
    <path v-else-if="name === 'campaigns'" d="M4 4h16v12H4V4zm4 16l4-4 4 4" />
    <path v-else-if="name === 'rewards'" d="M12 2l2.4 7.2H22l-6 4.6 2.4 7.2L12 16.4 5.6 21l2.4-7.2-6-4.6h5.6L12 2z" />
    <path v-else-if="name === 'reports'" d="M4 19V5M4 19h16M8 15v-3M12 15V7M16 15v-5" />
    <path v-else-if="name === 'knowledge'" d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 7H20v12H6.5A2.5 2.5 0 014 16.5v-12z" />
    <path v-else-if="name === 'tickets'" d="M21 11.5a8.4 8.4 0 01-1.9 5.4 8.5 8.5 0 01-6.6 3.1 8.4 8.4 0 01-6.6-3.1A8.4 8.4 0 012 11.5" />
    <g v-else-if="name === 'employees'">
      <circle cx="12" cy="8" r="3" />
      <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    </g>
    <path v-else-if="name === 'departments'" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
    <path v-else-if="name === 'attendance'" d="M12 6v6l4 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    <path v-else-if="name === 'leave'" d="M21 16V8a2 2 0 00-2-2h-5l-2-2H6a2 2 0 00-2 2v14h16z" />
    <path v-else-if="name === 'payroll'" d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
    <g v-else-if="name === 'users'">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M14 20c.5-2 2-3.5 4.5-3.5" />
    </g>
    <path v-else-if="name === 'roles'" d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.2a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 01-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.2a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 012.8-2.8l.1.1a1.7 1.7 0 001.8.3h.1a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.2a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 012.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v.1a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.2a1.7 1.7 0 00-1.5 1z" />
    <path v-else-if="name === 'api'" d="M15 7h2a5 5 0 010 10h-2M9 17H7a5 5 0 010-10h2M8 12h8" />
    <path v-else-if="name === 'company'" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
    <path v-else-if="name === 'chevron-left'" d="M15 18l-6-6 6-6" />
    <path v-else-if="name === 'chevron-right'" d="M9 18l6-6-6-6" />
    <path v-else-if="name === 'menu'" d="M4 7h16M4 12h16M4 17h16" />
    <path v-else-if="name === 'logout'" d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    <circle v-else cx="12" cy="12" r="9" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ name: string }>()
</script>
