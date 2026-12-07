import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Category, Paged, Supplier, Warehouse } from './types'

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api<Category[]>('/categories') })

export const useWarehouses = () => useQuery({ queryKey: ['warehouses'], queryFn: () => api<Warehouse[]>('/warehouses') })

export const useSupplierOptions = () =>
  useQuery({
    queryKey: ['suppliers', 'options'],
    queryFn: () => api<Paged<Supplier>>('/suppliers', { query: { pageSize: 200, isActive: true } }),
    select: (page) => page.items,
  })

/** Refreshes cached lists after a change, e.g. invalidate('products', 'dashboard'). */
export function useInvalidate() {
  const queryClient = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
}
