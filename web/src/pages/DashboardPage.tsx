import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { Alert, Box, Card, CardContent, CardHeader, Skeleton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { Dashboard } from '../api/types'
import { MovementChip, PageHeader } from '../components/common'
import { formatDateTime, formatMoney, formatNumber } from '../lib/format'
import { errorMessage } from '../lib/notify'

function Stat({ label, value, highlight }: { label: string; value: string | undefined; highlight?: boolean }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, color: highlight ? 'warning.main' : undefined, fontVariantNumeric: 'tabular-nums' }}>
          {value ?? <Skeleton width={80} />}
        </Typography>
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const { data, error } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Stock overview across all warehouses" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(error)}</Alert>}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' }, mb: 3 }}>
        <Stat label="Active products" value={data && formatNumber(data.activeProducts)} />
        <Stat label="Warehouses" value={data && formatNumber(data.warehouses)} />
        <Stat label="Suppliers" value={data && formatNumber(data.suppliers)} />
        <Stat label="Units in stock" value={data && formatNumber(data.totalUnits)} />
        <Stat label="Inventory value (cost)" value={data && formatMoney(data.inventoryValue)} />
        <Stat label="Low stock items" value={data && formatNumber(data.lowStockCount)} highlight={!!data?.lowStockCount} />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '2fr 3fr' } }}>
        <Card variant="outlined">
          <CardHeader title="Low stock" avatar={<WarningAmberIcon color="warning" />} slotProps={{ title: { variant: 'h6' } }} />
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell align="right">On hand</TableCell>
                  <TableCell align="right">Reorder at</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.lowStock.map((item) => (
                  <TableRow key={item.productId}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>{item.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{item.sku}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ color: 'warning.main', fontWeight: 600 }}>
                      {formatNumber(item.quantity)} {item.unit}
                    </TableCell>
                    <TableCell align="right">{formatNumber(item.reorderLevel)}</TableCell>
                  </TableRow>
                ))}
                {data && data.lowStock.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Typography color="text.secondary" sx={{ py: 2 }}>All products are above their reorder level.</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
        </Card>

        <Card variant="outlined">
          <CardHeader title="Recent movements" slotProps={{ title: { variant: 'h6' } }} />
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Product</TableCell>
                  <TableCell>Warehouse</TableCell>
                  <TableCell align="right">Qty</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.recentMovements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.occurredAt)}</TableCell>
                    <TableCell><MovementChip type={m.type} /></TableCell>
                    <TableCell>{m.productName}</TableCell>
                    <TableCell>{m.warehouseCode}</TableCell>
                    <TableCell align="right" sx={{ color: m.quantity < 0 ? 'error.main' : 'success.main', fontWeight: 600 }}>
                      {m.quantity > 0 ? '+' : ''}{formatNumber(m.quantity)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Card>
      </Box>
    </>
  )
}
