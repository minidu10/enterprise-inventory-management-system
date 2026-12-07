import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined'
import BarChartIcon from '@mui/icons-material/BarChart'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined'
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutlined'
import SellOutlinedIcon from '@mui/icons-material/SellOutlined'
import TableRowsOutlinedIcon from '@mui/icons-material/TableRowsOutlined'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import {
  Alert,
  Box,
  Button,
  Card,
  CardHeader,
  Chip,
  LinearProgress,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useColorScheme,
} from '@mui/material'
import { BarChart } from '@mui/x-charts/BarChart'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { api } from '../api/client'
import type { Dashboard } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { StockActionDialog, type StockAction } from '../components/StockActionDialog'
import { EmptyState, IconTile, MovementIcon, SeriesDot, StatCard } from '../components/ui'
import { formatCompact, formatLongDate, formatMoney, formatNumber, formatRelative, formatShortDay, greeting, movementVerb } from '../lib/format'
import { errorMessage } from '../lib/notify'
import { chartColors } from '../theme'

function useChartColors() {
  const { mode, systemMode } = useColorScheme()
  return (mode === 'system' ? systemMode : mode) === 'dark' ? chartColors.dark : chartColors.light
}

/** Recessive gridlines and axis lines, in the theme's divider color. */
const chartSx = {
  '& .MuiChartsGrid-line': { stroke: 'var(--mui-palette-divider)' },
  '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': { stroke: 'var(--mui-palette-divider)' },
  '& .MuiChartsAxis-tickLabel': { fill: 'var(--mui-palette-text-secondary)' },
}

