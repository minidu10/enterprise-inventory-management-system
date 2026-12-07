import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { api } from '../api/client'
import { useCategories, useInvalidate, useWarehouses } from '../api/hooks'
import type { Category, Paged, Supplier, Warehouse } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { ConfirmDialog, PageHeader, StatusChip, TableStatus } from '../components/common'
import { FormDialog, type FieldDef } from '../components/FormDialog'
import { formatNumber } from '../lib/format'
import { notify } from '../lib/notify'

// ---------- Shared building blocks ----------

interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  align?: 'right'
}

function DataTable<T extends { id: string }>({
  columns,
  rows,
  loading,
  error,
  onEdit,
  onDelete,
}: {
  columns: Column<T>[]
  rows: T[] | undefined
  loading: boolean
  error: unknown
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
}) {
  const hasActions = !!onEdit || !!onDelete
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((c) => <TableCell key={c.header} align={c.align}>{c.header}</TableCell>)}
            {hasActions && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          <TableStatus colSpan={columns.length + (hasActions ? 1 : 0)} loading={loading} error={error} empty={rows?.length === 0} />
          {rows?.map((row) => (
            <TableRow key={row.id} hover>
              {columns.map((c) => <TableCell key={c.header} align={c.align}>{c.cell(row)}</TableCell>)}
              {hasActions && (
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {onEdit && <IconButton size="small" aria-label="Edit" onClick={() => onEdit(row)}><EditIcon fontSize="small" /></IconButton>}
                  {onDelete && <IconButton size="small" aria-label="Delete" onClick={() => onDelete(row)}><DeleteIcon fontSize="small" /></IconButton>}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

function useCrudState<T>() {
  const [editing, setEditing] = useState<T | 'new' | null>(null)
  const [deleting, setDeleting] = useState<T | null>(null)
  return { editing, setEditing, deleting, setDeleting }
}

// ---------- Categories ----------

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Required').max(100),
  description: z.string().max(500),
})

export function CategoriesPage() {
  const { canManage } = useAuth()
  const invalidate = useInvalidate()
  const { data, isLoading, error } = useCategories()
  const { editing, setEditing, deleting, setDeleting } = useCrudState<Category>()

  const fields: FieldDef[] = [
    { name: 'name', label: 'Name' },
    { name: 'description', label: 'Description', multiline: true },
  ]

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Group products for reporting and filtering"
        actions={canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New category</Button>}
      />
      <Paper variant="outlined">
        <DataTable<Category>
          rows={data}
          loading={isLoading}
          error={error}
          columns={[
            { header: 'Name', cell: (c) => c.name },
            { header: 'Description', cell: (c) => c.description ?? '—' },
            { header: 'Products', cell: (c) => formatNumber(c.productCount), align: 'right' },
          ]}
          onEdit={canManage ? setEditing : undefined}
          onDelete={canManage ? setDeleting : undefined}
        />
      </Paper>

      <FormDialog
        open={editing !== null}
        title={editing === 'new' ? 'New category' : 'Edit category'}
        fields={fields}
        schema={categorySchema}
        defaultValues={editing && editing !== 'new' ? editing : {}}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          if (editing === 'new') await api('/categories', { method: 'POST', body: values })
          else if (editing) await api(`/categories/${editing.id}`, { method: 'PUT', body: values })
          notify.success('Category saved')
          await invalidate('categories', 'products')
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete category?"
        message={`"${deleting?.name}" will be deleted. Categories that still have products cannot be deleted.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await api(`/categories/${deleting!.id}`, { method: 'DELETE' })
          notify.success('Category deleted')
          await invalidate('categories')
        }}
      />
    </>
  )
}

// ---------- Warehouses ----------

const warehouseSchema = z.object({
  code: z.string().trim().min(1, 'Required').max(20).regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  name: z.string().trim().min(1, 'Required').max(100),
  location: z.string().max(300),
  isActive: z.boolean(),
})

export function WarehousesPage() {
  const { canManage } = useAuth()
  const invalidate = useInvalidate()
  const { data, isLoading, error } = useWarehouses()
  const { editing, setEditing, deleting, setDeleting } = useCrudState<Warehouse>()

  const fields: FieldDef[] = [
    { name: 'code', label: 'Code', helperText: 'Short unique code, e.g. MAIN' },
    { name: 'name', label: 'Name' },
    { name: 'location', label: 'Location' },
    { name: 'isActive', label: 'Active', type: 'switch' },
  ]

  return (
    <>
      <PageHeader
        title="Warehouses"
        subtitle="Places where stock is kept"
        actions={canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New warehouse</Button>}
      />
      <Paper variant="outlined">
        <DataTable<Warehouse>
          rows={data}
          loading={isLoading}
          error={error}
          columns={[
            { header: 'Code', cell: (w) => <Box component="span" sx={{ fontFamily: 'monospace' }}>{w.code}</Box> },
            { header: 'Name', cell: (w) => w.name },
            { header: 'Location', cell: (w) => w.location ?? '—' },
            { header: 'Units in stock', cell: (w) => formatNumber(w.totalQuantity), align: 'right' },
            { header: 'Status', cell: (w) => <StatusChip active={w.isActive} /> },
          ]}
          onEdit={canManage ? setEditing : undefined}
          onDelete={canManage ? setDeleting : undefined}
        />
      </Paper>

      <FormDialog
        open={editing !== null}
        title={editing === 'new' ? 'New warehouse' : 'Edit warehouse'}
        fields={fields}
        schema={warehouseSchema}
        defaultValues={editing && editing !== 'new' ? editing : { isActive: true }}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          if (editing === 'new') await api('/warehouses', { method: 'POST', body: values })
          else if (editing) await api(`/warehouses/${editing.id}`, { method: 'PUT', body: values })
          notify.success('Warehouse saved')
          await invalidate('warehouses', 'dashboard')
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete warehouse?"
        message={`"${deleting?.name}" will be deleted. Warehouses with stock history cannot be deleted — deactivate them instead.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await api(`/warehouses/${deleting!.id}`, { method: 'DELETE' })
          notify.success('Warehouse deleted')
          await invalidate('warehouses', 'dashboard')
        }}
      />
    </>
  )
}

// ---------- Suppliers ----------

const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Required').max(200),
  contactName: z.string().max(100),
  email: z.union([z.literal(''), z.email('Enter a valid email')]),
  phone: z.string().max(50),
  address: z.string().max(500),
  isActive: z.boolean(),
})

