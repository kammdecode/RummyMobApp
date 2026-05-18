import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useGame } from '../context/GameContext.jsx'
import NewGameWizard from '../components/NewGameWizard.jsx'

export default function Landing() {
  const { user, configured, signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth()
  const { joinByCode } = useGame()
  const nav = useNavigate()
  const [mode, setMode] = useState(null) // 'signin' | 'guest' | 'join' | null
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [showWizard, setShowWizard] = useState(false)
  const [wizardOwner, setWizardOwner] = useState('guest') // 'guest' | 'user'

  const handleAuth = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      if (isSignUp) await signUpWithEmail(email, password, displayName)
      else await signInWithEmail(email, password)
      setShowWizard(true)
      setWizardOwner('user')
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      await joinByCode(joinCode)
      nav('/dashboard')
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (showWizard) {
    return <NewGameWizard onDone={() => nav('/dashboard')} onCancel={() => setShowWizard(false)} />
  }

  return (
    <div className="landing">
      <header className="landing-hero">
        <div className="logo-badge">🃏</div>
        <h1>Rummy Scorer</h1>
        <p>Track scores. Crown winners. Keep the legends.</p>
      </header>

      {!configured && (
        <div className="banner">
          ⚠️ Supabase not configured. Copy <code>.env.example</code> to <code>.env</code> and fill in your project keys to enable sign-in and saved games. Guest mode works offline.
        </div>
      )}

      {mode === null && (
        <div className="cards">
          <button className="big-card grad-1" onClick={() => setMode('signin')} disabled={!configured}>
            <div className="big-card-icon">🔐</div>
            <div className="big-card-title">Sign In & Start</div>
            <div className="big-card-sub">Save games, players & history</div>
          </button>
          <button className="big-card grad-2" onClick={() => { setShowWizard(true); setWizardOwner('guest') }}>
            <div className="big-card-icon">🎯</div>
            <div className="big-card-title">Start as Guest</div>
            <div className="big-card-sub">Quick game, no account</div>
          </button>
          <button className="big-card grad-3" onClick={() => setMode('join')}>
            <div className="big-card-icon">🔗</div>
            <div className="big-card-title">Join with Code</div>
            <div className="big-card-sub">Enter a 5-digit game code</div>
          </button>
        </div>
      )}

      {mode === 'signin' && (
        <form className="panel" onSubmit={handleAuth}>
          <h2>{isSignUp ? 'Create account' : 'Sign in'}</h2>
          {isSignUp && (
            <label>Display name
              <input value={displayName} onChange={e => setDisplayName(e.target.value)} required />
            </label>
          )}
          <label>Email
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </label>
          <label>Password
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
          </label>
          {err && <p className="err">{err}</p>}
          <button className="primary" disabled={busy} type="submit">{busy ? '...' : (isSignUp ? 'Sign up' : 'Sign in')}</button>
          <button type="button" className="ghost" onClick={async () => { try { await signInWithGoogle() } catch (e) { setErr(e.message) } }}>
            Continue with Google
          </button>
          <div className="row-between">
            <button type="button" className="link" onClick={() => setIsSignUp(!isSignUp)}>
              {isSignUp ? 'Have an account? Sign in' : 'New here? Sign up'}
            </button>
            <button type="button" className="link" onClick={() => setMode(null)}>← Back</button>
          </div>
        </form>
      )}

      {mode === 'join' && (
        <form className="panel" onSubmit={handleJoin}>
          <h2>Join a game</h2>
          <p className="hint">Please check with your Game Leader for the game code.</p>
          <label>Game code
            <input
              inputMode="numeric"
              maxLength={5}
              pattern="\d{5}"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.replace(/\D/g,'').slice(0,5))}
              required
            />
          </label>
          {err && <p className="err">{err}</p>}
          <button className="primary" disabled={busy} type="submit">{busy ? '...' : 'Join'}</button>
          <button type="button" className="link" onClick={() => setMode(null)}>← Back</button>
        </form>
      )}
    </div>
  )
}
