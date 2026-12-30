import { Label } from '@/components/ui/label'
import * as Select from '@/components/ui/select'

interface SelectRowProps<Value extends string> {
  id: string
  label: string
  value: Value
  options: Record<Value, string>
  onChange: (value: Value) => void
}

/** One setting with a fixed list of choices. */
export function SelectRow<Value extends string>(props: SelectRowProps<Value>) {
  const { id, label, value, options, onChange } = props
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <Label htmlFor={id}>{label}</Label>
      <Select.Select value={value} onValueChange={(next) => onChange(next as Value)}>
        <Select.SelectTrigger id={id} className="w-56">
          <Select.SelectValue />
        </Select.SelectTrigger>
        <Select.SelectContent>
          {Object.entries<string>(options).map(([option, text]) => (
            <Select.SelectItem key={option} value={option}>
              {text}
            </Select.SelectItem>
          ))}
        </Select.SelectContent>
      </Select.Select>
    </div>
  )
}
