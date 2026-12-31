import * as Select from '@/components/ui/select'
import { MODE_IDS, MODE_NAMES, type ModeId } from '@shared/modes'

const TEXT = { label: 'Mode' }

export interface ModeSwitcherProps {
  mode: ModeId
  onModeChange: (mode: ModeId) => void
  className?: string
}

export function ModeSwitcher({ mode, onModeChange, className }: ModeSwitcherProps) {
  return (
    <Select.Select value={mode} onValueChange={(value) => onModeChange(value as ModeId)}>
      <Select.SelectTrigger size="sm" aria-label={TEXT.label} className={className}>
        <Select.SelectValue />
      </Select.SelectTrigger>
      <Select.SelectContent>
        {MODE_IDS.map((id) => (
          <Select.SelectItem key={id} value={id}>
            {MODE_NAMES[id]}
          </Select.SelectItem>
        ))}
      </Select.SelectContent>
    </Select.Select>
  )
}
