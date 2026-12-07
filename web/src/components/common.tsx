import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TableCell,
  TableRow,
  Typography,
} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { MovementType, Role } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { errorMessage } from '../lib/notify'
import { splitWords } from '../lib/format'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
      <Box>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>{actions}</Stack>}
    </Stack>
  )
}

/** Loading / error / empty row for a table body. */
export function TableStatus({ colSpan, loading, error, empty }: { colSpan: number; loading: boolean; error: unknown; empty: boolean }) {
  if (!loading && !error && !empty) return null
  return (
    <TableRow>
      <TableCell colSpan={colSpan} align="center" sx={{ py: 5 }}>
        {loading ? (
          <CircularProgress size={28} />
        ) : error ? (
          <Alert severity="error" sx={{ justifyContent: 'center' }}>
            {errorMessage(error)}
          </Alert>
        ) : (
          <Typography color="text.secondary">Nothing to show yet.</Typography>
        )}
      </TableCell>
    </TableRow>
  )
}

export function StatusChip({ active }: { active: boolean }) {
  return <Chip size="small" label={active ? 'Active' : 'Inactive'} color={active ? 'success' : 'default'} variant="outlined" />
}

const movementColors: Record<MovementType, 'success' | 'error' | 'warning' | 'info' | 'secondary'> = {
  Receipt: 'success',
  Issue: 'error',
  Adjustment: 'warning',
  TransferIn: 'info',
  TransferOut: 'secondary',
}

export function MovementChip({ type }: { type: MovementType }) {
  return <Chip size="small" label={splitWords(type)} color={movementColors[type]} variant="outlined" />
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => Promise<unknown>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button color="error" variant="contained" onClick={confirm} loading={busy}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { hasRole } = useAuth()
  if (!hasRole(...roles)) return <Alert severity="warning">You do not have permission to view this page.</Alert>
  return children
}
