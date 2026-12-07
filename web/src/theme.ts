import '@fontsource-variable/inter'
import { alpha, createTheme } from '@mui/material/styles'

/**
 * Design tokens. Light and dark are each chosen on purpose (not an automatic inversion).
 * Chart series colors come from the validated data-viz palette (see chartColors).
 */
const brand = { light: '#4f46e5', dark: '#8b8cf8' }

export const chartColors = {
  light: { received: '#257de0', issued: '#f47230', magnitude: '#257de0' },
  dark: { received: '#338ced', issued: '#e76624', magnitude: '#338ced' },
}

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-mui-color-scheme' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: brand.light },
        background: { default: '#f5f6fa', paper: '#ffffff' },
        text: { primary: '#141824', secondary: '#5b6275' },
        divider: '#e6e8ef',
        success: { main: '#0f9d58' },
        warning: { main: '#d97706' },
        error: { main: '#dc3c3d' },
      },
    },
    dark: {
      palette: {
        primary: { main: brand.dark },
        background: { default: '#0c0e14', paper: '#151821' },
        text: { primary: '#eceef4', secondary: '#9aa1b2' },
        divider: '#262a36',
        success: { main: '#3ecf6e' },
        warning: { main: '#f5a524' },
        error: { main: '#f26d6d' },
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter Variable", "Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.02em' },
    h5: { fontWeight: 700, letterSpacing: '-0.015em' },
    h6: { fontWeight: 600, letterSpacing: '-0.01em' },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    overline: { fontWeight: 600, letterSpacing: '0.08em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { fontFeatureSettings: '"cv11", "ss01"', WebkitFontSmoothing: 'antialiased' },
        '.tabular': { fontVariantNumeric: 'tabular-nums' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 8, paddingInline: 14 } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: 14 } },
    },
    MuiPaper: {
      styleOverrides: { outlined: { borderRadius: 14 } },
    },
    MuiCardHeader: {
      styleOverrides: {
        root: { padding: '16px 20px 8px' },
        title: { fontSize: '1rem', fontWeight: 600 },
        subheader: { fontSize: '0.8125rem' },
      },
    },
    MuiCardContent: {
      styleOverrides: { root: { padding: '12px 20px 20px', '&:last-child': { paddingBottom: 20 } } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme: t }) => ({ borderColor: t.vars!.palette.divider, paddingTop: 12, paddingBottom: 12 }),
        head: ({ theme: t }) => ({
          fontWeight: 600,
          fontSize: '0.75rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          whiteSpace: 'nowrap',
          color: t.vars!.palette.text.secondary,
          backgroundColor: t.vars!.palette.background.default,
          paddingTop: 10,
          paddingBottom: 10,
        }),
      },
    },
    MuiTableRow: {
      styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } },
    },
    MuiChip: {
      styleOverrides: { root: { fontWeight: 600, borderRadius: 6 }, sizeSmall: { height: 22, fontSize: '0.75rem' } },
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: 16 } },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700 } } },
    MuiListItemButton: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          borderRadius: 8,
          '&.active': {
            backgroundColor: alpha(brand.light, 0.1),
            color: t.vars!.palette.primary.main,
            '& .MuiListItemIcon-root': { color: t.vars!.palette.primary.main },
            ...t.applyStyles('dark', { backgroundColor: alpha(brand.dark, 0.14) }),
          },
        }),
      },
    },
    MuiLinearProgress: {
      styleOverrides: { root: { borderRadius: 4, height: 6 }, bar: { borderRadius: 4 } },
    },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
})
