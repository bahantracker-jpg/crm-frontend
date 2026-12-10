import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Product } from '@/types/product'
import type { Paginated } from '@/types/api'

export const useProductsStore = defineStore('products', () => {
  const list = ref<Product[]>([])
  const loading = ref(false)

  async function fetchList() {
    loading.value = true
    try {
      const data = await unwrapData<Product[] | Paginated<Product>>(api.get('/products'))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function create(payload: Partial<Product>) {
    return unwrapData<Product>(api.post('/products', payload))
  }

  async function update(id: number, payload: Partial<Product>) {
    return unwrapData<Product>(api.put(`/products/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/products/${id}`))
  }

  return { list, loading, fetchList, create, update, destroy }
})
