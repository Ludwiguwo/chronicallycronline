import { Collapsible } from 'radix-ui'
import { ChevronDown } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { channels } from './session'
import { historyFilterKeys, type historyFilters } from './historyFilters'

export default function HistoryFilters({
  get,
  set,
  advanced,
}: {
  get: (key: string) => string
  set: (values: Record<string, string>) => void
  advanced: ReturnType<typeof historyFilters>
}) {
  const range = (key: string, label: string, example: string, inputMode: 'decimal' | 'text' | 'numeric') => (
    <div className="gr-fields gr-two">
      {['Min', 'Max'].map((bound) => (
        <Input
          key={bound}
          inputMode={inputMode}
          label={bound + ' ' + label}
          maxLength={32}
          placeholder={bound === 'Min' ? example : 'Any'}
          value={get(key + bound)}
          onChange={(event) => set({ [key + bound]: event.target.value })}
        />
      ))}
    </div>
  )
  return (
    <Collapsible.Root defaultOpen={!!advanced.count} className="gr-details gr-history-filter">
      <Collapsible.Trigger asChild>
        <Button variant="ghost" className="gr-toggle">
          <b>Silver, duration & loot</b>
          <span>{advanced.count ? advanced.count + ' set' : ''}</span>
          <ChevronDown size={16} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="gr-details-body">
        {range('net', 'net silver', '−5M or 1.5B', 'text')}
        {range('minutes', 'minutes', '0', 'decimal')}
        <Input
          label="Loot name or ID"
          maxLength={96}
          value={get('loot')}
          onChange={(e) => set({ loot: e.target.value })}
          placeholder="Caphras Stone, trash…"
        />
        <Select
          label="Item treatment"
          value={get('channel')}
          onChange={(v) => set({ channel: v })}
          options={[
            { value: '', label: 'Any treatment' },
            ...Object.entries(channels).map(([value, label]) => ({ value, label })),
            { value: 'trash', label: 'Main vendor stack only' },
          ]}
        />
        {range('quantity', 'quantity', '0', 'numeric')}
        <p className="gr-caption">
          Quantity adds up all matching stacks per session. Vendor includes the main trash stack. Bounds are inclusive.
        </p>
        {advanced.error && (
          <p role="alert" className="gr-warning">
            {advanced.error}
          </p>
        )}
        {!!advanced.count && (
          <Button size="sm" onClick={() => set(Object.fromEntries(historyFilterKeys.map((key) => [key, ''])))}>
            Reset silver, duration & loot
          </Button>
        )}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
