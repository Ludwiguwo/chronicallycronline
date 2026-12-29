import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ArrowDown, ArrowUp, BookOpen, Check, ChevronLeft, Eye, FilePenLine, Plus, Send, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Auth } from './Auth'
import { Button, Input, Modal, PageTitle, Select } from './ui'
import { FilterInput } from './FilterInput'
import { guideLink, wiki, type Guide } from '@/data/guides'
import { covers, playerGuide, readingTime, relatedTools, savedGuideDraft, topics } from '@/data/guide-model.mjs'
import { pageFor } from '@/data/tools'
import { type Manuscript } from '@/lib/playerGuides'
import { art } from '@/lib/feeds'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { errorMessage, json } from '@/lib/api'

const firstDraft: Manuscript = {
  title: '',
  summary: '',
  art: 'adventure',
  topic: 'Getting Started',
  tool: '',
  sources: [],
  sections: [['', '']],
}
const toolChoices = [
  { value: '', label: 'No shortcut' },
  ...relatedTools.map((path) => ({ value: path, label: pageFor(path)?.name ?? path })),
]
const topicChoices = topics.map((topic) => ({ value: topic, label: topic }))
type SavedDraft = z.infer<typeof savedGuideDraft>

function WikiPicker({ selected, onChange }: { selected: number[]; onChange: (numbers: number[]) => void }) {
  const [query, search] = useState('')
  const terms = query.toLowerCase().trim().split(/\s+/)
  const results = wiki
    .filter(
      (item) =>
        !selected.includes(item.id) && terms.every((t) => (item.name + ' ' + item.topic).toLowerCase().includes(t)),
    )
    .slice(0, 6)
  return (
    <section className="gl-wiki-picker stack">
      <h2>
        <BookOpen size={16} />
        Wiki references <small>{selected.length}/5</small>
      </h2>
      {selected.map((n) => (
        <div className="gl-reference" key={n}>
          {wiki.find((w) => w.id === n)?.name}
          <Button
            variant="ghost"
            size="icon"
            aria-label={'Remove ' + wiki.find((w) => w.id === n)?.name}
            onClick={() => onChange(selected.filter((i) => i !== n))}
          >
            <X size={14} />
          </Button>
        </div>
      ))}
      {selected.length < 5 && (
        <FilterInput
          label="Search official references"
          placeholder="Find a wiki article"
          value={query}
          onChange={search}
        />
      )}
      {query.trim() && selected.length < 5 && (
        <div className="gl-wiki-results">
          {results.map((item) => (
            <Button
              variant="ghost"
              key={item.id}
              onClick={() => {
                onChange([...selected, item.id])
                search('')
              }}
            >
              <Plus size={14} />
              {item.name}
            </Button>
          ))}
          {!results.length && <p className="muted">No matching references</p>}
        </div>
      )}
    </section>
  )
}

