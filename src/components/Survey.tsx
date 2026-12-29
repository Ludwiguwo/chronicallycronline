import { useEffect, useState } from 'react'
import { Progress, RadioGroup } from 'radix-ui'
import { Check, ChartNoAxesColumn, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage, json } from '@/lib/api'
import { useProfile } from '@/lib/state'
import { Button } from './ui'
import { Auth } from './Auth'
import '@/styles/survey.css'

type SurveyData = {
  id: string
  question: string
  choices: { id: string; label: string; votes: number }[]
  mine: string | null
}
function Question({ userId }: { userId?: string }) {
  const [poll, setPoll] = useState<SurveyData>()
  const [error, warn] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, send] = useState(false)
  const [revision, reload] = useState(0)
  const [login, show] = useState(false)
  const [selected, select] = useState('')
  const [results, view] = useState(!userId)
  useEffect(() => {
    const abort = new AbortController()
    setLoading(true)
    warn('')
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(12000)])
    api<SurveyData>('/api/survey', { signal })
      .then((data) => {
        if (abort.signal.aborted) return
        setPoll(data)
        select(data.mine ?? '')
        view(!!data.mine || !userId)
      })
      .catch((error) => {
        if (!abort.signal.aborted) warn(errorMessage(error))
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false)
      })
    return () => abort.abort()
  }, [revision, userId])
  async function vote(remove = false) {
    if (!poll || !userId || sending || loading) return
    send(true)
    try {
      const next = await json<SurveyData>(
        '/api/survey/' + poll.id,
        { userId, choice: remove ? undefined : selected },
        remove ? 'DELETE' : 'PUT',
      )
      setPoll(next)
      select(next.mine ?? '')
      view(!remove)
      toast.success(remove ? 'Vote removed' : 'Vote saved')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      send(false)
    }
  }
  const total = poll?.choices.reduce((sum, c) => sum + c.votes, 0) ?? 0
  const busy = loading || sending
  return (
    <section className="panel cc-survey" aria-label="Community poll" id="community-survey">
      <div className="cc-poll-intro">
        <div className="row">
          <ChartNoAxesColumn size={18} />
          Community poll
          <Button
            size="icon"
            variant="ghost"
            aria-label="Refresh poll"
            disabled={busy}
            onClick={() => reload((v) => v + 1)}
          >
            <RefreshCw size={14} />
          </Button>
        </div>
        {poll && (
          <>
            <h2>{poll.question}</h2>
            <p className="cc-note">
              All PC regions · {total.toLocaleString()} {total === 1 ? 'vote' : 'votes'}
            </p>
            <p className="cc-note">
              One response per account. Only totals are public. Change or remove your vote at any time.
            </p>
          </>
        )}
        {error && (
          <p role="status" className="cc-note">
            Poll unavailable. {error}
          </p>
        )}
        {loading && !poll && (
          <p role="status" className="cc-note">
            Loading the poll…
          </p>
        )}
      </div>
      {poll && (
        <div className="cc-poll-options">
          {results ? (
            <ul>
              {poll.choices.map((c) => {
                const percent = total ? (c.votes * 100) / total : 0
                return (
                  <li key={c.id}>
                    <span>
                      {c.label}
                      {c.id === poll.mine && <Check size={15} aria-label="Your vote" />}
                    </span>
                    <Progress.Root className="cc-result-track" aria-label={c.label} value={percent}>
                      <Progress.Indicator style={{ width: percent + '%' }} />
                    </Progress.Root>
                    <small>
                      {c.votes.toLocaleString()} · {Math.round(percent)}%
                    </small>
                  </li>
                )
              })}
            </ul>
          ) : (
            <RadioGroup.Root
              className="cc-poll-radio"
              value={selected}
              onValueChange={select}
              aria-label={poll.question}
              disabled={busy}
            >
              {poll.choices.map((choice) => (
                <label key={choice.id}>
                  <RadioGroup.Item value={choice.id}>
                    <RadioGroup.Indicator />
                  </RadioGroup.Item>
                  {choice.label}
                </label>
              ))}
            </RadioGroup.Root>
          )}
          <div className="row">
            {!userId ? (
              <Button onClick={() => show(true)}>Log in to vote</Button>
            ) : results ? (
              <>
                <Button disabled={busy} onClick={() => view(false)}>
                  {poll.mine ? 'Change vote' : 'Vote'}
                </Button>
                {poll.mine && (
                  <Button disabled={busy} variant="ghost" onClick={() => void vote(true)}>
                    Remove vote
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  disabled={busy || !selected || selected === poll.mine}
                  variant="primary"
                  onClick={() => void vote()}
                >
                  {poll.mine ? 'Save vote' : 'Submit vote'}
                </Button>
                <Button
                  disabled={busy}
                  variant="ghost"
                  onClick={() => {
                    view(true)
                    select(poll.mine ?? '')
                  }}
                >
                  View results
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <Auth open={login} onOpenChange={show} />
    </section>
  )
}

export function Survey() {
  const profile = useProfile()
  return <Question key={profile?.id ?? 'guest'} userId={profile?.id} />
}