function ActivityCard({ data }: { data: Dashboard | undefined }) {
  const colors = useChartColors()
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const rows = (data?.activity ?? []).map((d) => ({ ...d, label: formatShortDay(d.date) }))
  const totalIn = rows.reduce((s, r) => s + r.received, 0)
  const totalOut = rows.reduce((s, r) => s + r.issued, 0)

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Stock activity"
        subheader="Units received and issued, last 14 days"
        action={
          <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} aria-label="Chart or table view">
            <ToggleButton value="chart" aria-label="Chart view"><BarChartIcon fontSize="small" /></ToggleButton>
            <ToggleButton value="table" aria-label="Table view"><TableRowsOutlinedIcon fontSize="small" /></ToggleButton>
          </ToggleButtonGroup>
        }
      />
      <Stack direction="row" spacing={3} sx={{ px: 2.5, pt: 1, flexWrap: 'wrap' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <SeriesDot color={colors.received} />
          <Typography variant="body2" color="text.secondary">Received</Typography>
          <Typography variant="body2" className="tabular" sx={{ fontWeight: 700 }}>{data ? formatNumber(totalIn) : '—'}</Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <SeriesDot color={colors.issued} />
          <Typography variant="body2" color="text.secondary">Issued</Typography>
          <Typography variant="body2" className="tabular" sx={{ fontWeight: 700 }}>{data ? formatNumber(totalOut) : '—'}</Typography>
        </Stack>
      </Stack>

      {!data ? (
        <Skeleton variant="rounded" height={260} sx={{ m: 2.5 }} />
      ) : view === 'chart' ? (
        <Box sx={{ px: 1, pb: 1 }}>
          <BarChart
            height={290}
            dataset={rows}
            xAxis={[{ scaleType: 'band', dataKey: 'label', categoryGapRatio: 0.35, barGapRatio: 0.12, tickLabelInterval: (_, i) => i % 2 === 0 }]}
            yAxis={[{ width: 44, valueFormatter: (v: number | null) => formatCompact(v ?? 0) }]}
            series={[
              { dataKey: 'received', label: 'Received', color: colors.received, valueFormatter: (v) => `${formatNumber(v ?? 0)} units` },
              { dataKey: 'issued', label: 'Issued', color: colors.issued, valueFormatter: (v) => `${formatNumber(v ?? 0)} units` },
            ]}
            borderRadius={4}
            grid={{ horizontal: true }}
            hideLegend
            margin={{ top: 16, right: 16, bottom: 8, left: 4 }}
            sx={chartSx}
          />
        </Box>
      ) : (
        <Box sx={{ maxHeight: 300, overflow: 'auto', mt: 1.5 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Day</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Issued</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {[...rows].reverse().map((r) => (
                <TableRow key={r.date}>
                  <TableCell>{r.label}</TableCell>
                  <TableCell align="right" className="tabular">{formatNumber(r.received)}</TableCell>
                  <TableCell align="right" className="tabular">{formatNumber(r.issued)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
    </Card>
  )
}

function CategoryValueCard({ data }: { data: Dashboard | undefined }) {
  const colors = useChartColors()
  const rows = data?.valueByCategory ?? []
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Value by category" subheader="Stock on hand at cost price" />
      {!data ? (
        <Skeleton variant="rounded" height={260} sx={{ m: 2.5 }} />
      ) : rows.length === 0 ? (
        <EmptyState title="No stock yet" />
      ) : (
        <Box sx={{ px: 1, pb: 1 }}>
          <BarChart
            height={Math.max(220, rows.length * 52 + 40)}
            layout="horizontal"
            dataset={rows.map((r) => ({ ...r }))}
            yAxis={[{ scaleType: 'band', dataKey: 'category', width: 112, categoryGapRatio: 0.45 }]}
            xAxis={[{ valueFormatter: (v: number | null) => formatCompact(v ?? 0) }]}
            series={[
              {
                dataKey: 'value',
                label: 'Value',
                color: colors.magnitude,
                valueFormatter: (v) => formatMoney(v ?? 0),
                barLabel: (item) => formatCompact(item.value ?? 0),
                barLabelPlacement: 'outside',
              },
            ]}
            borderRadius={4}
            grid={{ vertical: true }}
            hideLegend
            margin={{ top: 4, right: 44, bottom: 4, left: 4 }}
            sx={{ ...chartSx, '& .MuiBarLabel-root': { fill: 'var(--mui-palette-text-primary)', fontWeight: 600, fontSize: 12 } }}
          />
        </Box>
      )}
    </Card>
  )
}

function LowStockCard({ data }: { data: Dashboard | undefined }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Low stock"
        subheader="At or below reorder level"
        action={data && data.lowStockCount > 0 && <Chip size="small" color="warning" label={`${data.lowStockCount} item${data.lowStockCount === 1 ? '' : 's'}`} />}
      />
      <Stack spacing={2.25} sx={{ px: 2.5, pb: 2.5, pt: 1 }}>
        {!data && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={44} />)}
        {data?.lowStock.length === 0 && <EmptyState icon={<TaskAltIcon />} title="All good" description="Every product is above its reorder level." />}
        {data?.lowStock.map((item) => (
          <Box key={item.productId}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{item.name}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{item.sku}</Typography>
              </Box>
              <Typography variant="body2" className="tabular" sx={{ whiteSpace: 'nowrap', ml: 2 }}>
                <Box component="span" sx={{ fontWeight: 700, color: 'warning.main' }}>{formatNumber(item.quantity)}</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}> / {formatNumber(item.reorderLevel)} {item.unit}</Box>
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              color="warning"
              value={Math.min(100, (item.quantity / item.reorderLevel) * 100)}
              aria-label={`${item.name}: ${item.quantity} of ${item.reorderLevel}`}
            />
          </Box>
        ))}
        {data && data.lowStock.length > 0 && (
          <Button component={RouterLink} to="/products" size="small" sx={{ alignSelf: 'flex-start' }}>
            View all products
          </Button>
        )}
      </Stack>
    </Card>
  )
}

function WarehousesCard({ data }: { data: Dashboard | undefined }) {
  const total = data?.stockByWarehouse.reduce((s, w) => s + w.value, 0) ?? 0
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Warehouses" subheader="Share of inventory value" />
      <Stack spacing={2.25} sx={{ px: 2.5, pb: 2.5, pt: 1 }}>
        {!data && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={44} />)}
        {data?.stockByWarehouse.map((w) => {
          const share = total > 0 ? (w.value / total) * 100 : 0
          return (
            <Box key={w.warehouseId}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
                <IconTile size={34}>
                  <Typography sx={{ fontSize: 11, fontWeight: 800 }}>{w.code.slice(0, 3)}</Typography>
                </IconTile>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{w.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{formatNumber(w.units)} units</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="body2" className="tabular" sx={{ fontWeight: 700 }}>{formatMoney(w.value)}</Typography>
                  <Typography variant="caption" color="text.secondary" className="tabular">{share.toFixed(0)}%</Typography>
                </Box>
              </Stack>
              <LinearProgress variant="determinate" value={share} aria-label={`${w.name}: ${share.toFixed(0)}% of value`} />
            </Box>
          )
        })}
      </Stack>
    </Card>
  )
}

function RecentActivityCard({ data }: { data: Dashboard | undefined }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Recent activity"
        subheader="Latest stock movements"
        action={<Button component={RouterLink} to="/movements" size="small">View all</Button>}
      />
      <Stack spacing={1.75} sx={{ px: 2.5, pb: 2.5, pt: 1 }}>
        {!data && [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={40} />)}
        {data?.recentMovements.length === 0 && <EmptyState title="No movements yet" />}
        {data?.recentMovements.map((m) => (
          <Stack key={m.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <MovementIcon type={m.type} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{m.productName}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {movementVerb(m.type)} · {m.warehouseCode} · {formatRelative(m.occurredAt)}
              </Typography>
            </Box>
            <Typography variant="body2" className="tabular" sx={{ fontWeight: 700, color: m.quantity < 0 ? 'error.main' : 'success.main', whiteSpace: 'nowrap' }}>
              {m.quantity > 0 ? '+' : ''}{formatNumber(m.quantity)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const [action, setAction] = useState<StockAction | null>(null)
  const [today] = useState(() => new Date())
  const { data, error } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })
  const firstName = user?.fullName.split(' ')[0] ?? ''
  const categories = data?.valueByCategory.length ?? 0

  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'flex-end' } }}>
        <Box>
          <Typography variant="overline" color="text.secondary">{formatLongDate(today)}</Typography>
          <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 26, sm: 30 } }}>
            {greeting(today)}, {firstName}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Here is what is happening across your warehouses today.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RemoveCircleOutlineIcon />} onClick={() => setAction('issue')}>Issue</Button>
          <Button variant="contained" startIcon={<AddCircleOutlineIcon />} onClick={() => setAction('receive')}>Receive stock</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(error)}</Alert>}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, mb: 2 }}>
        <StatCard
          label="Inventory value"
          value={data && formatMoney(data.inventoryValue)}
          icon={<PaymentsOutlinedIcon />}
          caption={data && `At cost, across ${data.warehouses} warehouse${data.warehouses === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Units on hand"
          value={data && formatNumber(data.totalUnits)}
          icon={<Inventory2OutlinedIcon />}
          tone="info"
          caption={data && `${formatNumber(data.activity.reduce((s, d) => s + d.issued, 0))} issued in the last 14 days`}
        />
        <StatCard
          label="Active products"
          value={data && formatNumber(data.activeProducts)}
          icon={<SellOutlinedIcon />}
          tone="success"
          caption={data && `In ${categories} categor${categories === 1 ? 'y' : 'ies'} from ${data.suppliers} supplier${data.suppliers === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Low stock alerts"
          value={data && formatNumber(data.lowStockCount)}
          icon={<WarningAmberRoundedIcon />}
          tone={data?.lowStockCount ? 'warning' : 'success'}
          caption={data && (data.lowStockCount ? 'Products that need reordering' : 'Nothing needs reordering')}
        />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '5fr 3fr' }, mb: 2 }}>
        <ActivityCard data={data} />
        <CategoryValueCard data={data} />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
        <LowStockCard data={data} />
        <WarehousesCard data={data} />
        <RecentActivityCard data={data} />
      </Box>

      <StockActionDialog key={action ?? 'closed'} action={action} onClose={() => setAction(null)} />
    </>
  )
}
