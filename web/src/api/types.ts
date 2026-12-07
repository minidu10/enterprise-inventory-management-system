export type Role = 'Admin' | 'Manager' | 'Staff'
export const ROLES: Role[] = ['Admin', 'Manager', 'Staff']

export interface User {
  id: string
  email: string
  fullName: string
  roles: Role[]
  isActive: boolean
}

export interface AuthResponse {
  accessToken: string
  expiresAt: string
  user: User
}

export interface Paged<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface Category {
  id: string
  name: string
  description: string | null
  productCount: number
}

export interface Supplier {
  id: string
  name: string
  contactName: string | null
  email: string | null
  phone: string | null
  address: string | null
  isActive: boolean
}

export interface Warehouse {
  id: string
  code: string
  name: string
  location: string | null
  isActive: boolean
  totalQuantity: number
}

export interface Product {
  id: string
  sku: string
  name: string
  description: string | null
  barcode: string | null
  categoryId: string
  categoryName: string
  supplierId: string | null
  supplierName: string | null
  unit: string
  costPrice: number
  salePrice: number
  reorderLevel: number
  isActive: boolean
  totalQuantity: number
  isLowStock: boolean
}

export interface StockLevel {
  id: string
  productId: string
  sku: string
  productName: string
  unit: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  quantity: number
  reorderLevel: number
  updatedAt: string
}

export type MovementType = 'Receipt' | 'Issue' | 'Adjustment' | 'TransferIn' | 'TransferOut'
export const MOVEMENT_TYPES: MovementType[] = ['Receipt', 'Issue', 'Adjustment', 'TransferIn', 'TransferOut']

export interface StockMovement {
  id: string
  occurredAt: string
  type: MovementType
  productId: string
  sku: string
  productName: string
  warehouseId: string
  warehouseCode: string
  quantity: number
  balanceAfter: number
  reference: string | null
  note: string | null
  performedBy: string | null
}

export interface LowStockItem {
  productId: string
  sku: string
  name: string
  unit: string
  quantity: number
  reorderLevel: number
}

export interface CategoryValue {
  category: string
  units: number
  value: number
}

export interface WarehouseStock {
  warehouseId: string
  code: string
  name: string
  units: number
  value: number
}

export interface DailyActivity {
  date: string // yyyy-MM-dd (UTC)
  received: number
  issued: number
}

export interface Dashboard {
  activeProducts: number
  warehouses: number
  suppliers: number
  totalUnits: number
  inventoryValue: number
  lowStockCount: number
  lowStock: LowStockItem[]
  recentMovements: StockMovement[]
  valueByCategory: CategoryValue[]
  stockByWarehouse: WarehouseStock[]
  activity: DailyActivity[]
}
