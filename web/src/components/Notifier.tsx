import { Alert, Snackbar } from '@mui/material'
import { useEffect, useState } from 'react'
import { notify, type Notification } from '../lib/notify'

export function Notifier() {
  const [current, setCurrent] = useState<Notification | null>(null)

  useEffect(() => notify.subscribe(setCurrent), [])

  return (
    <Snackbar
      key={current?.id}
      open={current !== null}
      autoHideDuration={current?.kind === 'error' ? 6000 : 3000}
      onClose={(_, reason) => reason !== 'clickaway' && setCurrent(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      <Alert severity={current?.kind ?? 'info'} variant="filled" onClose={() => setCurrent(null)}>
        {current?.message}
      </Alert>
    </Snackbar>
  )
}
