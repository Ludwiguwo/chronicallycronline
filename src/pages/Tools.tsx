import { useNavigationLanguage, localTerms } from '@/lib/navigation'
import { Archive, ArrowLeft } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { allTools, groups, archivePath, archivedTools } from '@/data/tools'
import { Button, Empty, PageTitle } from '@/components/ui'
import { ToolList } from '@/components/ToolList'
import { Survey } from '@/components/Survey'
import { FilterInput } from '@/components/FilterInput'

export default function Tools() {
  const { t: labelFor } = useNavigationLanguage()
  const [params, change] = useSearchParams()
  if (params.get('view') === 'archive')
    return (
      <>
        <PageTitle
          title={labelFor('Archived tools')}
          description="These Grind Tracker views still work with your saved data and bookmarks."
        >
          <Button asChild>
            <Link to="/tools">
              <ArrowLeft size={15} />
              {labelFor('All tools')}
            </Link>
          </Button>
        </PageTitle>
        <ToolList
          details
          sections={[
            { name: 'Activities', tools: archivedTools.filter((t) => t.path.includes('/user/')) },
            { name: 'Grind Tracker', tools: archivedTools.filter((t) => !t.path.includes('/user/')) },
          ]}
        />
      </>
    )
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
      {!q.trim() && (
        <>
          <div className="row">
            <Button variant="ghost" asChild>
              <Link to={archivePath}>
                <Archive size={16} />
                {labelFor('Archived tools')}
              </Link>
            </Button>
          </div>
          <Survey />
        </>
      )}
    </>
  )
}
