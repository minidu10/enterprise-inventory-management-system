import { Box, CircularProgress, CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router'
import { ApiError } from './api/client'
import { RequireAuth, RequireRole } from './components/common'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { theme } from './theme'

// Pages load on demand, so the first screen downloads less JavaScript.
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const StockPage = lazy(() => import('./pages/StockPages').then((m) => ({ default: m.StockPage })))
const MovementsPage = lazy(() => import('./pages/StockPages').then((m) => ({ default: m.MovementsPage })))
const CategoriesPage = lazy(() => import('./pages/MasterDataPages').then((m) => ({ default: m.CategoriesPage })))
const WarehousesPage = lazy(() => import('./pages/MasterDataPages').then((m) => ({ default: m.WarehousesPage })))
const SuppliersPage = lazy(() => import('./pages/MasterDataPages').then((m) => ({ default: m.SuppliersPage })))
const UsersPage = lazy(() => import('./pages/UsersPage').then((m) => ({ default: m.UsersPage })))

const page = (element: ReactNode) => (
  <Suspense
    fallback={
      <Box sx={{ display: 'grid', placeItems: 'center', py: 12 }}>
        <CircularProgress size={28} />
      </Box>
    }
  >
    {element}
  </Suspense>
)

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
      { index: true, element: page(<DashboardPage />) },
      { path: 'stock', element: page(<StockPage />) },
      { path: 'movements', element: page(<MovementsPage />) },
      { path: 'products', element: page(<ProductsPage />) },
      { path: 'categories', element: page(<CategoriesPage />) },
      { path: 'warehouses', element: page(<WarehousesPage />) },
      { path: 'suppliers', element: page(<SuppliersPage />) },
      {
        path: 'users',
        element: (
          <RequireRole roles={['Admin']}>
            {page(<UsersPage />)}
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
      <CssBaseline enableColorScheme />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
