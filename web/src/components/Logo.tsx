import { Box, Stack, Typography } from '@mui/material'

/** App mark: a stacked-boxes glyph in a rounded tile, plus the product name. */
export function Logo({ compact = false, inverted = false }: { compact?: boolean; inverted?: boolean }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
      <Box
        sx={{
          width: 34,
          height: 34,
          borderRadius: 2,
          display: 'grid',
          placeItems: 'center',
          bgcolor: inverted ? 'rgba(255,255,255,0.16)' : 'primary.main',
          color: inverted ? '#fff' : 'primary.contrastText',
          flexShrink: 0,
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.5 3.5 7v10L12 21.5 20.5 17V7L12 2.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M3.8 7.2 12 11.6l8.2-4.4M12 11.6v9.6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </Box>
      {!compact && (
        <Box sx={{ minWidth: 0, whiteSpace: 'nowrap' }}>
          <Typography sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1, letterSpacing: '-0.02em', color: inverted ? '#fff' : 'text.primary' }}>
            Enterprise Inventory
          </Typography>
          <Typography sx={{ fontSize: 11, color: inverted ? 'rgba(255,255,255,0.7)' : 'text.secondary', fontWeight: 500 }}>
            Management System
          </Typography>
        </Box>
      )}
    </Stack>
  )
}
