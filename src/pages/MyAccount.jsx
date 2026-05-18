import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'

export default function MyAccount() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState(null)
  const [players, setPlayers] = useState([])
  const [newName, setNewName] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    ;(async () => {
      const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
      setProfile(p || { id: user.id, email: user.email, display_name: user.user_metadata?.display_name || '' })
      const { data: pl } = await supabase.from('players').select('*').eq('owner_id', user.id).order('name')
      setPlayers(pl || [])
    })()
  }, [user])

  const saveProfile = async () => {
    setErr(''); setMsg('')
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      email: profile.email,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url
    })
    if (error) setErr(error.message); else setMsg('Profile saved')
  }

  const changePassword = async () => {
    setErr(''); setMsg('')
    if (newPassword.length < 6) { setErr('Password must be at least 6 characters'); return }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) setErr(error.message); else { setMsg('Password updated'); setNewPassword('') }
  }

  const addPlayer = async () => {
    const name = newName.trim()
    if (!name) return
    const { data, error } = await supabase.from('players').insert({ owner_id: user.id, name }).select().single()
    if (error) { setErr(error.message); return }
    setPlayers(prev => [...prev, data].sort((a,b) => a.name.localeCompare(b.name)))
    setNewName('')
  }

  const updatePlayer = async (id, patch) => {
    const { error } = await supabase.from('players').update(patch).eq('id', id)
    if (error) { setErr(error.message); return }
    setPlayers(prev => prev.map(p => p.id === id ? { ...p, ...patch } : p))
  }

  const deletePlayer = async (id) => {
    if (!confirm('Delete this player from your roster?')) return
    const { error } = await supabase.from('players').delete().eq('id', id)
    if (error) { setErr(error.message); return }
    setPlayers(prev => prev.filter(p => p.id !== id))
  }

  const uploadPhoto = async (id, file) => {
    if (!file) return
    const path = `${user.id}/${id}-${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('player-photos').upload(path, file, { upsert: true })
    if (error) { setErr(error.message); return }
    const { data } = supabase.storage.from('player-photos').getPublicUrl(path)
    await updatePlayer(id, { photo_url: data.publicUrl })
  }

  if (!profile) return <div className="empty"><p>Loading…</p></div>

  return (
    <div className="account">
      <h2>My Account</h2>

      <section className="panel">
        <h3>User Profile</h3>
        <label>Display name
          <input value={profile.display_name || ''} onChange={e => setProfile({ ...profile, display_name: e.target.value })} />
        </label>
        <label>Email
          <input value={profile.email || ''} disabled />
        </label>
        <button className="primary" onClick={saveProfile}>Save profile</button>
        <hr />
        <h4>Change password</h4>
        <label>New password
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
        </label>
        <button className="ghost" onClick={changePassword}>Update password</button>
      </section>

      <section className="panel">
        <h3>Players</h3>
        <p className="hint">Add the people you play with. They'll be available when starting a new game.</p>
        <div className="add-player-row">
          <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New player name" />
          <button className="primary" onClick={addPlayer}>Add</button>
        </div>
        <ul className="player-list">
          {players.map(p => (
            <li key={p.id} className="player-row">
              {p.photo_url ? <img src={p.photo_url} alt="" className="p-photo" /> : <div className="p-photo placeholder">{p.name.slice(0,1).toUpperCase()}</div>}
              <input
                className="p-name"
                value={p.name}
                onChange={e => setPlayers(prev => prev.map(x => x.id === p.id ? { ...x, name: e.target.value } : x))}
                onBlur={() => updatePlayer(p.id, { name: p.name })}
              />
              <label className="upload-btn">
                📷
                <input type="file" accept="image/*" onChange={e => uploadPhoto(p.id, e.target.files?.[0])} hidden />
              </label>
              <button className="icon-btn danger" onClick={() => deletePlayer(p.id)}>🗑</button>
            </li>
          ))}
          {!players.length && <li className="muted">No players yet.</li>}
        </ul>
      </section>

      {msg && <p className="ok">{msg}</p>}
      {err && <p className="err">{err}</p>}

      <button className="ghost danger full" onClick={signOut}>Sign out</button>
    </div>
  )
}
