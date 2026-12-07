import AddCircleIcon from '@mui/icons-material/AddCircle'
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import TuneIcon from '@mui/icons-material/Tune'
import {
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
  Tooltip,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { api } from '../api/client'
import { useWarehouses } from '../api/hooks'
import { MOVEMENT_TYPES, type Paged, type StockLevel, type StockMovement } from '../api/types'
import { MovementChip, PageHeader, TableStatus } from '../components/common'
import { StockActionDialog, type StockAction, type StockActionPreset } from '../components/StockActionDialog'
import { formatDateTime, formatNumber, splitWords } from '../lib/format'

function usePaging(initialSize = 20) {
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(initialSize)
  return { page, setPage, pageSize, setPageSize }
}

// ---------- Stock levels ----------

export function StockPage() {
  const warehouses = useWarehouses()
  const [search, setSearch] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [hideZero, setHideZero] = useState(true)
  const { page, setPage, pageSize, setPageSize } = usePaging()
  const [action, setAction] = useState<StockAction | null>(null)
  const [preset, setPreset] = useState<StockActionPreset | undefined>()
  const term = useDeferredValue(search)

  const query = { search: term, warehouseId, lowStockOnly, hideZero, page: page + 1, pageSize }
  const { data, isLoading, error } = useQuery({
    queryKey: ['stock', 'levels', query],
    queryFn: () => api<Paged<StockLevel>>('/stock/levels', { query }),
    placeholderData: keepPreviousData,
  })

  const start = (a: StockAction, row?: StockLevel) => {
    setPreset(row ? { productId: row.productId, productLabel: `${row.sku} — ${row.productName}`, warehouseId: row.warehouseId } : undefined)
    setAction(a)
  }
  const resetPage = () => setPage(0)

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle="Quantity of each product in each warehouse"
        actions={
          <>
            <Button variant="contained" color="success" startIcon={<AddCircleIcon />} onClick={() => start('receive')}>Receive</Button>
            <Button variant="contained" color="error" startIcon={<RemoveCircleIcon />} onClick={() => start('issue')}>Issue</Button>
            <Button variant="outlined" startIcon={<SwapHorizIcon />} onClick={() => start('transfer')}>Transfer</Button>
            <Button variant="outlined" startIcon={<TuneIcon />} onClick={() => start('adjust')}>Adjust</Button>
          </>
        }
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField size="small" label="Search product or SKU" value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} sx={{ minWidth: 240 }} />
        <TextField size="small" select label="Warehouse" value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); resetPage() }} sx={{ minWidth: 180 }}>
          <MenuItem value="">All warehouses</MenuItem>
          {warehouses.data?.map((w) => <MenuItem key={w.id} value={w.id}>{w.code} — {w.name}</MenuItem>)}
        </TextField>
        <FormControlLabel control={<Switch checked={lowStockOnly} onChange={(e) => { setLowStockOnly(e.target.checked); resetPage() }} />} label="Low stock only" />
        <FormControlLabel control={<Switch checked={hideZero} onChange={(e) => { setHideZero(e.target.checked); resetPage() }} />} label="Hide zero" />
      </Stack>

      <Paper variant="outlined">
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Warehouse</TableCell>
                <TableCell align="right">On hand</TableCell>
                <TableCell align="right">Reorder at</TableCell>
                <TableCell>Last change</TableCell>
                <TableCell align="right">Quick actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableStatus colSpan={6} loading={isLoading} error={error} empty={data?.items.length === 0} />
              {data?.items.map((l) => {
                const low = l.reorderLevel > 0 && l.quantity <= l.reorderLevel
                return (
                  <TableRow key={l.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>{l.productName}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{l.sku}</Typography>
                    </TableCell>
                    <TableCell>{l.warehouseCode}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {low && <Chip size="small" color="warning" label="Low" sx={{ mr: 1 }} />}
                      {formatNumber(l.quantity)} {l.unit}
                    </TableCell>
                    <TableCell align="right">{l.reorderLevel > 0 ? formatNumber(l.reorderLevel) : '—'}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.updatedAt)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Receive"><IconButton size="small" color="success" onClick={() => start('receive', l)}><AddCircleIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Issue"><IconButton size="small" color="error" onClick={() => start('issue', l)}><RemoveCircleIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Transfer"><IconButton size="small" onClick={() => start('transfer', l)}><SwapHorizIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Adjust"><IconButton size="small" onClick={() => start('adjust', l)}><TuneIcon fontSize="small" /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                )
              })}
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

      {/* key: remount per action so the form uses that action's validation rules */}
      <StockActionDialog key={action ?? 'closed'} action={action} preset={preset} onClose={() => setAction(null)} />
    </>
  )
}

// ---------- Movement history ----------

export function MovementsPage() {
  const warehouses = useWarehouses()
  const [search, setSearch] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [type, setType] = useState('')
  const { page, setPage, pageSize, setPageSize } = usePaging(50)
  const term = useDeferredValue(search)

  const query = { search: term, warehouseId, type, page: page + 1, pageSize }
  const { data, isLoading, error } = useQuery({
    queryKey: ['movements', query],
    queryFn: () => api<Paged<StockMovement>>('/stock/movements', { query }),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader title="Movements" subtitle="Full history of every stock change (audit trail)" />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField size="small" label="Search product, SKU or reference" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 260 }} />
        <TextField size="small" select label="Warehouse" value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setPage(0) }} sx={{ minWidth: 180 }}>
          <MenuItem value="">All warehouses</MenuItem>
          {warehouses.data?.map((w) => <MenuItem key={w.id} value={w.id}>{w.code} — {w.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Type" value={type} onChange={(e) => { setType(e.target.value); setPage(0) }} sx={{ minWidth: 160 }}>
          <MenuItem value="">All types</MenuItem>
          {MOVEMENT_TYPES.map((t) => <MenuItem key={t} value={t}>{splitWords(t)}</MenuItem>)}
        </TextField>
      </Stack>

      <Paper variant="outlined">
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>When</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Product</TableCell>
                <TableCell>Warehouse</TableCell>
                <TableCell align="right">Change</TableCell>
                <TableCell align="right">Balance</TableCell>
                <TableCell>Reference</TableCell>
                <TableCell>Note</TableCell>
                <TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableStatus colSpan={9} loading={isLoading} error={error} empty={data?.items.length === 0} />
              {data?.items.map((m) => (
                <TableRow key={m.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.occurredAt)}</TableCell>
                  <TableCell><MovementChip type={m.type} /></TableCell>
                  <TableCell>
                    <Typography variant="body2">{m.productName}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{m.sku}</Typography>
                  </TableCell>
                  <TableCell>{m.warehouseCode}</TableCell>
                  <TableCell align="right" sx={{ color: m.quantity < 0 ? 'error.main' : 'success.main', fontWeight: 600 }}>
                    {m.quantity > 0 ? '+' : ''}{formatNumber(m.quantity)}
                  </TableCell>
                  <TableCell align="right">{formatNumber(m.balanceAfter)}</TableCell>
                  <TableCell>{m.reference ?? '—'}</TableCell>
                  <TableCell sx={{ maxWidth: 240 }}>{m.note ?? '—'}</TableCell>
                  <TableCell>{m.performedBy ?? '—'}</TableCell>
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
          rowsPerPageOptions={[20, 50, 100, 200]}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
        />
      </Paper>
    </>
  )
}
