import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/client'
import { useInvalidate, useWarehouses } from '../api/hooks'
import type { Paged, Product, StockLevel } from '../api/types'
import { formatNumber } from '../lib/format'
import { errorMessage, notify } from '../lib/notify'

export type StockAction = 'receive' | 'issue' | 'adjust' | 'transfer'

export interface StockActionPreset {
  productId: string
  productLabel: string
  warehouseId: string
}

const titles: Record<StockAction, string> = {
  receive: 'Receive stock',
  issue: 'Issue stock',
  adjust: 'Adjust stock (stock count)',
  transfer: 'Transfer between warehouses',
}

function makeSchema(action: StockAction) {
  return z
    .object({
      productId: z.string().min(1, 'Choose a product'),
      warehouseId: z.string().min(1, 'Choose a warehouse'),
      toWarehouseId: z.string(),
      quantity: z.number({ error: 'Enter a quantity' }),
      reference: z.string().max(100),
      note: z.string().max(500),
    })
    .superRefine((v, ctx) => {
      if (action === 'adjust' ? v.quantity < 0 : v.quantity <= 0)
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: action === 'adjust' ? 'Cannot be negative' : 'Must be greater than 0' })
      if (action === 'transfer' && !v.toWarehouseId)
        ctx.addIssue({ code: 'custom', path: ['toWarehouseId'], message: 'Choose a destination' })
      if (action === 'transfer' && v.toWarehouseId === v.warehouseId)
        ctx.addIssue({ code: 'custom', path: ['toWarehouseId'], message: 'Must be different from the source' })
      if (action === 'adjust' && !v.note.trim())
        ctx.addIssue({ code: 'custom', path: ['note'], message: 'Give a reason for the adjustment' })
    })
}
type FormValues = z.infer<ReturnType<typeof makeSchema>>

const blank: FormValues = { productId: '', warehouseId: '', toWarehouseId: '', quantity: NaN, reference: '', note: '' }

