import * as Select from '@radix-ui/react-select'
import { Icon } from './Icon.tsx'

interface FilterSelectProps {
  label: string
  allLabel: string
  value: string
  options: readonly string[]
  onChange: (value: string) => void
  status?: boolean
}

const allValue = '__all__'

export function FilterSelect({ label, allLabel, value, options, onChange, status = false }: FilterSelectProps) {
  return <Select.Root value={value || allValue} onValueChange={(next) => onChange(next === allValue ? '' : next)}>
    <Select.Trigger className="filter-trigger" aria-label={label} title={value || allLabel}>
      <span className="filter-caption" aria-hidden="true">{label === 'Company status' ? 'Status' : label}</span>
      <Select.Value className="filter-value" />
      <Select.Icon className="filter-chevron"><Icon name="down" /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="filter-menu" position="popper" sideOffset={6} align="end" collisionPadding={8}>
        <Select.Viewport className="filter-options">
          {[allLabel, ...options].map((option, index) => {
            const optionValue = index === 0 ? allValue : option
            const statusClass = status && index > 0 ? ` status-option-${option.toLowerCase().replaceAll(' ', '-')}` : ''
            return <Select.Item className={`filter-option${statusClass}`} key={optionValue} value={optionValue}>
              {status && index > 0 && <span className="filter-status-dot" aria-hidden="true" />}
              <Select.ItemText>{option}</Select.ItemText>
              <Select.ItemIndicator className="filter-check"><Icon name="check" /></Select.ItemIndicator>
            </Select.Item>
          })}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
}
