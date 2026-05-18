import { NavLink } from 'react-router-dom'

export default function TabBar({ isGuest }) {
  return (
    <nav className="tab-bar">
      <NavLink to="/dashboard" className={({isActive}) => `tab ${isActive ? 'active' : ''}`}>
        <span className="tab-icon">🎲</span><span>Dashboard</span>
      </NavLink>
      {!isGuest && (
        <NavLink to="/old-games" className={({isActive}) => `tab ${isActive ? 'active' : ''}`}>
          <span className="tab-icon">📜</span><span>Old Games</span>
        </NavLink>
      )}
      {!isGuest && (
        <NavLink to="/account" className={({isActive}) => `tab ${isActive ? 'active' : ''}`}>
          <span className="tab-icon">👤</span><span>Account</span>
        </NavLink>
      )}
      <NavLink to="/" end className={({isActive}) => `tab ${isActive ? 'active' : ''}`}>
        <span className="tab-icon">🏠</span><span>Home</span>
      </NavLink>
    </nav>
  )
}
