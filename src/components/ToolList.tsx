import { useNavigationLanguage } from '@/lib/navigation'
import { Link } from 'react-router-dom'
import { groups, otherPages, type Group } from '@/data/tools'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
export function ToolList({
  done,
  details = false,
  sections = groups,
}: {
  done?: () => void
  details?: boolean
  sections?: Group[]
}) {
  const { t: labelFor } = useNavigationLanguage()
  return (
    <div className={details ? 'tool-directory' : 'tool-menu-grid'}>
      {sections.map((g) => (
        <section key={g.name}>
          <h3>{labelFor(g.name)}</h3>
          <div>
            {g.tools.map(({ name, path, icon: Icon, detail }) => (
              <Link key={path} to={path} className="tool-menu-link" onClick={done}>
                <Icon size={details ? 21 : 17} />
                <span>
                  {labelFor(name)}
                  {details && <small>{detail}</small>}
                </span>
                {details && <ChevronRight size={16} />}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
export function CommunityList({ done }: { done?: () => void }) {
  const { t: labelFor } = useNavigationLanguage()
  return (
    <div className="cc-resource-list">
      {otherPages.slice(1, 7).map(({ path, name, icon: Icon }) => (
        <Link className="tool-menu-link" key={path} to={path} onClick={done}>
          <Icon size={17} />
          {labelFor(name)}
        </Link>
      ))}
      <a
        className="tool-menu-link"
        href="https://www.naeu.playblackdesert.com/en-US/Wiki"
        target="_blank"
        rel="noreferrer"
      >
        {labelFor('Adventurer’s Guide')}
        <ArrowUpRight size={15} />
      </a>
    </div>
  )
}
