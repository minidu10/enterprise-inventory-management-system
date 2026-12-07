import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined'
import { IconButton, Tooltip, useColorScheme } from '@mui/material'

/** Switches between light and dark. The first visit follows the operating system setting. */
export function ColorModeToggle() {
  const { mode, systemMode, setMode } = useColorScheme()
  if (!mode) return null
  const current = mode === 'system' ? systemMode : mode
  const next = current === 'dark' ? 'light' : 'dark'

  return (
    <Tooltip title={`Switch to ${next} mode`}>
      <IconButton onClick={() => setMode(next)} aria-label={`Switch to ${next} mode`}>
        {current === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
      </IconButton>
    </Tooltip>
  )
}
