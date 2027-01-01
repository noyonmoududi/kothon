import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { followSystemTheme } from '@/lib/theme'
import { EditPopup } from './EditPopup'
import '../globals.css'
import './edit.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

followSystemTheme()

createRoot(root).render(
  <StrictMode>
    <EditPopup />
  </StrictMode>,
)
