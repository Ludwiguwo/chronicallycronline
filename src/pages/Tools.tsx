import { useNavigationLanguage, localTerms } from '@/lib/navigation'
import { useSearchParams } from 'react-router-dom'
import { allTools, groups } from '@/data/tools'
import { Button, Empty, PageTitle } from '@/components/ui'
import { ToolList } from '@/components/ToolList'
import { Survey } from '@/components/Survey'
import { FilterInput } from '@/components/FilterInput'

export default function Tools() {
  const { t: labelFor } = useNavigationLanguage()
  const [params, change] = useSearchParams()
  const q = params.get('q') ?? ''
  const search = (s: string) => change(s ? { q: s } : {}, { replace: true })
  const tokens = localTerms(q.trim()).split(/\s+/)
  const sections = groups
    .map((group) => ({
      ...group,
      tools: group.tools.filter((t) => {
        const haystack = localTerms(
          [group.name, labelFor(group.name), t.name, labelFor(t.name), t.detail, t.keywords].join(' '),
        )
        return tokens.every((word) => haystack.includes(word))
      }),
    }))
    .filter((g) => g.tools.length)
  return (
    <>
      <PageTitle title="All tools" description={allTools.length + ' tools for the Black Desert PC servers.'}>
        <FilterInput
          value={q}
          onChange={search}
          label={labelFor('Search tools')}
          placeholder={labelFor('Search by tool, item or activity')}
        />
      </PageTitle>
      {sections.length ? (
        <ToolList details sections={sections} />
      ) : (
        <Empty title="No tools found" description="Try a shorter name or search for an activity.">
          <Button onClick={() => search('')}>Clear search</Button>
        </Empty>
      )}
      {!q.trim() && <Survey />}
    </>
  )
}
