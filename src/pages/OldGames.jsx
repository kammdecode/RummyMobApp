import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useGame, computeTotals } from '../context/GameContext.jsx'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'

export default function OldGames() {
  const { user } = useAuth()
  const { fetchGame } = useGame()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    if (!user || !isSupabaseConfigured) { setLoading(false); return }
    ;(async () => {
      const { data } = await supabase
        .from('games')
        .select('*')
        .eq('owner_id', user.id)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
      const items = []
      for (const g of (data || [])) {
        const full = await fetchGame(g.id)
        const totals = computeTotals(full)
        const minScore = Math.min(...Object.values(totals).map(v => v ?? Infinity))
        const winner = full.players.find(p => (totals[p.id] || 0) === minScore)
        items.push({ ...full, totals, winner })
      }
      setList(items)
      setLoading(false)
    })()
  }, [user])

  if (loading) return <div className="empty"><p>Loading…</p></div>

  if (selected) return <ReadOnlyGame game={selected} onBack={() => setSelected(null)} />

  if (!list.length) {
    return <div className="empty"><h2>No past games yet</h2><p>Completed games will show up here.</p></div>
  }

  return (
    <div className="old-games">
      <h2>Past Games</h2>
      <div className="og-list">
        {list.map(g => (
          <button key={g.id} className="og-row" onClick={() => setSelected(g)}>
            <div>
              <div className="og-name">{g.nickname}</div>
              <div className="og-code">Code: {g.code}</div>
            </div>
            <div className="og-winner">
              <div className="muted">Winner</div>
              <div><b>{g.winner?.name || '—'}</b></div>
              <div>{g.totals[g.winner?.id] ?? '—'} pts</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function ReadOnlyGame({ game, onBack }) {
  const totals = computeTotals(game)
  const minScore = Math.min(...Object.values(totals).map(v => v ?? Infinity))
  return (
    <div className="dashboard">
      <header className="game-header">
        <div>
          <h1>{game.nickname}</h1>
          <div className="code-pill">Code: <b>{game.code}</b></div>
        </div>
        <button className="ghost-sm" onClick={onBack}>← Back</button>
      </header>
      <section className="score-sheet">
        <div className="ss-wrap">
          <table className={`ss-table rounds-${game.rounds.length <= 6 ? 'sm' : game.rounds.length <= 12 ? 'md' : 'lg'}`}>
            <thead>
              <tr>
                <th>Game</th>
                {game.players.map(p => (
                  <th key={p.id} className={(totals[p.id] === minScore) ? 'col-winner' : ''}>
                    {p.name}{totals[p.id] === minScore ? ' 👑' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {game.rounds.map(r => (
                <tr key={r.id}>
                  <td>Game {r.roundNo}</td>
                  {game.players.map(p => {
                    const s = r.scores[p.id]
                    return <td key={p.id} className={s?.isWinner ? 'winner-cell' : ''}>{s ? s.score : '—'}</td>
                  })}
                </tr>
              ))}
              <tr className="total-row">
                <td><b>Total</b></td>
                {game.players.map(p => {
                  const t = totals[p.id] || 0
                  const over = t >= game.threshold
                  const isWinner = t === minScore
                  return <td key={p.id} className={`${over ? 'over' : ''} ${isWinner ? 'winner-total' : ''}`}><b>{t}</b></td>
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
