import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import {
  Avatar,
  Box,
  Button,
  Chip,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { z } from 'zod'
import { api } from '../api/client'
import { useCategories, useInvalidate, useSupplierOptions } from '../api/hooks'
import type { Paged, Product } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { ConfirmDialog, PageHeader, StatusChip, TableStatus, FilterBar, SearchField } from '../components/common'
import { FormDialog, type FieldDef } from '../components/FormDialog'
import { StockBar } from '../components/ui'
import { formatMoney, initials } from '../lib/format'
import { notify } from '../lib/notify'

const money = z.number({ error: 'Required' }).min(0, 'Cannot be negative')

const schema = z.object({
  sku: z.string().trim().min(1, 'Required').max(50),
  name: z.string().trim().min(1, 'Required').max(200),
  categoryId: z.string().min(1, 'Choose a category'),
  supplierId: z.string(),
  unit: z.string().trim().min(1, 'Required').max(20),
  costPrice: money,
  salePrice: money,
  reorderLevel: money,
  barcode: z.string().max(50),
  description: z.string().max(1000),
  isActive: z.boolean(),
})
type ProductForm = z.infer<typeof schema>

export function ProductsPage() {
  const { canManage } = useAuth()
  const invalidate = useInvalidate()
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)

  const term = useDeferredValue(search)
  const categories = useCategories()
  const suppliers = useSupplierOptions()

  const query = { search: term, categoryId, lowStockOnly, page: page + 1, pageSize }
  const { data, isLoading, error } = useQuery({
    queryKey: ['products', query],
    queryFn: () => api<Paged<Product>>('/products', { query }),
    placeholderData: keepPreviousData,
  })

  const fields: FieldDef[] = [
    { name: 'sku', label: 'SKU' },
    { name: 'name', label: 'Name' },
    { name: 'categoryId', label: 'Category', type: 'select', options: (categories.data ?? []).map((c) => ({ value: c.id, label: c.name })) },
    {
      name: 'supplierId',
      label: 'Supplier (optional)',
      type: 'select',
      options: [{ value: '', label: '— None —' }, ...(suppliers.data ?? []).map((s) => ({ value: s.id, label: s.name }))],
    },
    { name: 'unit', label: 'Unit of measure', helperText: 'e.g. pcs, kg, box' },
    { name: 'costPrice', label: 'Cost price', type: 'number' },
    { name: 'salePrice', label: 'Sale price', type: 'number' },
    { name: 'reorderLevel', label: 'Reorder level', type: 'number', helperText: 'Alert when total stock is at or below this. 0 = no alert.' },
    { name: 'barcode', label: 'Barcode (optional)' },
    { name: 'description', label: 'Description', multiline: true },
    { name: 'isActive', label: 'Active', type: 'switch' },
  ]

  const save = async (values: ProductForm) => {
    const body = { ...values, sku: values.sku.toUpperCase() }
    if (editing === 'new') await api('/products', { method: 'POST', body })
    else if (editing) await api(`/products/${editing.id}`, { method: 'PUT', body })
    notify.success(editing === 'new' ? 'Product created' : 'Product updated')
    await invalidate('products', 'dashboard', 'stock')
  }

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Everything you stock, with live quantities"
        actions={canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New product</Button>}
      />

      <Paper variant="outlined">
        <FilterBar>
          <SearchField placeholder="Search name, SKU or barcode" value={search} onChange={(v) => { setSearch(v); setPage(0) }} />
          <TextField size="small" select label="Category" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(0) }} sx={{ minWidth: 180 }}>
            <MenuItem value="">All categories</MenuItem>
            {categories.data?.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <FormControlLabel control={<Switch checked={lowStockOnly} onChange={(e) => { setLowStockOnly(e.target.checked); setPage(0) }} />} label="Low stock only" />
        </FilterBar>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Supplier</TableCell>
                <TableCell sx={{ minWidth: 170 }}>On hand</TableCell>
                <TableCell align="right">Sale price</TableCell>
                <TableCell>Status</TableCell>
                {canManage && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableStatus colSpan={canManage ? 7 : 6} loading={isLoading} error={error} empty={data?.items.length === 0} />
              {data?.items.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell sx={{ minWidth: 240 }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                      <Avatar variant="rounded" sx={{ width: 36, height: 36, fontSize: 13, fontWeight: 700, bgcolor: 'action.hover', color: 'text.primary' }}>
                        {initials(p.name)}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{p.sku}</Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell><Chip size="small" variant="outlined" label={p.categoryName} /></TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{p.supplierName ?? '—'}</TableCell>
                  <TableCell>
                    <StockBar quantity={p.totalQuantity} reorderLevel={p.reorderLevel} unit={p.unit} />
                  </TableCell>
                  <TableCell align="right" className="tabular">{formatMoney(p.salePrice)}</TableCell>
                  <TableCell><StatusChip active={p.isActive} /></TableCell>
                  {canManage && (
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <IconButton size="small" aria-label="Edit" onClick={() => setEditing(p)}><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" aria-label="Delete" onClick={() => setDeleting(p)}><DeleteIcon fontSize="small" /></IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        <TablePagination
          component="div"
          count={data?.totalCount ?? 0}
          page={page}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[10, 20, 50, 100]}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
        />
      </Paper>

      <FormDialog<ProductForm>
        open={editing !== null}
        title={editing === 'new' ? 'New product' : 'Edit product'}
        fields={fields}
        schema={schema}
        defaultValues={editing && editing !== 'new' ? editing : { unit: 'pcs', costPrice: 0, salePrice: 0, reorderLevel: 0, isActive: true }}
        onClose={() => setEditing(null)}
        onSubmit={save}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete product?"
        message={`"${deleting?.name}" will be deleted. Products with stock history cannot be deleted — deactivate them instead.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await api(`/products/${deleting!.id}`, { method: 'DELETE' })
          notify.success('Product deleted')
          await invalidate('products', 'dashboard')
        }}
      />
    </>
  )
}
