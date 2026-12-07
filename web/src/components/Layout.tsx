import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import HistoryIcon from '@mui/icons-material/History'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutlined'
import SellOutlinedIcon from '@mui/icons-material/SellOutlined'
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined'
import {
  AppBar,
  Avatar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import type { Role } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { initials } from '../lib/format'
import { ColorModeToggle } from './ColorModeToggle'
import { Logo } from './Logo'
import { Notifier } from './Notifier'

const DRAWER_WIDTH = 260

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  roles?: Role[]
}

const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: <DashboardOutlinedIcon /> }],
  },
  {
    title: 'Inventory',
    items: [
      { to: '/stock', label: 'Stock levels', icon: <Inventory2OutlinedIcon /> },
      { to: '/movements', label: 'Movements', icon: <HistoryIcon /> },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: <SellOutlinedIcon /> },
      { to: '/categories', label: 'Categories', icon: <CategoryOutlinedIcon /> },
      { to: '/warehouses', label: 'Warehouses', icon: <WarehouseOutlinedIcon /> },
      { to: '/suppliers', label: 'Suppliers', icon: <LocalShippingOutlinedIcon /> },
    ],
  },
  {
    title: 'Administration',
    items: [{ to: '/users', label: 'Users & roles', icon: <PeopleOutlineIcon />, roles: ['Admin'] }],
  },
]

export function Layout() {
  const { user, hasRole, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const currentTitle =
    navSections.flatMap((s) => s.items).find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)))?.label ?? ''

  const drawer = (
    <Stack sx={{ height: '100%' }}>
      <Box sx={{ px: 2.5, py: 2.25 }}>
        <Logo />
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5 }}>
        {navSections.map((section) => {
          const items = section.items.filter((i) => !i.roles || hasRole(...i.roles))
          if (items.length === 0) return null
          return (
            <List
              key={section.title}
              dense
              subheader={
                <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '32px', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary', px: 1.5 }}>
                  {section.title}
                </ListSubheader>
              }
            >
              {items.map((item) => (
                <ListItemButton
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  sx={{ mb: 0.25, py: 0.9, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                >
                  <ListItemIcon sx={{ color: 'inherit', minWidth: 36, '& svg': { fontSize: 20 } }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontWeight: 500, fontSize: 14 } } }} />
                </ListItemButton>
              ))}
            </List>
          )
        })}
      </Box>

      {user && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', m: 1.5, p: 1.5, borderRadius: 2.5, border: 1, borderColor: 'divider' }}>
          <Avatar sx={{ width: 36, height: 36, fontSize: 14, fontWeight: 700, bgcolor: 'primary.main', color: 'primary.contrastText' }}>{initials(user.fullName)}</Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{user.fullName}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="div">{user.roles.join(', ')}</Typography>
          </Box>
          <Tooltip title="Sign out">
            <IconButton size="small" onClick={logout} aria-label="Sign out">
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      )}
    </Stack>
  )

  const paperSx = { width: DRAWER_WIDTH, borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper' }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)} sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': paperSx }}>
          {drawer}
        </Drawer>
        <Drawer variant="permanent" open sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': paperSx }}>
          {drawer}
        </Drawer>
      </Box>

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          elevation={0}
          color="transparent"
          sx={{ borderBottom: 1, borderColor: 'divider', backdropFilter: 'blur(12px)', bgcolor: (t) => `rgba(${t.vars!.palette.background.defaultChannel} / 0.8)` }}
        >
          <Toolbar sx={{ gap: 1 }}>
            <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ display: { md: 'none' } }} aria-label="Open menu">
              <MenuIcon />
            </IconButton>
            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <Logo compact />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', md: 'block' } }}>
              Workspace <Box component="span" sx={{ mx: 0.75 }}>/</Box>
              <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{currentTitle}</Box>
            </Typography>
            <Box sx={{ flex: 1 }} />
            <ColorModeToggle />
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, sm: 3, lg: 4 }, maxWidth: 1600, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
      <Notifier />
    </Box>
  )
}
