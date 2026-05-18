import { useEffect, useState } from 'react'
import { useGame } from '../context/GameContext.jsx'

const QUICK = [
  { key: 'pack', label: 'Pack', sub: '20 pts', value: 20 },
  { key: 'middle', label: 'Middle Pack', sub: '40 pts', value: 40 },
  { key: 'full', label: 'Full', sub: '80 pts', value: 80 },
  { key: 'winner', label: 'Winner', sub: '0 pts', value: 0, isWinner: true }
]

export default function AddScoreModal({ game, editingRound, onClose }) {
  const { addRound, editRound } = useGame()
  const eligible = game.players.filter(p => !p.eliminated || (editingRound && editingRound.scores[p.id]))
  const [selected, setSelected] = useState(eligible[0]?.id || null)
  const [scores, setScores] = useState(() => {
    const init = {}
    eligible.forEach(p => {
      const ex = editingRound?.scores?.[p.id]
      init[p.id] = ex ? { score: ex.score, isWinner: ex.isWinner } : { score: '', isWinner: false }
    })
    return init
  })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const winnerCount = Object.values(scores).filter(s => s.isWinner).length

  const applyQuick = (q) => {
    if (!selected) return
    setScores(prev => {
      const next = { ...prev }
      // If this is "Winner", clear any prior winner from other players (exactly one winner per round).
      if (q.isWinner) {
        Object.keys(next).forEach(pid => {
          if (pid !== selected && next[pid].isWinner) next[pid] = { ...next[pid], isWinner: false }
        })
      }
      next[selected] = { score: q.value, isWinner: !!q.isWinner }
      return next
    })
    // Auto-advance to next player tile
    const idx = eligible.findIndex(p => p.id === selected)
    if (idx >= 0 && idx < eligible.length - 1) setSelected(eligible[idx + 1].id)
  }

  const setManual = (pid, raw) => {
    const n = raw === '' ? '' : Math.max(0, Math.min(999, parseInt(raw, 10) || 0))
    setScores(prev => ({ ...prev, [pid]: { score: n, isWinner: n === 0 ? prev[pid]?.isWinner : false } }))
  }

  const toggleWinner = (pid) => {
    setScores(prev => {
      const next = { ...prev }
      const turningOn = !next[pid].isWinner
      if (turningOn) {
        Object.keys(next).forEach(k => next[k] = { ...next[k], isWinner: false })
        next[pid] = { score: 0, isWinner: true }
      } else {
        next[pid] = { ...next[pid], isWinner: false }
      }
      return next
    })
  }

  const handleSave = async () => {
    setErr('')
    // Validate every eligible player has a number entered
    const missing = eligible.find(p => scores[p.id].score === '' || scores[p.id].score === null || scores[p.id].score === undefined)
    if (missing) { setErr(`Enter a score for ${missing.name}`); return }
    if (winnerCount > 1) { setErr('Only one winner per round'); return }
    if (winnerCount === 0 && !confirm('No winner declared for this round. Save anyway?')) return

    setBusy(true)
    try {
      const payload = Object.fromEntries(eligible.map(p => [p.id, { score: Number(scores[p.id].score), isWinner: !!scores[p.id].isWinner }]))
      if (editingRound) await editRound(editingRound.id, payload)
      else await addRound(payload)
      onClose()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <header className="modal-head">
          <h3>{editingRound ? `Edit Game ${editingRound.roundNo}` : `Add Game ${(game.rounds.at(-1)?.roundNo ?? 0) + 1}`}</h3>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </header>

        <div className="player-tiles">
          {eligible.map(p => (
            <button
              key={p.id}
              className={`ptile ${selected === p.id ? 'sel' : ''} ${scores[p.id].isWinner ? 'is-winner' : ''}`}
              onClick={() => setSelected(p.id)}
            >
              <div className="ptile-name">{p.name}</div>
              <input
                className="ptile-input"
                inputMode="numeric"
                value={scores[p.id].score}
                onChange={e => setManual(p.id, e.target.value)}
                onClick={e => e.stopPropagation()}
                placeholder="0"
              />
              <button
                className={`mini ${scores[p.id].isWinner ? 'on' : ''}`}
                onClick={e => { e.stopPropagation(); toggleWinner(p.id) }}
              >👑 Winner</button>
            </button>
          ))}
        </div>

        <div className="quick-bar">
          {QUICK.map(q => (
            <button key={q.key} className={`quick q-${q.key}`} onClick={() => applyQuick(q)} disabled={!selected}>
              <div className="q-label">{q.label}</div>
              <div className="q-sub">{q.sub}</div>
            </button>
          ))}
        </div>

        {err && <p className="err">{err}</p>}

        <div className="row right">
          <button className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" onClick={handleSave} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  )
}
