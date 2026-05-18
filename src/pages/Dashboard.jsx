import { useMemo, useState, useEffect } from 'react'
import { useGame, computeTotals } from '../context/GameContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import AddScoreModal from '../components/AddScoreModal.jsx'
import NewGameWizard from '../components/NewGameWizard.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const { activeGame, finishCurrentGame } = useGame()
  const [showAdd, setShowAdd] = useState(false)
  const [editRound, setEditRound] = useState(null)
  const [showNew, setShowNew] = useState(false)
  const [show24Prompt, setShow24Prompt] = useState(false)

  const totals = useMemo(() => activeGame ? computeTotals(activeGame) : {}, [activeGame])

  useEffect(() => {
    if (!activeGame) return
    const ageMs = Date.now() - new Date(activeGame.createdAt).getTime()
    if (ageMs > 24 * 3600 * 1000 && activeGame.status === 'active') setShow24Prompt(true)
  }, [activeGame])

  if (showNew) {
    return <NewGameWizard onDone={() => setShowNew(false)} onCancel={() => setShowNew(false)} />
  }

  if (!activeGame) {
    return (
      <div className="empty">
        <h2>No active game</h2>
        <p>Start a new game to begin tracking scores.</p>
        <button className="primary" onClick={() => setShowNew(true)}>+ New Game</button>
      </div>
    )
  }

  const sortedForLeaderboard = [...activeGame.players].sort((a, b) => (totals[a.id]||0) - (totals[b.id]||0))
  const survivors = activeGame.players.filter(p => !p.eliminated)
  const gameOver = activeGame.rounds.length > 0 && survivors.length === 1
  const winnerId = gameOver ? survivors[0].id : null

  return (
    <div className="dashboard">
      <header className="game-header">
        <h1 className="game-title">{activeGame.nickname}</h1>
        <div className="code-pill">Code: <b>{activeGame.code}</b></div>
        <button className="header-btn" onClick={() => setShowNew(true)}>+ New Game</button>
        {user && (
          <button
            className="header-btn danger"
            onClick={async () => { if (confirm('Mark this game complete?')) { await finishCurrentGame() } }}
          >Finish</button>
        )}
      </header>

      {show24Prompt && (
        <div className="banner warn">
          ⏰ This game is over 24 hours old. <button className="link" onClick={async () => { await finishCurrentGame(); setShow24Prompt(false) }}>Finish now</button>
          {' · '}
          <button className="link" onClick={() => setShow24Prompt(false)}>Keep playing</button>
        </div>
      )}

      <section
        className={`leaderboard players-${activeGame.players.length}`}
        style={{ gridTemplateColumns: `repeat(${activeGame.players.length}, minmax(0, 1fr))` }}
      >
        {sortedForLeaderboard.map((p, idx) => {
          const isWinner = p.id === winnerId
          return (
            <div
              key={p.id}
              className={`lb-tile ${isWinner ? 'winner-tile' : ''} ${!isWinner && idx === 0 && activeGame.rounds.length ? 'leader' : ''} ${p.eliminated ? 'eliminated' : ''}`}
            >
              {isWinner && <div className="winner-crown">👑</div>}
              <div className="lb-avatar">{p.name.slice(0,1).toUpperCase()}</div>
              <div className="lb-name">{p.name}</div>
              <div className="lb-score">{totals[p.id] || 0}</div>
              {isWinner && <div className="winner-label">WINNER</div>}
            </div>
          )
        })}
      </section>

      <section className="score-sheet">
        <div className="ss-toolbar">
          <h3>Score Sheet</h3>
          <button
            className="primary"
            onClick={() => { setEditRound(null); setShowAdd(true) }}
            disabled={gameOver}
            title={gameOver ? 'Game over — only one player remains' : ''}
          >
            {gameOver ? '🏆 Game Over' : '+ Add Score'}
          </button>
        </div>
        <div className="ss-wrap">
          <table className={`ss-table rounds-${activeGame.rounds.length <= 6 ? 'sm' : activeGame.rounds.length <= 12 ? 'md' : 'lg'}`}>
            <thead>
              <tr>
                <th>Game</th>
                {activeGame.players.map(p => <th key={p.id} className={p.eliminated ? 'col-elim' : ''}>{p.name}</th>)}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {activeGame.rounds.length === 0 && (
                <tr><td colSpan={activeGame.players.length + 2} className="muted center">No rounds yet. Click + Add Score to begin.</td></tr>
              )}
              {activeGame.rounds.map(r => (
                <tr key={r.id}>
                  <td>Game {r.roundNo}</td>
                  {activeGame.players.map(p => {
                    const s = r.scores[p.id]
                    return (
                      <td key={p.id} className={s?.isWinner ? 'winner-cell' : ''}>
                        {s ? s.score : '—'}
                      </td>
                    )
                  })}
                  <td>
                    <button className="icon-btn" title="Edit" onClick={() => { setEditRound(r); setShowAdd(true) }}>✎</button>
                  </td>
                </tr>
              ))}
              {activeGame.rounds.length > 0 && (
                <tr className="total-row">
                  <td><b>Total</b></td>
                  {activeGame.players.map(p => {
                    const t = totals[p.id] || 0
                    const over = t >= activeGame.threshold
                    return <td key={p.id} className={over ? 'over' : ''}><b>{t}</b></td>
                  })}
                  <td></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAdd && (
        <AddScoreModal
          game={activeGame}
          editingRound={editRound}
          onClose={() => { setShowAdd(false); setEditRound(null) }}
        />
      )}
    </div>
  )
}