export function SuppliersPage() {
  const { canManage } = useAuth()
  const invalidate = useInvalidate()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const term = useDeferredValue(search)
  const { editing, setEditing, deleting, setDeleting } = useCrudState<Supplier>()

  const query = { search: term, page: page + 1, pageSize }
  const { data, isLoading, error } = useQuery({
    queryKey: ['suppliers', query],
    queryFn: () => api<Paged<Supplier>>('/suppliers', { query }),
    placeholderData: keepPreviousData,
  })

  const fields: FieldDef[] = [
    { name: 'name', label: 'Company name' },
    { name: 'contactName', label: 'Contact person' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone' },
    { name: 'address', label: 'Address', multiline: true },
    { name: 'isActive', label: 'Active', type: 'switch' },
  ]

  return (
    <>
      <PageHeader
        title="Suppliers"
        subtitle="Companies you buy stock from"
        actions={canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New supplier</Button>}
      />
      <Stack direction="row" sx={{ mb: 2 }}>
        <TextField size="small" label="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 260 }} />
      </Stack>
      <Paper variant="outlined">
        <DataTable<Supplier>
          rows={data?.items}
          loading={isLoading}
          error={error}
          columns={[
            { header: 'Name', cell: (s) => s.name },
            { header: 'Contact', cell: (s) => s.contactName ?? '—' },
            { header: 'Email', cell: (s) => s.email ?? '—' },
            { header: 'Phone', cell: (s) => s.phone ?? '—' },
            { header: 'Status', cell: (s) => <StatusChip active={s.isActive} /> },
          ]}
          onEdit={canManage ? setEditing : undefined}
          onDelete={canManage ? setDeleting : undefined}
        />
        <TablePagination
          component="div"
          count={data?.totalCount ?? 0}
          page={page}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[10, 20, 50]}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
        />
      </Paper>

      <FormDialog
        open={editing !== null}
        title={editing === 'new' ? 'New supplier' : 'Edit supplier'}
        fields={fields}
        schema={supplierSchema}
        defaultValues={editing && editing !== 'new' ? editing : { isActive: true }}
        onClose={() => setEditing(null)}
        onSubmit={async (values) => {
          if (editing === 'new') await api('/suppliers', { method: 'POST', body: values })
          else if (editing) await api(`/suppliers/${editing.id}`, { method: 'PUT', body: values })
          notify.success('Supplier saved')
          await invalidate('suppliers', 'dashboard')
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete supplier?"
        message={`"${deleting?.name}" will be deleted. Suppliers linked to products cannot be deleted — deactivate them instead.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await api(`/suppliers/${deleting!.id}`, { method: 'DELETE' })
          notify.success('Supplier deleted')
          await invalidate('suppliers', 'dashboard')
        }}
      />
    </>
  )
}
