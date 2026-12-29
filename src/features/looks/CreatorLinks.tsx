import { useId, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { publishedTierSchema, readCreatorLinks, type CreatorLinks as Links } from './creatorModel'
import type { TierList } from './tierModel'
import { Publish, tierKind } from './sharing'

const fields = {
  youtube: {
    label: 'YouTube channel',
    hint: 'https://www.youtube.com/@yourchannel',
    error: 'Use a YouTube channel URL with an ASCII @handle or a /channel/UC… ID. Remove any query or fragment.',
  },
  discord: {
    label: 'Discord profile',
    hint: 'https://discord.com/users/123456789012345678',
    error: 'Use https://discord.com/users/ followed by your 17–20 digit user ID. Invites are unsupported.',
  },
}
const services = Object.keys(fields) as (keyof Links)[]

export function CreatorLinks({ ranking }: { ranking: unknown }) {
  const post = publishedTierSchema.safeParse(ranking)
  const links = post.success && post.data.creatorLinks
  if (!links) return null
  return (
    <div className="row lk-creator-links">
      <span className="muted">Creator links · Unverified</span>
      {services.map((service) => {
        const url = links[service]
        return url ? (
          <Button size="sm" key={service} asChild>
            <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" title={url}>
              {fields[service].label}
              <ExternalLink aria-hidden />
            </a>
          </Button>
        ) : null
      })}
    </div>
  )
}

export function CreatorFields({ draft, update }: { draft: Links; update: (next: Links) => void }) {
  const id = useId()
  const links = readCreatorLinks(draft)
  return (
    <div className="stack lk-creator-fields">
      <p className="muted">
        Optional links appear on this post. Your newest public list supplies the links on both creator pages. Leave
        these blank to show none there. Older posts keep their own links.
      </p>
      {services.map((service) => {
        const { label, hint, error } = fields[service]
        const invalid = !!draft[service] && !links?.[service]
        return (
          <div key={service}>
            <Input
              type="url"
              inputMode="url"
              spellCheck={false}
              autoComplete="off"
              label={label}
              placeholder={hint}
              value={draft[service] ?? ''}
              onChange={(event) => update({ ...draft, [service]: event.target.value })}
              aria-invalid={invalid}
              aria-describedby={invalid ? id + service : undefined}
            />
            {invalid && (
              <p role="status" id={id + service}>
                {error}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function TierPublication({
  list,
  disabled,
  published,
}: {
  list: TierList
  disabled: boolean
  published: (id: string) => void
}) {
  const [draft, update] = useState<Links>({})
  const creatorLinks = readCreatorLinks(draft)
  return (
    <Publish
      kind={tierKind}
      data={creatorLinks ? { ...list, creatorLinks } : list}
      disabled={disabled}
      onSuccess={published}
      form={{
        controls: <CreatorFields draft={draft} update={update} />,
        invalid: services.some((service) => !!draft[service] && !creatorLinks?.[service]),
      }}
    />
  )
}