export function StockActionDialog({ action, preset, onClose }: { action: StockAction | null; preset?: StockActionPreset; onClose: () => void }) {
  const open = action !== null
  const invalidate = useInvalidate()
  const warehouses = useWarehouses()
  const activeWarehouses = (warehouses.data ?? []).filter((w) => w.isActive)

  const [productInput, setProductInput] = useState('')
  // The parent gives this component a new `key` per action, so state starts fresh each time it opens.
  const [selected, setSelected] = useState<{ id: string; label: string } | null>(
    preset ? { id: preset.productId, label: preset.productLabel } : null,
  )
  const [serverError, setServerError] = useState<string | null>(null)
  const term = useDeferredValue(productInput)

  const { control, handleSubmit, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(makeSchema(action ?? 'receive')),
    defaultValues: { ...blank, productId: preset?.productId ?? '', warehouseId: preset?.warehouseId ?? '' },
  })

  const products = useQuery({
    queryKey: ['products', 'picker', term],
    queryFn: () => api<Paged<Product>>('/products', { query: { search: term, isActive: true, pageSize: 20 } }),
    enabled: open,
  })

  const productId = useWatch({ control, name: 'productId' })
  const warehouseId = useWatch({ control, name: 'warehouseId' })
  const current = useQuery({
    queryKey: ['stock', 'current', productId, warehouseId],
    queryFn: () => api<Paged<StockLevel>>('/stock/levels', { query: { productId, warehouseId, pageSize: 1 } }),
    enabled: open && !!productId && !!warehouseId,
  })
  const onHand = current.data?.items[0]?.quantity ?? 0
  const unit = current.data?.items[0]?.unit ?? ''

  const submit = handleSubmit(async (v) => {
    setServerError(null)
    const reference = v.reference || null
    const note = v.note || null
    try {
      if (action === 'receive' || action === 'issue')
        await api(`/stock/${action}`, { method: 'POST', body: { productId: v.productId, warehouseId: v.warehouseId, quantity: v.quantity, reference, note } })
      else if (action === 'adjust')
        await api('/stock/adjust', { method: 'POST', body: { productId: v.productId, warehouseId: v.warehouseId, newQuantity: v.quantity, reference, note } })
      else if (action === 'transfer')
        await api('/stock/transfer', {
          method: 'POST',
          body: { productId: v.productId, fromWarehouseId: v.warehouseId, toWarehouseId: v.toWarehouseId, quantity: v.quantity, reference, note },
        })
      notify.success(`${titles[action!]} — done`)
      await invalidate('stock', 'products', 'dashboard', 'movements', 'warehouses')
      onClose()
    } catch (e) {
      setServerError(errorMessage(e))
    }
  })

  const options = products.data?.items.map((p) => ({ id: p.id, label: `${p.sku} — ${p.name}` })) ?? []
  if (selected && !options.some((o) => o.id === selected.id)) options.unshift(selected)

  return (
    <Dialog open={open} onClose={formState.isSubmitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <form onSubmit={submit} noValidate>
        <DialogTitle>{action && titles[action]}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {serverError && <Alert severity="error">{serverError}</Alert>}

            <Controller
              name="productId"
              control={control}
              render={({ fieldState }) => (
                <Autocomplete
                  options={options}
                  value={selected}
                  onChange={(_, option) => {
                    setSelected(option)
                    setValue('productId', option?.id ?? '', { shouldValidate: formState.isSubmitted })
                  }}
                  inputValue={productInput}
                  onInputChange={(_, value) => setProductInput(value)}
                  filterOptions={(x) => x}
                  isOptionEqualToValue={(a, b) => a.id === b.id}
                  loading={products.isFetching}
                  renderInput={(params) => (
                    <TextField {...params} label="Product" autoFocus={!preset} error={!!fieldState.error} helperText={fieldState.error?.message ?? 'Type to search by name or SKU'} />
                  )}
                />
              )}
            />

            <Controller
              name="warehouseId"
              control={control}
              render={({ field, fieldState }) => (
                <TextField {...field} select label={action === 'transfer' ? 'From warehouse' : 'Warehouse'} error={!!fieldState.error} helperText={fieldState.error?.message}>
                  {activeWarehouses.map((w) => <MenuItem key={w.id} value={w.id}>{w.code} — {w.name}</MenuItem>)}
                </TextField>
              )}
            />

            {action === 'transfer' && (
              <Controller
                name="toWarehouseId"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField {...field} select label="To warehouse" error={!!fieldState.error} helperText={fieldState.error?.message}>
                    {activeWarehouses.map((w) => <MenuItem key={w.id} value={w.id}>{w.code} — {w.name}</MenuItem>)}
                  </TextField>
                )}
              />
            )}

            {productId && warehouseId && (
              <Typography variant="body2" color="text.secondary">
                Currently on hand: <strong>{current.isLoading ? '…' : `${formatNumber(onHand)} ${unit}`}</strong>
              </Typography>
            )}

            <Controller
              name="quantity"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  value={Number.isNaN(field.value) ? '' : field.value}
                  onChange={(e) => field.onChange(e.target.value === '' ? NaN : Number(e.target.value))}
                  type="number"
                  label={action === 'adjust' ? 'New counted quantity' : 'Quantity'}
                  slotProps={{ htmlInput: { step: 'any', min: 0 } }}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />

            <Controller
              name="reference"
              control={control}
              render={({ field, fieldState }) => (
                <TextField {...field} label="Reference (optional)" helperText={fieldState.error?.message ?? 'e.g. PO-1001, invoice or order number'} error={!!fieldState.error} />
              )}
            />

            <Controller
              name="note"
              control={control}
              render={({ field, fieldState }) => (
                <TextField {...field} label={action === 'adjust' ? 'Reason' : 'Note (optional)'} multiline minRows={2} error={!!fieldState.error} helperText={fieldState.error?.message} />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={formState.isSubmitting}>Cancel</Button>
          <Button type="submit" variant="contained" loading={formState.isSubmitting}>Confirm</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
