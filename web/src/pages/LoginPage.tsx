import { zodResolver } from '@hookform/resolvers/zod'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import { Alert, Box, Button, Divider, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { useAuth } from '../auth/useAuth'
import { ColorModeToggle } from '../components/ColorModeToggle'
import { Logo } from '../components/Logo'
import { errorMessage } from '../lib/notify'

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type LoginForm = z.infer<typeof schema>

/**
 * One-click demo sign-in buttons. Shown in development, or in a build made with
 * VITE_SHOW_DEMO_LOGINS=true (for a public demo server). Never enable it on a real production system.
 * Outside development the Admin button only appears if VITE_DEMO_ADMIN_PASSWORD is set,
 * so a public demo can keep the admin account private.
 */
// Use import.meta.env.* directly (not via a variable) so Vite can drop dev-only values from production builds.
const showDemoLogins = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGINS === 'true'
const adminPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD || (import.meta.env.DEV ? 'Admin@12345' : '')
const userPassword = import.meta.env.VITE_DEMO_USER_PASSWORD || 'Demo@12345'
const demoAccounts = [
  ...(adminPassword ? [{ role: 'Admin', email: 'admin@inventory.local', password: adminPassword }] : []),
  { role: 'Manager', email: 'manager@inventory.local', password: userPassword },
  { role: 'Staff', email: 'staff@inventory.local', password: userPassword },
]

const highlights = [
  'Real-time stock across multiple warehouses',
  'Receive, issue, transfer and count with a full audit trail',
  'Low-stock alerts and inventory valuation',
  'Role-based access for admins, managers and staff',
]

export function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, setValue, formState } = useForm<LoginForm>({ resolver: zodResolver(schema) })

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (isAuthenticated) return <Navigate to={from} replace />

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      await login(values.email, values.password)
      navigate(from, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  const signInAs = (account: (typeof demoAccounts)[number]) => {
    setValue('email', account.email, { shouldValidate: true })
    setValue('password', account.password, { shouldValidate: true })
    void onSubmit()
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' }, bgcolor: 'background.default' }}>
      {/* Brand panel */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 6,
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(145deg, #312e81 0%, #4338ca 45%, #4f46e5 100%)',
        }}
      >
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, opacity: 0.14, backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '22px 22px' }} />
        <Box sx={{ position: 'relative' }}>
          <Logo inverted />
        </Box>
        <Box sx={{ position: 'relative', maxWidth: 480 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.15, mb: 2 }}>
            Know exactly what you have, where it is, and when to reorder.
          </Typography>
          <Stack spacing={1.5} sx={{ mt: 4 }}>
            {highlights.map((h) => (
              <Stack key={h} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <CheckCircleOutlineIcon sx={{ fontSize: 20, opacity: 0.9 }} />
                <Typography sx={{ opacity: 0.92 }}>{h}</Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
        <Typography variant="caption" sx={{ position: 'relative', opacity: 0.7 }}>
          ASP.NET Core 10 · SQL Server · React 19 · TypeScript
        </Typography>
      </Box>

      {/* Sign-in form */}
      <Box sx={{ display: 'flex', flexDirection: 'column', p: { xs: 3, sm: 6 } }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: { md: 'none' } }}>
            <Logo />
          </Box>
          <Box sx={{ ml: 'auto' }}>
            <ColorModeToggle />
          </Box>
        </Stack>

        <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
          <Stack spacing={3} component="form" onSubmit={onSubmit} noValidate sx={{ width: '100%', maxWidth: 380 }}>
            <Box>
              <Typography variant="h5">Welcome back</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Sign in to your account to continue
              </Typography>
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              autoFocus
              size="medium"
              {...register('email')}
              error={!!formState.errors.email}
              helperText={formState.errors.email?.message}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              size="medium"
              {...register('password')}
              error={!!formState.errors.password}
              helperText={formState.errors.password?.message}
            />
            <Button type="submit" variant="contained" size="large" loading={formState.isSubmitting}>
              Sign in
            </Button>

            {showDemoLogins && (
              <>
                <Divider>
                  <Typography variant="caption" color="text.secondary">Demo accounts</Typography>
                </Divider>
                <Stack direction="row" spacing={1}>
                  {demoAccounts.map((a) => (
                    <Button key={a.role} variant="outlined" color="inherit" fullWidth onClick={() => signInAs(a)} disabled={formState.isSubmitting} sx={{ borderColor: 'divider' }}>
                      {a.role}
                    </Button>
                  ))}
                </Stack>
              </>
            )}
          </Stack>
        </Box>
      </Box>
    </Box>
  )
}
