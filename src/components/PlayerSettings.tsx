import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Input, Modal, Select } from './ui'
import { Auth } from './Auth'
import { PlayerCard, PostLabel } from './PlayerCard'
import { maxFeatured, playerFields } from '@/data/player-model.mjs'
import { api, errorMessage, json } from '@/lib/api'
import { classNames } from '@/lib/classes'
import { copyText } from '@/lib/clipboard'
import { useProfile } from '@/lib/state'
import { playerPath, type FeaturedPost, type PlayerFields, type Showcase } from '@/lib/player'

const endpoint = '/api/account/showcase'
const portraits = [{ value: '', label: 'Site crest' }, ...classNames.map((name) => ({ value: name, label: name }))]
function initialFields({ profile }: Showcase): PlayerFields {
  if (!profile) return { handle: '', bio: '', channel: '', className: '' }
  const { handle, bio, channel, className } = profile
  return { handle, bio, channel, className }
}

export function PlayerSettings() {
  const profile = useProfile()
  const [login, setLogin] = useState(false)
  const [account, setAccount] = useState<Showcase>()
  const [failure, setFailure] = useState('')
  const [refresh, request] = useState(0)
  const reload = () => request((n) => n + 1)
  const id = profile?.id
  useEffect(() => {
    if (!id) return
    let active = true
    setFailure('')
    setAccount(undefined)
    api<Showcase>(endpoint)
      .then((result) => {
        if (!active) return
        if (result.userId !== id) {
          setFailure('Your account changed. Reload the page and sign in again.')
          return
        }
        setAccount(result)
      })
      .catch((err) => {
        if (active) setFailure(errorMessage(err))
      })
    return () => {
      active = false
    }
  }, [id, refresh])
  if (!id)
    return (
      <>
        <Empty
          title="Create a public profile"
          description="Choose a profile address and feature your published guides, tier lists, looks and custom spots."
        >
          <Button variant="primary" onClick={() => setLogin(true)}>
            <LogIn size={16} />
            Log in to get started
          </Button>
        </Empty>
        <Auth open={login} onOpenChange={setLogin} />
      </>
    )
  if (failure)
    return (
      <Empty title="Couldn’t load your profile" description={failure}>
        <Button onClick={reload}>Try again</Button>
      </Empty>
    )
  if (!account || account.userId !== id)
    return (
      <div role="status" className="cc-loading">
        <span />
        <span />
        <div className="sr-only">Loading profile…</div>
      </div>
    )
  return <Editor key={account.profile?.revision ?? 'new'} account={account} onSaved={setAccount} reload={reload} />
}

