import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'
import { useAuth } from './AuthContext.jsx'

const GameContext = createContext(null)

const ACTIVE_KEY = 'rummy.activeGameId'
const GUEST_KEY = 'rummy.guestGame'

function generateCode() {
  return String(Math.floor(10000 + Math.random() * 90000))
}

function defaultNickname() {
  const d = new Date()
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const dd = String(d.getDate()).padStart(2,'0')
  const mon = months[d.getMonth()]
  const hh = d.getHours()
  const mm = String(d.getMinutes()).padStart(2,'0')
  const ampm = hh >= 12 ? 'pm' : 'am'
  const h12 = ((hh + 11) % 12) + 1
  return `${dd}-${mon} ${h12}:${mm}${ampm}`
}

function emptyGame(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    code: generateCode(),
    nickname: defaultNickname(),
    status: 'active',
    threshold: 240,
    createdAt: new Date().toISOString(),
    completedAt: null,
    players: [], // [{ id, name, photoUrl, eliminated }]
    rounds: [],  // [{ roundNo, scores: { [playerId]: { score, isWinner } } }]
    ...overrides
  }
}

export function GameProvider({ children }) {
  const { user, configured } = useAuth()
  const [activeGame, setActiveGame] = useState(null)
  const [loading, setLoading] = useState(false)

  // Load guest game from sessionStorage on first mount.
  useEffect(() => {
    if (user) return
    const raw = sessionStorage.getItem(GUEST_KEY)
    if (raw) {
      try { setActiveGame(JSON.parse(raw)) } catch {}
    }
  }, [user])

  // Persist guest game to sessionStorage on every change.
  useEffect(() => {
    if (user) return
    if (activeGame) sessionStorage.setItem(GUEST_KEY, JSON.stringify(activeGame))
    else sessionStorage.removeItem(GUEST_KEY)
  }, [activeGame, user])

  // Auto-load any existing active game for a logged-in user.
  useEffect(() => {
    if (!user || !configured) return
    ;(async () => {
      setLoading(true)
      const lastId = localStorage.getItem(ACTIVE_KEY)
      let game = null
      if (lastId) game = await fetchGame(lastId)
      if (!game) {
        const { data } = await supabase
          .from('games')
          .select('*')
          .eq('owner_id', user.id)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
        if (data && data[0]) game = await fetchGame(data[0].id)
      }
      setActiveGame(game)
      setLoading(false)
    })()
  }, [user, configured])

  const fetchGame = async (gameId) => {
    if (!configured) return null
    const { data: g } = await supabase.from('games').select('*').eq('id', gameId).single()
    if (!g) return null
    const { data: gps } = await supabase.from('game_players').select('*').eq('game_id', gameId).order('seat')
    const { data: rs } = await supabase.from('rounds').select('*').eq('game_id', gameId).order('round_no')
    const roundIds = (rs || []).map(r => r.id)
    let scores = []
    if (roundIds.length) {
      const { data } = await supabase.from('round_scores').select('*').in('round_id', roundIds)
      scores = data || []
    }
    return {
      id: g.id,
      code: g.code,
      nickname: g.nickname,
      status: g.status,
      threshold: g.threshold,
      createdAt: g.created_at,
      completedAt: g.completed_at,
      players: (gps || []).map(p => ({
        id: p.id,
        name: p.player_name,
        playerRef: p.player_ref,
        seat: p.seat,
        eliminated: p.eliminated
      })),
      rounds: (rs || []).map(r => ({
        id: r.id,
        roundNo: r.round_no,
        scores: Object.fromEntries(
          scores.filter(s => s.round_id === r.id).map(s => [s.game_player_id, { score: s.score, isWinner: s.is_winner, id: s.id }])
        )
      }))
    }
  }

  const startNewGame = useCallback(async ({ nickname, players }) => {
    // Complete any current active game first.
    if (activeGame && activeGame.status === 'active') {
      await completeGame(activeGame.id)
    }
    const newGame = emptyGame({
      nickname: nickname?.trim() || defaultNickname(),
      players: players.map((p, i) => ({
        id: crypto.randomUUID(),
        name: p.name,
        playerRef: p.id || null,
        seat: i,
        eliminated: false
      }))
    })

    if (user && configured) {
      const { data: g } = await supabase.from('games').insert({
        owner_id: user.id,
        code: newGame.code,
        nickname: newGame.nickname,
        status: 'active',
        threshold: newGame.threshold
      }).select().single()
      newGame.id = g.id
      newGame.createdAt = g.created_at
      // Insert players
      const rows = newGame.players.map(p => ({
        game_id: g.id,
        player_name: p.name,
        player_ref: p.playerRef,
        seat: p.seat
      }))
      const { data: gps } = await supabase.from('game_players').insert(rows).select()
      newGame.players = gps.map(p => ({
        id: p.id,
        name: p.player_name,
        playerRef: p.player_ref,
        seat: p.seat,
        eliminated: p.eliminated
      }))
      localStorage.setItem(ACTIVE_KEY, g.id)
    }
    setActiveGame(newGame)
    return newGame
  }, [user, configured, activeGame])

  const completeGame = async (gameId) => {
    if (user && configured) {
      await supabase.from('games').update({
        status: 'completed',
        completed_at: new Date().toISOString()
      }).eq('id', gameId)
      localStorage.removeItem(ACTIVE_KEY)
    }
  }

  const finishCurrentGame = useCallback(async () => {
    if (!activeGame) return
    await completeGame(activeGame.id)
    setActiveGame(null)
  }, [activeGame])

  const joinByCode = useCallback(async (code) => {
    const clean = String(code || '').trim()
    if (!/^\d{5}$/.test(clean)) throw new Error('Game code must be 5 digits')
    if (configured) {
      const { data } = await supabase.from('games').select('*').eq('code', clean).eq('status', 'active').limit(1)
      if (!data || !data[0]) throw new Error('Game not found. Please check with your Game Leader.')
      const g = await fetchGame(data[0].id)
      setActiveGame(g)
      return g
    }
    throw new Error('Backend not configured — cannot join remote games.')
  }, [configured])

  const addRound = useCallback(async (scoresByPlayerId) => {
    if (!activeGame) return
    const nextNo = (activeGame.rounds.at(-1)?.roundNo ?? 0) + 1
    const newRound = {
      id: crypto.randomUUID(),
      roundNo: nextNo,
      scores: scoresByPlayerId
    }
    let updatedGame
    if (user && configured) {
      const { data: r } = await supabase.from('rounds').insert({
        game_id: activeGame.id, round_no: nextNo
      }).select().single()
      newRound.id = r.id
      const rows = Object.entries(scoresByPlayerId).map(([pid, s]) => ({
        round_id: r.id,
        game_player_id: pid,
        score: s.score,
        is_winner: !!s.isWinner
      }))
      await supabase.from('round_scores').insert(rows)
    }
    updatedGame = { ...activeGame, rounds: [...activeGame.rounds, newRound] }
    // Re-evaluate eliminations
    updatedGame = applyEliminations(updatedGame)
    if (user && configured) {
      // Sync eliminated flags
      await Promise.all(updatedGame.players.map(p =>
        supabase.from('game_players').update({ eliminated: p.eliminated }).eq('id', p.id)
      ))
    }
    setActiveGame(updatedGame)
  }, [activeGame, user, configured])

  const editRound = useCallback(async (roundId, scoresByPlayerId) => {
    if (!activeGame) return
    let updatedGame = {
      ...activeGame,
      rounds: activeGame.rounds.map(r => r.id === roundId ? { ...r, scores: scoresByPlayerId } : r)
    }
    if (user && configured) {
      // Replace all scores for this round
      await supabase.from('round_scores').delete().eq('round_id', roundId)
      const rows = Object.entries(scoresByPlayerId).map(([pid, s]) => ({
        round_id: roundId,
        game_player_id: pid,
        score: s.score,
        is_winner: !!s.isWinner
      }))
      await supabase.from('round_scores').insert(rows)
    }
    updatedGame = applyEliminations(updatedGame)
    if (user && configured) {
      await Promise.all(updatedGame.players.map(p =>
        supabase.from('game_players').update({ eliminated: p.eliminated }).eq('id', p.id)
      ))
    }
    setActiveGame(updatedGame)
  }, [activeGame, user, configured])

  return (
    <GameContext.Provider
      value={{
        activeGame,
        setActiveGame,
        loading,
        startNewGame,
        finishCurrentGame,
        joinByCode,
        addRound,
        editRound,
        fetchGame
      }}
    >
      {children}
    </GameContext.Provider>
  )
}

export function computeTotals(game) {
  const totals = {}
  for (const p of game.players) totals[p.id] = 0
  for (const r of game.rounds) {
    for (const [pid, s] of Object.entries(r.scores)) {
      totals[pid] = (totals[pid] || 0) + (s?.score || 0)
    }
  }
  return totals
}

function applyEliminations(game) {
  const totals = computeTotals(game)
  return {
    ...game,
    players: game.players.map(p => ({ ...p, eliminated: (totals[p.id] || 0) >= game.threshold }))
  }
}

export const useGame = () => useContext(GameContext)
