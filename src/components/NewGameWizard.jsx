import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useGame } from '../context/GameContext.jsx'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'

export default function NewGameWizard({ onDone, onCancel }) {
  const { user } = useAuth()
  const { startNewGame, activeGame, setActiveGame } = useGame()
  const [step, setStep] = useState('resume') // resume | count | players | nickname
  const [count, setCount] = useState(4)
  const [names, setNames] = useState(['','','',''])
  const [masterPlayers, setMasterPlayers] = useState([])
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    supabase.from('players').select('*').eq('owner_id', user.id).then(({ data }) => {
      setMasterPlayers(data || [])
    })
  }, [user])

  useEffect(() => {
    if (!user) { setStep('count'); return }
    // For users: if there's an active game, ask to resume.
    if (activeGame && activeGame.status === 'active') setStep('resume')
    else setStep('count')
  }, [user, activeGame])

  const setCountAndExpand = (n) => {
    setCount(n)
    setNames(prev => {
      const arr = [...prev]
      while (arr.length < n) arr.push('')
      arr.length = n
      return arr
    })
  }

  const setName = (i, v) => setNames(prev => prev.map((x, idx) => idx === i ? v : x))

  const handleStart = async () => {
    setErr(''); setBusy(true)
    try {
      const players = names.map((n, i) => {
        const match = masterPlayers.find(p => p.name.toLowerCase() === n.trim().toLowerCase())
        return { name: n.trim() || `Player ${i+1}`, id: match?.id }
      })
      // Save any brand-new names to master roster (logged-in only)
      if (user && isSupabaseConfigured) {
        const toAdd = players.filter(p => !p.id && p.name).map(p => ({ owner_id: user.id, name: p.name }))
        if (toAdd.length) {
          const { data } = await supabase.from('players').insert(toAdd).select()
          ;(data || []).forEach(row => {
            const target = players.find(p => p.name === row.name && !p.id)
            if (target) target.id = row.id
          })
        }
      }
      await startNewGame({ nickname, players })
      onDone()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wizard">
      <header className="wizard-head">
        <h2>New Game</h2>
        <button className="link" onClick={onCancel}>Cancel</button>
      </header>

      {step === 'resume' && activeGame && (
        <div className="panel">
          <h3>You have an active game</h3>
          <div className="active-game-card">
            <div><strong>{activeGame.nickname}</strong></div>
            <div className="code">Code: <b>{activeGame.code}</b></div>
            <div className="muted">{activeGame.players.length} players · {activeGame.rounds.length} rounds played</div>
          </div>
          <div className="row">
            <button className="primary" onClick={onDone}>Continue this game</button>
            <button className="ghost" onClick={() => setStep('count')}>Start fresh</button>
          </div>
        </div>
      )}

      {step === 'count' && (
        <div className="panel">
          <h3>How many players?</h3>
          <div className="count-pills">
            {[2,3,4,5,6,7,8].map(n => (
              <button key={n} className={`pill ${count === n ? 'on' : ''}`} onClick={() => setCountAndExpand(n)}>{n}</button>
            ))}
          </div>
          <button className="primary" onClick={() => setStep('players')}>Next</button>
        </div>
      )}

      {step === 'players' && (
        <div className="panel">
          <h3>Player names</h3>
          <p className="hint">{user ? 'Pick from your roster or type a new name.' : 'Enter each player\'s name.'}</p>
          {names.map((n, i) => (
            <label key={i}>Player {i+1}
              <input
                list={user ? 'master-players' : undefined}
                value={n}
                onChange={e => setName(i, e.target.value)}
                placeholder={`Player ${i+1}`}
              />
            </label>
          ))}
          {user && (
            <datalist id="master-players">
              {masterPlayers.map(p => <option key={p.id} value={p.name} />)}
            </datalist>
          )}
          <div className="row">
            <button className="ghost" onClick={() => setStep('count')}>← Back</button>
            <button className="primary" onClick={() => setStep('nickname')}>Next</button>
          </div>
        </div>
      )}

      {step === 'nickname' && (
        <div className="panel">
          <h3>Name this game</h3>
          <p className="hint">Optional. Leave blank to auto-name with date/time.</p>
          <label>Nickname
            <input value={nickname} onChange={e => setNickname(e.target.value)} placeholder="e.g. Ooty 25-Oct 7:30pm" />
          </label>
          {err && <p className="err">{err}</p>}
          <div className="row">
            <button className="ghost" onClick={() => setStep('players')}>← Back</button>
            <button className="primary" disabled={busy} onClick={handleStart}>{busy ? 'Creating…' : 'Start game'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