function PostPicker({
  posts,
  choices,
  update,
}: {
  posts: FeaturedPost[]
  choices: FeaturedPost[]
  update: (rows: FeaturedPost[]) => void
}) {
  const [query, search] = useState('')
  const selected = new Set(posts.map((p) => p.id))
  const available = choices.filter(
    (p) => !selected.has(p.id) && p.title.toLowerCase().includes(query.trim().toLowerCase()),
  )
  function move(index: number, offset: number) {
    const next = [...posts]
    const [post] = next.splice(index, 1)
    next.splice(index + offset, 0, post)
    update(next)
  }
  return (
    <section className="pp-options">
      <div className="row pp-tools">
        <h3>Featured posts</h3>
        <span className="muted">
          {posts.length} / {maxFeatured}
        </span>
      </div>
      {!choices.length ? (
        <p className="cc-note">
          Publish a{' '}
          <Link className="cc-inline-link" to="/guides/write">
            guide
          </Link>
          ,{' '}
          <Link className="cc-inline-link" to="/tier-list">
            tier list
          </Link>
          ,{' '}
          <Link className="cc-inline-link" to="/beauty-album/presets">
            look
          </Link>{' '}
          or{' '}
          <Link className="cc-inline-link" to="/grind-tracker/discover?view=library">
            custom spot
          </Link>{' '}
          to feature it here. You can publish a profile without posts.
        </p>
      ) : (
        <>
          <p className="cc-note">
            Select posts to link here. Public edits stay in sync. Removing a post from this list leaves it published.
          </p>
          {choices.length > 6 && (
            <Input
              type="search"
              aria-label="Filter available posts"
              placeholder="Filter available posts"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          <div className="pp-choices">
            {posts.map((post, i) => (
              <div className="row pp-choice" key={post.id}>
                <Check
                  checked
                  label={<PostLabel post={post} />}
                  aria-label={'Feature ' + post.title}
                  onChange={() => update(posts.filter((p) => p.id !== post.id))}
                />
                {posts.length > 1 && (
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={'Move ' + post.title + ' up'}
                      disabled={!i}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={15} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={'Move ' + post.title + ' down'}
                      disabled={i === posts.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={15} />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {available.map((post) => (
              <div className="row pp-choice" key={post.id}>
                <Check
                  checked={false}
                  label={<PostLabel post={post} />}
                  aria-label={'Feature ' + post.title}
                  onChange={() => update([...posts, post])}
                  disabled={posts.length >= maxFeatured}
                />
              </div>
            ))}
            {!!query && !available.length && <p className="cc-note">No more posts match this title.</p>}
          </div>
        </>
      )}
    </section>
  )
}

function Editor({
  account,
  onSaved,
  reload,
}: {
  account: Showcase
  onSaved: (data: Showcase) => void
  reload: () => void
}) {
  const { profile, choices, ids, userId, family } = account
  const [fields, setFields] = useState(() => initialFields(account))
  const [posts, setPosts] = useState(() => ids.flatMap((id) => choices.filter((p) => p.id === id)))
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState<'publish' | 'unpublish'>()
  const [conflict, setConflict] = useState(false)
  const remove = dialog === 'unpublish'
  const path = profile && playerPath(profile.handle)
  const changed =
    !profile ||
    (Object.keys(fields) as (keyof PlayerFields)[]).some((k) => profile[k] !== fields[k]) ||
    posts.length !== ids.length ||
    posts.some((p, i) => p.id !== ids[i])
  function edit(changes: Partial<PlayerFields>) {
    setProblem('')
    setFields((f) => ({ ...f, ...changes }))
  }
  function review(event: FormEvent) {
    event.preventDefault()
    if (saving || !changed) return
    const checked = playerFields.safeParse(fields)
    if (!checked.success) {
      setProblem(checked.error.issues[0].message)
      return
    }
    setProblem('')
    setFields(checked.data)
    setDialog('publish')
  }
  async function save() {
    if (!dialog || saving) return
    setSaving(true)
    const common = { userId, revision: profile?.revision ?? null, confirm: dialog }
    try {
      const data = await json<Showcase>(
        endpoint,
        remove
          ? common
          : {
              ...common,
              ...fields,
              family,
              picks: posts.map(({ id, created }) => ({ id, created })),
            },
        remove ? 'DELETE' : 'PUT',
      )
      onSaved(data)
      toast.success(remove ? 'Profile unpublished' : profile ? 'Profile updated' : 'Profile published')
    } catch (error) {
      setProblem(errorMessage(error))
      setConflict(true)
    } finally {
      setDialog(undefined)
      setSaving(false)
    }
  }
  return (
    <div className="pp-editor">
      <form className="panel stack pp-form" onSubmit={review}>
        <div className="stack pp-intro">
          <h2>{profile ? 'Edit public profile' : 'Create a public profile'}</h2>
          <p className="cc-note">
            Anyone can see your current family name, the details below and links to selected posts. Private saves and
            shared links stay separate.
          </p>
        </div>
        <div className="pp-address">
          <Input
            label="Profile address"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            maxLength={30}
            placeholder="morning-star"
            value={fields.handle}
            onChange={(e) => edit({ handle: e.target.value.toLowerCase() })}
          />
          <small className="muted">
            {location.host}/player/{fields.handle.trim() || 'your-address'}
          </small>
        </div>
        <Select
          label="Class portrait"
          value={fields.className}
          onChange={(className) => edit({ className })}
          options={portraits}
        />
        <Input
          label="Introduction (optional)"
          maxLength={240}
          placeholder="What do you enjoy in Black Desert?"
          value={fields.bio}
          onChange={(e) => edit({ bio: e.target.value })}
        />
        <Input
          label="Creator channel (optional)"
          placeholder="Direct Twitch, YouTube or CHZZK link"
          value={fields.channel}
          maxLength={200}
          onChange={(e) => edit({ channel: e.target.value })}
        />
        <PostPicker choices={choices} posts={posts} update={setPosts} />
        {problem && (
          <p role="alert" className="cc-error">
            {problem}
          </p>
        )}
        <div className="row">
          <Button type="submit" disabled={!changed || saving} variant="primary">
            {profile ? 'Review changes' : 'Review profile'}
          </Button>
          {profile && (
            <Button variant="ghost" onClick={() => setDialog('unpublish')}>
              Unpublish
            </Button>
          )}
          {conflict && <Button onClick={reload}>Discard edits and reload</Button>}
        </div>
      </form>
      <aside className="stack pp-draft" aria-label="Profile preview">
        <div className="row pp-tools">
          <h3 className="row">
            <Eye size={16} />
            Preview
          </h3>
          {path && (
            <div className="row">
              <Button size="sm" onClick={() => void copyText(location.origin + path, 'Profile link copied')}>
                <Copy size={14} />
                Copy link
              </Button>
              <Button asChild size="sm">
                <Link to={path}>
                  View live <ExternalLink size={14} />
                </Link>
              </Button>
            </div>
          )}
        </div>
        <PlayerCard family={family} fields={fields} posts={posts} preview />
        <p className="cc-note">
          {profile ? 'Visitors see the published version until you confirm changes.' : 'Only you can see this preview.'}{' '}
          New posts are never added automatically.
        </p>
      </aside>
      {dialog && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !saving) setDialog(undefined)
          }}
          title={remove ? 'Unpublish your profile?' : profile ? 'Review public changes' : 'Review public profile'}
          description={
            remove
              ? 'This removes the profile and releases the address. Your posts remain public.'
              : 'Anyone can visit this address. Selected posts link back to this page.'
          }
          className="pp-modal"
        >
          <div className="stack">
            <strong className="pp-url">{location.origin + playerPath(remove ? profile!.handle : fields.handle)}</strong>
            {!remove && (
              <>
                {profile && profile.handle !== fields.handle && (
                  <p className="cc-note">Your old address will be available for someone else to claim.</p>
                )}
                <PlayerCard family={family} fields={fields} posts={posts} preview />
              </>
            )}
            <div className="row cc-actions-end">
              <Button disabled={saving} onClick={() => setDialog(undefined)}>
                Cancel
              </Button>
              <Button loading={saving} variant={remove ? 'danger' : 'primary'} onClick={save}>
                {remove ? 'Unpublish profile' : profile ? 'Publish changes' : 'Publish profile'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
