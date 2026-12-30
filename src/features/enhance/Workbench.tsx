import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Anvil, NotebookPen, Calculator, Route, ListChecks, Gem, Flame } from 'lucide-react'
import { PageTitle, Tabs } from '@/components/ui'
import { EditPrices, type PriceBook } from './market'
import { useNavigationLanguage } from '@/lib/navigation'

export const workbenchOptions = [
  { value: 'workshop', label: 'Workshop', icon: NotebookPen },
  { value: 'costs', label: 'Costs', icon: Calculator },
  { value: 'simulator', label: 'Simulator', icon: Anvil },
  { value: 'upgrade-plan', label: 'Upgrade plan', icon: ListChecks },
  { value: 'failstack-optimizer', label: 'Failstacks', icon: Route },
  { value: 'alchemy-stones', label: 'Alchemy Stones', icon: Gem },
]
const titles = {
  workshop: ['Enhancement Workshop', 'Record your attempts, compare results and keep a history of each item.'],
  costs: ['Enhancement Costs', 'Choose an item and the grades you want to reach. The starting grade is already yours.'],
  simulator: ['Enhancing Simulator', 'Roll an upgrade or estimate the cost of reaching the Ancient Anvil.'],
  'upgrade-plan': ['Upgrade Plan', 'Compare upgrade attempts and prepare a shopping list from your selected rows.'],
  'failstack-optimizer': ['Failstack Optimizer', 'Price a base stack using exchanges, Origins and Blackstar attempts.'],
  'dark-hunger': ['Origin of Dark Hunger', 'Check stack gains and remaining items before you devour an Origin.'],
  'alchemy-stones': ['Alchemy Stones', 'Compare growth costs, polishing materials and time between Dark Rift cycles.'],
}

export function Workbench({
  tab,
  book,
  children,
  title,
  description,
}: {
  tab: keyof typeof titles
  book?: PriceBook
  children?: ReactNode
  title?: string
  description?: ReactNode
}) {
  const navigate = useNavigate()
  const { t } = useNavigationLanguage()
  function go(v: string) {
    navigate('/enhancing-simulator' + (v === 'simulator' ? '' : '/' + v))
  }
  return (
    <>
      <PageTitle
        title={title ?? titles[tab][0]}
        description={description ?? titles[tab][1]}
        actions={
          <>
            {children}
            {book && book.keys.length > 0 && <EditPrices book={book} />}
          </>
        }
      />
      <Tabs
        value={tab === 'dark-hunger' ? 'failstack-optimizer' : tab}
        options={workbenchOptions.map(({ value, label, icon: Icon }) => ({
          value,
          label: (
            <>
              <Icon size={16} />
              {t(label)}
            </>
          ),
        }))}
        onChange={go}
        aria-label="Enhancing tools"
        className="lab-tabs"
      />
      {(tab === 'failstack-optimizer' || tab === 'dark-hunger') && (
        <Tabs
          value={tab}
          onChange={go}
          options={[
            { value: 'failstack-optimizer', label: 'FS Cost' },
            {
              value: 'dark-hunger',
              label: (
                <>
                  <Flame size={15} />
                  Origin of Dark Hunger
                </>
              ),
            },
          ]}
          aria-label="Stack tools"
        />
      )}
    </>
  )
}
