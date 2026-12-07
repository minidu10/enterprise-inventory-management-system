import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import HistoryIcon from '@mui/icons-material/History'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import MenuOpenIcon from '@mui/icons-material/MenuOpen'
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutlined'
import SellOutlinedIcon from '@mui/icons-material/SellOutlined'
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined'
import {
  AppBar,
  Avatar,
  Box,
  Divider,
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
  type Theme,
} from '@mui/material'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import type { Role } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { initials } from '../lib/format'
import { ColorModeToggle } from './ColorModeToggle'
import { Logo } from './Logo'
import { Notifier } from './Notifier'

const DRAWER_WIDTH = 260
const RAIL_WIDTH = 76
const COLLAPSED_KEY = 'inventory.sidebarCollapsed'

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

const widthTransition = (t: Theme) =>
  t.transitions.create('width', { easing: t.transitions.easing.sharp, duration: t.transitions.duration.standard })

/** Desktop sidebar: expanded (icons + labels) or collapsed to an icon rail. Remembered per browser. */
function useCollapsedSidebar() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'true')
  const toggle = () => setCollapsed((c) => !c)

  useEffect(() => {
    localStorage.setItem(COLLAPSED_KEY, String(collapsed))
  }, [collapsed])

  // Ctrl+B / Cmd+B toggles the sidebar, like many editors.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.repeat && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setCollapsed((c) => !c)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return { collapsed, toggle }
}

export function Layout() {
  const { user, hasRole, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const { collapsed, toggle } = useCollapsedSidebar()
  const location = useLocation()

  const currentTitle =
    navSections.flatMap((s) => s.items).find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)))?.label ?? ''

  /** mini = icon rail (desktop collapsed). The mobile drawer is always full width. */
  const renderDrawer = (mini: boolean) => (
    <Stack sx={{ height: '100%', overflowX: 'hidden' }}>
      <Box sx={{ px: mini ? 0 : 2.5, py: 2.25, display: 'flex', justifyContent: mini ? 'center' : 'flex-start' }}>
        <Logo compact={mini} />
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', px: 1.5 }}>
        {navSections.map((section, index) => {
          const items = section.items.filter((i) => !i.roles || hasRole(...i.roles))
          if (items.length === 0) return null
          return (
            <List
              key={section.title}
              dense
              subheader={
                mini ? (
                  index > 0 ? <Divider sx={{ mx: 1, my: 1 }} /> : undefined
                ) : (
                  <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '32px', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary', px: 1.5, whiteSpace: 'nowrap' }}>
                    {section.title}
                  </ListSubheader>
                )
              }
            >
              {items.map((item) => (
                <Tooltip key={item.to} title={mini ? item.label : ''} placement="right" arrow>
                  <ListItemButton
                    component={NavLink}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    aria-label={mini ? item.label : undefined}
                    sx={{
                      mb: 0.25,
                      py: 0.9,
                      justifyContent: mini ? 'center' : 'flex-start',
                      color: 'text.secondary',
                      '&:hover': { color: 'text.primary' },
                    }}
                  >
                    <ListItemIcon sx={{ color: 'inherit', minWidth: mini ? 0 : 36, '& svg': { fontSize: 20 } }}>{item.icon}</ListItemIcon>
                    {!mini && <ListItemText primary={item.label} slotProps={{ primary: { noWrap: true, sx: { fontWeight: 500, fontSize: 14 } } }} />}
                  </ListItemButton>
                </Tooltip>
              ))}
            </List>
          )
        })}
      </Box>

      {user &&
        (mini ? (
          <Stack spacing={1} sx={{ alignItems: 'center', py: 2, borderTop: 1, borderColor: 'divider' }}>
            <Tooltip title={`${user.fullName} · ${user.roles.join(', ')}`} placement="right" arrow>
              <Avatar sx={{ width: 36, height: 36, fontSize: 14, fontWeight: 700, bgcolor: 'primary.main', color: 'primary.contrastText' }}>{initials(user.fullName)}</Avatar>
            </Tooltip>
            <Tooltip title="Sign out" placement="right" arrow>
              <IconButton size="small" onClick={logout} aria-label="Sign out">
                <LogoutIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        ) : (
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
        ))}
    </Stack>
  )

  const desktopWidth = collapsed ? RAIL_WIDTH : DRAWER_WIDTH
  const paperBase = { borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper' }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="nav" sx={{ width: { md: desktopWidth }, flexShrink: { md: 0 }, transition: widthTransition }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { ...paperBase, width: DRAWER_WIDTH } }}
        >
          {renderDrawer(false)}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': { ...paperBase, width: desktopWidth, overflowX: 'hidden', transition: widthTransition } }}
        >
          {renderDrawer(collapsed)}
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
            <Tooltip title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}>
              <IconButton
                edge="start"
                onClick={toggle}
                sx={{ display: { xs: 'none', md: 'inline-flex' } }}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
              >
                {collapsed ? <MenuIcon /> : <MenuOpenIcon />}
              </IconButton>
            </Tooltip>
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
