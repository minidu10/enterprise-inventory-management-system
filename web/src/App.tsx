import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router'
import { ApiError } from './api/client'
import { RequireAuth, RequireRole } from './components/common'
import { Layout } from './components/Layout'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { CategoriesPage, SuppliersPage, WarehousesPage } from './pages/MasterDataPages'
import { ProductsPage } from './pages/ProductsPage'
import { MovementsPage, StockPage } from './pages/StockPages'
import { UsersPage } from './pages/UsersPage'

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: { light: true, dark: true }, // follows the OS light/dark setting
  shape: { borderRadius: 8 },
  typography: { fontFamily: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif' },
  components: {
    MuiTableCell: { styleOverrides: { head: { fontWeight: 600 } } },
  },
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Don't retry "real" answers like 401/403/404; retry network glitches once.
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1,
    },
  },
})

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'movements', element: <MovementsPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'warehouses', element: <WarehousesPage /> },
      { path: 'suppliers', element: <SuppliersPage /> },
      {
        path: 'users',
        element: (
          <RequireRole roles={['Admin']}>
            <UsersPage />
          </RequireRole>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
