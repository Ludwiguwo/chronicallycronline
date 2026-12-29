import { useState, type FormEvent } from 'react'
import { Check, CloudCheck, LogIn, UserPlus } from 'lucide-react'
import { FaDiscord } from 'react-icons/fa6'
import { toast } from 'sonner'
import { Modal, Button, Input, Check as Checkbox } from './ui'
import { authenticate, useAuth } from '@/lib/state'
import { errorMessage } from '@/lib/api'

export function Auth({ open, onOpenChange }: { open: boolean; onOpenChange: (value: boolean) => void }) {
  const [signup, setSignup] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const [merge, setMerge] = useState(true)
  const discord = useAuth((state) => state.discord)
  function changeMode() {
    setFailure('')
    setSignup((v) => !v)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setFailure('')
    setPending(true)
    try {
      await authenticate(signup ? 'register' : 'login', String(form.get('name')), String(form.get('password')), merge)
      onOpenChange(false)
      toast.success(signup ? 'Your account is ready.' : 'Signed in.')
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setPending(false)
    }
  }
  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!pending) {
          setFailure('')
          onOpenChange(v)
        }
      }}
      title={signup ? 'Create your account' : 'Log in to ChronicallyCronline'}
      className="cc-auth"
    >
      <div className="cc-auth-prompt">
        <CloudCheck size={18} />
        Sync your builds, sessions and alerts across devices.
      </div>
      {discord && (
        <>
          <Button asChild className="cc-discord">
            <a href="/api/auth/discord">
              <FaDiscord size={19} />
              Continue with Discord
            </a>
          </Button>
          <div className="cc-alternate">or</div>
        </>
      )}
      <form className="stack" onSubmit={submit}>
        <Input
          label="Family name"
          name="name"
          autoComplete="username"
          required
          minLength={2}
          maxLength={32}
          placeholder="Your site username"
        />
        <Input
          label="Password"
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={256}
          placeholder={signup ? 'At least 10 characters' : 'Enter your password'}
          autoComplete={signup ? 'new-password' : 'current-password'}
        />
        <Checkbox label="Copy guest data for tools without a cloud save" checked={merge} onChange={setMerge} />
        <p className="cc-auth-help">
          Use a separate site password. Keep your Pearl Abyss and Garmoth passwords private.
        </p>
        {failure && (
          <p className="cc-error" role="alert">
            {failure}
          </p>
        )}
        <Button type="submit" variant="primary" loading={pending}>
          {signup ? <Check size={16} /> : <LogIn size={16} />}
          {signup ? 'Create account' : 'Log in'}
        </Button>
        <Button onClick={changeMode} variant="ghost" disabled={pending}>
          {signup ? (
            'Already registered? Log in'
          ) : (
            <>
              <UserPlus size={16} />
              Create a free account
            </>
          )}
        </Button>
      </form>
    </Modal>
  )
}
