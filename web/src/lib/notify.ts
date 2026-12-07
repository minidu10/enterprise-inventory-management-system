export type NotifyKind = 'success' | 'error' | 'info'
export interface Notification {
  id: number
  kind: NotifyKind
  message: string
}

type Listener = (n: Notification) => void
const listeners = new Set<Listener>()
let nextId = 1

function emit(kind: NotifyKind, message: string) {
  const n = { id: nextId++, kind, message }
  listeners.forEach((l) => l(n))
}

/** Show a toast from anywhere: notify.success('Saved'). Rendered by <Notifier />. */
export const notify = {
  success: (message: string) => emit('success', message),
  error: (message: string) => emit('error', message),
  info: (message: string) => emit('info', message),
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
