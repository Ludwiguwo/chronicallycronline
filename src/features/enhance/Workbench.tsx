import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Anvil, Flame, Route, ListChecks } from 'lucide-react'
import { PageTitle, Tabs } from '@/components/ui'
import { EditPrices, type PriceBook } from './market'

export const workbenchOptions = [
  {
    value: 'simulator',
    label: (
      <>
        <Anvil size={16} />
        Simulator
      </>
    ),
  },
  {
    value: 'upgrade-plan',
    label: (
      <>
        <ListChecks size={16} />
        Upgrade plan
      </>
    ),
  },
  {
    value: 'failstack-optimizer',
    label: (
      <>
        <Route size={16} />
        Failstack optimizer
      </>
    ),
  },
  {
    value: 'dark-hunger',
    label: (
      <>
        <Flame size={16} />
        Origin of Dark Hunger
      </>
    ),
  },
]
const titles = {
  simulator: ['Enhancing Simulator', 'Roll an upgrade or estimate the cost of reaching the Ancient Anvil.'],
  'upgrade-plan': ['Upgrade Plan', 'Compare upgrade attempts and prepare a shopping list from your selected rows.'],
  'failstack-optimizer': [
    'Failstack Optimizer',
    'Compare silver costs for direct exchanges and Origins you own or can buy.',
  ],
  'dark-hunger': ['Origin of Dark Hunger', 'Check stack gains and remaining items before you devour an Origin.'],
}

export function Workbench({
  tab,
  book,
  children,
}: {
  tab: keyof typeof titles
  book: PriceBook
  children?: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <>
      <PageTitle
        title={titles[tab][0]}
        description={titles[tab][1]}
        actions={
          <>
            {children}
            {book.keys.length > 0 && <EditPrices book={book} />}
          </>
        }
      />
      <Tabs
        value={tab}
        options={workbenchOptions}
        onChange={(v) => navigate('/enhancing-simulator' + (v === 'simulator' ? '' : '?tool=' + v))}
        aria-label="Enhancing tools"
      />
    </>
  )
}
