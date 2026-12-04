import { ChevronDown } from 'lucide-react'
import type { ContractTier, Customer } from '../lib/api'

export const TIER_OPTIONS: { value: ContractTier; label: string }[] = [
  { value: 'premium', label: 'Premium' },
  { value: 'standard', label: 'Standard' },
  { value: 'basic', label: 'Basic' }
]

type FilterSelectProps = {
  name: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}

const FilterSelect = ({ name, value, options, onChange }: FilterSelectProps) => (
  <span className="relative inline-flex items-center">
    <select
      aria-label={`กรองตาม${name}`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="field-sizing-content appearance-none rounded-sm border border-line-strong bg-surface py-1 pr-7 pl-2.5 text-sm hover:bg-paper"
    >
      <option value="">{name}: ทั้งหมด</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {name}: {option.label}
        </option>
      ))}
    </select>
    <ChevronDown
      aria-hidden="true"
      className="pointer-events-none absolute right-2 size-3.5 text-ink-2"
    />
  </span>
)

type TicketFiltersProps = {
  customers: Customer[]
  customerId: string
  tier: string
  onChange: (key: 'customerId' | 'tier', value: string) => void
}

export const TicketFilters = ({ customers, customerId, tier, onChange }: TicketFiltersProps) => (
  <div className="flex items-center gap-2">
    <FilterSelect
      name="ลูกค้า"
      value={customerId}
      options={customers.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={(value) => onChange('customerId', value)}
    />
    <FilterSelect
      name="สัญญา"
      value={tier}
      options={TIER_OPTIONS}
      onChange={(value) => onChange('tier', value)}
    />
  </div>
)
