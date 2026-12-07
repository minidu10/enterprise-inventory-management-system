import CallMadeIcon from '@mui/icons-material/CallMade'
import CallReceivedIcon from '@mui/icons-material/CallReceived'
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import TuneIcon from '@mui/icons-material/Tune'
import { Avatar, Box, Card, Chip, LinearProgress, Skeleton, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import type { MovementType } from '../api/types'

type Tone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary'

/** Rounded square with a tinted background, used behind icons. */
export function IconTile({ tone = 'primary', size = 40, children }: { tone?: Tone; size?: number; children: ReactNode }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 2.5,
        display: 'grid',
        placeItems: 'center',
        color: `${tone}.main`,
        bgcolor: (t) => `rgba(${t.vars!.palette[tone].mainChannel} / 0.12)`,
        '& svg': { fontSize: size * 0.5 },
      }}
    >
      {children}
    </Box>
  )
}

export function StatCard({
  label,
  value,
  caption,
  icon,
  tone = 'primary',
}: {
  label: string
  value: string | undefined
  caption?: ReactNode
  icon: ReactNode
  tone?: Tone
}) {
  return (
    <Card sx={{ p: 2.5, height: '100%' }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
            {label}
          </Typography>
          <Typography className="tabular" sx={{ fontSize: { xs: 24, sm: 28 }, fontWeight: 700, letterSpacing: '-0.02em', mt: 0.5, lineHeight: 1.2 }}>
            {value ?? <Skeleton width={110} />}
          </Typography>
        </Box>
        <IconTile tone={tone}>{icon}</IconTile>
      </Stack>
      {caption && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
          {caption}
        </Typography>
      )}
    </Card>
  )
}

const movementMeta: Record<MovementType, { tone: Tone; icon: ReactNode }> = {
  Receipt: { tone: 'success', icon: <CallReceivedIcon /> },
  Issue: { tone: 'error', icon: <CallMadeIcon /> },
  Adjustment: { tone: 'warning', icon: <TuneIcon /> },
  TransferIn: { tone: 'info', icon: <SwapHorizIcon /> },
  TransferOut: { tone: 'secondary', icon: <SwapHorizIcon /> },
}

export function MovementIcon({ type, size = 34 }: { type: MovementType; size?: number }) {
  const meta = movementMeta[type]
  return (
    <IconTile tone={meta.tone} size={size}>
      {meta.icon}
    </IconTile>
  )
}

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <Stack spacing={1} sx={{ alignItems: 'center', textAlign: 'center', py: 6, px: 2 }}>
      <Avatar sx={{ width: 48, height: 48, bgcolor: 'action.hover', color: 'text.secondary' }}>{icon ?? <InboxOutlinedIcon />}</Avatar>
      <Typography variant="subtitle2">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>
          {description}
        </Typography>
      )}
    </Stack>
  )
}

/** Small colored dot used next to text to tie it to a chart series. */
export function SeriesDot({ color }: { color: string }) {
  return <Box component="span" sx={{ display: 'inline-block', width: 10, height: 10, borderRadius: '3px', bgcolor: color, flexShrink: 0 }} />
}

/** Quantity with a small bar showing how far above the reorder level it is (bar is full at 3× reorder). */
export function StockBar({ quantity, reorderLevel, unit }: { quantity: number; reorderLevel: number; unit: string }) {
  const low = reorderLevel > 0 && quantity <= reorderLevel
  return (
    <Box sx={{ minWidth: 140 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: reorderLevel > 0 ? 0.75 : 0 }}>
        <Typography variant="body2" className="tabular" sx={{ fontWeight: 600, color: low ? 'warning.main' : 'text.primary' }}>
          {new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(quantity)}
          <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}> {unit}</Box>
        </Typography>
        {low && <Chip size="small" color="warning" label="Low" />}
      </Stack>
      {reorderLevel > 0 && (
        <LinearProgress
          variant="determinate"
          color={low ? 'warning' : 'success'}
          value={Math.min(100, (quantity / (reorderLevel * 3)) * 100)}
          aria-label={`${quantity} on hand, reorder at ${reorderLevel}`}
          sx={{ height: 4 }}
        />
      )}
    </Box>
  )
}