export function GuideEditor({
  original,
  renderPreview,
}: {
  original?: Guide
  renderPreview: (guide: Guide) => ReactNode
}) {
  const navigate = useNavigate()
  const profile = useProfile()
  const region = useRegion()
  const [saved, save] = useSaved<SavedDraft>(original ? 'guides.draft.' + original.slug : 'guides.draft', null)
  const [preview, setPreview] = useState(false)
  const [login, setLogin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<'publish' | 'discard' | 'replace' | number | null>(null)
  const [error, setError] = useState('')
  const validated = savedGuideDraft.safeParse(saved)
  const retained = validated.success ? validated.data : null
  const base = retained?.base ?? original?.updated ?? 0
  const changed = !!original && base !== original.updated
  function fromArticle(g: Guide): Manuscript {
    const { title, summary, art, topic, tool, sources, sections } = g
    return { title, summary, art, topic, tool, sources, sections }
  }
  const draft = retained?.data ?? (original ? fromArticle(original) : firstDraft)
  const { title, summary, art: cover, sections, sources, topic, tool } = draft
  const wordCount = sections.flat().join(' ').split(/\s+/).filter(Boolean).length
  const minutes = readingTime(sections)
  function update(change: Partial<Manuscript>) {
    save({ base, data: { ...draft, ...change } })
    setError('')
  }
  function move(i: number, by: number) {
    const list = sections.slice()
    list.splice(i + by, 0, ...list.splice(i, 1))
    update({ sections: list })
  }
  function editSection(i: number, part: 0 | 1, text: string) {
    const list = sections.slice()
    list[i] = [...list[i]]
    list[i][part] = text
    update({ sections: list })
  }
  function editPreview(value: boolean) {
    setPreview(value)
    window.scrollTo(0, 0)
  }
  function review() {
    if (!profile) {
      setLogin(true)
      return
    }
    const check = playerGuide.safeParse(draft)
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? 'Check the text in each section.')
      editPreview(false)
      return
    }
    setConfirm(changed ? 'replace' : 'publish')
  }
  async function publish() {
    if (!profile || busy) return
    setBusy(true)
    try {
      const path = '/api/board/guides' + (original ? '/' + original.slug : '')
      const result = await json<{ id: string }>(
        path,
        { data: draft, region, base: original?.updated ?? 0 },
        original ? 'PUT' : 'POST',
      )
      save(null)
      toast.success(original ? 'Guide updated' : 'Guide published')
      navigate(guideLink(result.id), { replace: true })
    } catch (e) {
      setConfirm(null)
      setError(errorMessage(e))
      editPreview(false)
    } finally {
      setBusy(false)
    }
  }
  const action = original ? 'Publish changes' : 'Publish guide'
  return (
    <div className="gl-composer">
      <Link to={original ? guideLink(original.slug) : '/guides'} className="cc-more-link gl-return">
        <ChevronLeft size={16} />
        {original ? 'Published guide' : 'All guides'}
      </Link>
      <PageTitle
        title={preview ? 'Guide preview' : original ? 'Edit your guide' : 'Write a guide'}
        description={
          preview
            ? 'Only you can see this draft.'
            : profile
              ? 'Drafts save automatically to your account.'
              : 'Drafts save in this browser. Sign in to publish.'
        }
      >
        {retained && !preview && (
          <Button variant="ghost" onClick={() => setConfirm('discard')}>
            Discard draft
          </Button>
        )}
        <Button onClick={() => editPreview(!preview)}>
          {preview ? (
            <>
              <FilePenLine size={16} />
              Back to editor
            </>
          ) : (
            <>
              <Eye size={16} />
              Preview
            </>
          )}
        </Button>
        <Button variant="primary" onClick={review}>
          <Send size={15} />
          {profile ? action : 'Log in to publish'}
        </Button>
      </PageTitle>
      {error && (
        <p className="gl-editor-error cc-error" role="alert">
          {error}
        </p>
      )}
      {changed && (
        <div className="gl-stale row">
          The published guide has changed since this draft was started.
          <Button size="sm" asChild>
            <Link target="_blank" rel="noopener" to={guideLink(original.slug)}>
              Compare latest version
            </Link>
          </Button>
        </div>
      )}
      {preview ? (
        renderPreview({
          ...draft,
          slug: original?.slug ?? 'preview',
          title: title || 'Untitled guide',
          summary: summary || 'Your guide summary',
          minutes,
          region,
          author: profile?.name ?? 'Guest',
          sections: sections.map(([h, p], i) => [h || 'Section ' + (i + 1), p || 'Your explanation will appear here.']),
        })
      ) : (
        <div className="gl-write">
          <div className="stack">
            <div className="gl-paper stack">
              <Input
                label="Guide title"
                value={title}
                onChange={(e) => update({ title: e.target.value })}
                placeholder="What will players learn?"
                maxLength={95}
                className="gl-name"
              />
              <label className="ui-field">
                <span>Summary</span>
                <textarea
                  rows={3}
                  className="ui-input"
                  value={summary}
                  onChange={(e) => update({ summary: e.target.value })}
                  maxLength={300}
                  placeholder="Who is this for and what do they need?"
                />
              </label>
            </div>
            {sections.map(([heading, text], i) => (
              <section className="gl-paper stack" key={i}>
                <div className="cc-form-row">
                  <h2>Section {i + 1}</h2>
                  <div className="row">
                    <Button
                      size="icon"
                      aria-label={'Move section ' + (i + 1) + ' up'}
                      onClick={() => move(i, -1)}
                      disabled={!i}
                    >
                      <ArrowUp size={16} />
                    </Button>
                    <Button
                      size="icon"
                      aria-label={'Move section ' + (i + 1) + ' down'}
                      onClick={() => move(i, 1)}
                      disabled={i === sections.length - 1}
                    >
                      <ArrowDown size={16} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={'Remove section ' + (i + 1)}
                      disabled={sections.length === 1}
                      onClick={() => setConfirm(i)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
                <Input
                  aria-label={'Heading ' + (i + 1)}
                  value={heading}
                  onChange={(e) => editSection(i, 0, e.target.value)}
                  placeholder="Section heading"
                  maxLength={100}
                />
                <textarea
                  className="ui-input"
                  aria-label={'Section ' + (i + 1) + ' text'}
                  rows={8}
                  maxLength={4000}
                  value={text}
                  placeholder="Explain what to do, one step at a time…"
                  onChange={(e) => editSection(i, 1, e.target.value)}
                />
                <small className="muted">{text.length.toLocaleString('en-US')} / 4,000 characters</small>
              </section>
            ))}
            <div className="cc-form-row">
              <Button onClick={() => update({ sections: [...sections, ['', '']] })} disabled={sections.length >= 12}>
                <Plus size={15} />
                Add section
              </Button>
              <small className="muted">
                {wordCount} {wordCount === 1 ? 'word' : 'words'} · {minutes} min read
              </small>
            </div>
          </div>
          <aside className="stack">
            <section className="gl-paper stack">
              <h2>Cover art</h2>
              <div className="gl-covers">
                {covers.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={'Use ' + name + ' cover'}
                    aria-pressed={name === cover}
                    onClick={() => update({ art: name })}
                  >
                    <img src={art(name)} alt="" />
                    {cover === name && <Check size={18} />}
                  </button>
                ))}
              </div>
              <Select
                label="Topic"
                value={topic}
                onChange={(value) => update({ topic: value })}
                options={topicChoices}
              />
              <Select
                label="Related tool"
                value={tool}
                onChange={(value) => update({ tool: value })}
                options={toolChoices}
              />
            </section>
            <div className="gl-paper">
              <WikiPicker selected={sources} onChange={(value) => update({ sources: value })} />
            </div>
          </aside>
        </div>
      )}
      <Auth open={login} onOpenChange={setLogin} />
      <Modal
        open={confirm !== null}
        onOpenChange={(v) => {
          if (!v && !busy) setConfirm(null)
        }}
        title={
          typeof confirm === 'number'
            ? 'Remove this section?'
            : confirm === 'discard'
              ? 'Discard your draft?'
              : confirm === 'replace'
                ? 'Replace newer changes?'
                : action + '?'
        }
        description={
          typeof confirm === 'number'
            ? 'This removes the section’s heading and text from your draft.'
            : confirm === 'discard'
              ? 'Your unpublished changes will be lost.'
              : (confirm === 'replace' ? 'This will replace the newer version. ' : '') +
                'Everyone on ChronicallyCronline will be able to read “' +
                title +
                '” under the name ' +
                profile?.name +
                ' · ' +
                region +
                '. Only share work you have permission to publish.'
        }
      >
        <div className="row cc-actions-end">
          <Button disabled={busy} onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          {typeof confirm === 'number' ? (
            <Button
              variant="danger"
              onClick={() => {
                update({ sections: sections.filter((_, i) => i !== confirm) })
                setConfirm(null)
              }}
            >
              Remove section
            </Button>
          ) : confirm === 'discard' ? (
            <Button
              variant="danger"
              onClick={() => {
                save(null)
                setError('')
                setConfirm(null)
              }}
            >
              Discard draft
            </Button>
          ) : (
            <Button variant={confirm === 'replace' ? 'danger' : 'primary'} loading={busy} onClick={publish}>
              {confirm === 'replace' ? 'Replace guide' : action}
            </Button>
          )}
        </div>
      </Modal>
    </div>
  )
}
