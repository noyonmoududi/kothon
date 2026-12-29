import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { followSystemTheme } from '@/lib/theme'
import { Overlay } from './Overlay'
import '../globals.css'
import './overlay.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

followSystemTheme()

createRoot(root).render(
  <StrictMode>
    <Overlay />
  </StrictMode>,
)
