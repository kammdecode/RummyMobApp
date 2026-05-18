import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'
import { useGame } from './context/GameContext.jsx'
import Landing from './pages/Landing.jsx'
import Dashboard from './pages/Dashboard.jsx'
import OldGames from './pages/OldGames.jsx'
import MyAccount from './pages/MyAccount.jsx'
import TabBar from './components/TabBar.jsx'
import PwaPrompts from './components/PwaPrompts.jsx'
import OfflineIndicator from './components/OfflineIndicator.jsx'

export default function App() {
  const { user, loading } = useAuth()
  const { activeGame } = useGame()

  if (loading) {
    return <div className="splash">Loading…</div>
  }

  const isAuthed = !!user
  const isGuestInGame = !user && !!activeGame
  const showTabs = isAuthed || isGuestInGame

  return (
    <div className="app-shell">
      <main className="app-main">
        <Routes>
          <Route path="/" element={showTabs ? <Navigate to="/dashboard" replace /> : <Landing />} />
          <Route path="/dashboard" element={showTabs ? <Dashboard /> : <Navigate to="/" replace />} />
          <Route path="/old-games" element={isAuthed ? <OldGames /> : <Navigate to="/" replace />} />
          <Route path="/account" element={isAuthed ? <MyAccount /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {showTabs && <TabBar isGuest={!isAuthed} />}
      <PwaPrompts />
      <OfflineIndicator />
    </div>
  )
}
