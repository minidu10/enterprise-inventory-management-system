import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material'
import { useEffect } from 'react'
import { Controller, useForm, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import type { z } from 'zod'
import { ApiError } from '../api/client'
import { errorMessage } from '../lib/notify'

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'email' | 'password' | 'number' | 'select' | 'switch'
  options?: { value: string; label: string }[]
  multiline?: boolean
  helperText?: string
  disabled?: boolean
}

interface Props<T extends FieldValues> {
  open: boolean
  title: string
  fields: FieldDef[]
  schema: z.ZodType<T>
  defaultValues: Partial<Record<keyof T, unknown>>
  submitLabel?: string
  onClose: () => void
  /** Receives validated values; empty strings are sent as null. */
  onSubmit: (values: T) => Promise<unknown>
}

const toFormValue = (v: unknown) => (v === null || v === undefined ? '' : v)

/**
 * Generic create/edit dialog: validates with zod in the browser, then shows any
 * server-side validation errors next to the matching field.
 */
export function FormDialog<T extends FieldValues>({ open, title, fields, schema, defaultValues, submitLabel = 'Save', onClose, onSubmit }: Props<T>) {
  const initial = () => Object.fromEntries(fields.map((f) => [f.name, toFormValue(defaultValues[f.name as keyof T])])) as T

  const { control, handleSubmit, reset, setError, formState } = useForm<T>({
    defaultValues: initial() as never,
    resolver: zodResolver(schema as never) as unknown as Resolver<T>,
  })

  useEffect(() => {
    if (open) reset(initial())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = handleSubmit(async (values) => {
    const cleaned = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === '' ? null : v])) as T
    try {
      await onSubmit(cleaned)
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.errors) {
        for (const [key, messages] of Object.entries(e.errors)) {
          const name = key ? key[0].toLowerCase() + key.slice(1) : ''
          if (fields.some((f) => f.name === name)) setError(name as Path<T>, { message: messages.join(' ') })
          else setError('root.server', { message: messages.join(' ') })
        }
      } else {
        setError('root.server', { message: errorMessage(e) })
      }
    }
  })

  return (
    <Dialog open={open} onClose={formState.isSubmitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <form onSubmit={submit} noValidate>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formState.errors.root?.server && <Alert severity="error">{formState.errors.root.server.message}</Alert>}
            {fields.map((f, i) => (
              <Controller
                key={f.name}
                name={f.name as Path<T>}
                control={control}
                render={({ field, fieldState }) =>
                  f.type === 'switch' ? (
                    <FormControlLabel
                      label={f.label}
                      control={<Switch checked={!!field.value} onChange={(e) => field.onChange(e.target.checked)} disabled={f.disabled} />}
                    />
                  ) : (
                    <TextField
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) =>
                        field.onChange(f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)
                      }
                      label={f.label}
                      type={f.type === 'select' ? undefined : (f.type ?? 'text')}
                      select={f.type === 'select'}
                      multiline={f.multiline}
                      minRows={f.multiline ? 2 : undefined}
                      disabled={f.disabled}
                      autoFocus={i === 0}
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message ?? f.helperText}
                      fullWidth
                      slotProps={f.type === 'number' ? { htmlInput: { step: 'any' } } : undefined}
                    >
                      {f.type === 'select' &&
                        f.options?.map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                    </TextField>
                  )
                }
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={formState.isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={formState.isSubmitting}>
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
