import { useMemo, useState } from 'react'
import './AdminDashboard.css'

const initialTransactions = []

function AdminDashboard({ projects = [], scenes = [], onBack }) {
  const [section, setSection] = useState('overview')
  const [users, setUsers] = useState([])
  const [transactions] = useState(initialTransactions)
  const [search, setSearch] = useState('')
  const [creditAmount, setCreditAmount] = useState('100')
  const [creditTarget, setCreditTarget] = useState('')
  const [notice, setNotice] = useState('')

  const totalCredits = useMemo(() => users.reduce((sum, user) => sum + (Number(user.credits) || 0), 0), [users])
  const nav = [
    ['overview', '▦', 'Overview'], ['users', '♙', 'Users'], ['credits', '✦', 'Credits'],
    ['payments', '▤', 'Payments'], ['usage', '⌁', 'AI Usage & Costs'], ['settings', '⚙', 'Settings']
  ]

  function addDemoUser() {
    const name = window.prompt('Jina la mtumiaji wa majaribio:')
    if (!name || !name.trim()) return
    const email = window.prompt('Barua pepe (hiari):') || ''
    setUsers(current => [...current, { id: `demo-${Date.now()}`, name: name.trim(), email, credits: 0, status: 'Active' }])
    setNotice('Mtumiaji wa majaribio ameongezwa kwenye kifaa hiki.')
  }

  function adjustCredits() {
    const amount = Number(creditAmount)
    if (!creditTarget || !Number.isFinite(amount) || amount <= 0) {
      setNotice('Chagua mtumiaji na weka idadi sahihi ya credits.')
      return
    }
    setUsers(current => current.map(user => user.id === creditTarget ? { ...user, credits: Math.max(0, user.credits + amount) } : user))
    setNotice(`${amount} credits zimeongezwa kwenye akaunti ya mtumiaji.`)
  }

  const filteredUsers = users.filter(user => `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <main className="admin-page">
      <div className="admin-topline">
        <div><span className="admin-kicker">MWIJANO AI CONTROL CENTER</span><h1>Admin Dashboard</h1><p>Simamia huduma na shughuli za mfumo wako.</p></div>
        <button className="admin-back-button" type="button" onClick={onBack}>← Rudi kwenye App</button>
      </div>
      <div className="admin-demo-warning"><strong>MODE YA MAJARIBIO</strong><span>Hakuna Firebase bado. Takwimu za watumiaji, malipo na matumizi ya API hazijaunganishwa na seva; usitumie ukurasa huu kusimamia akaunti halisi.</span></div>
      <div className="admin-layout">
        <aside className="admin-nav">
          <div className="admin-nav-title">ADMIN MENU</div>
          {nav.map(([id, icon, label]) => <button type="button" key={id} className={section === id ? 'active' : ''} onClick={() => setSection(id)}><span>{icon}</span>{label}</button>)}
        </aside>
        <section className="admin-content">
          {section === 'overview' && <>
            <div className="admin-section-heading"><div><h2>Overview</h2><p>Muhtasari wa data inayopatikana kwenye toleo hili.</p></div><span className="admin-live-label"><i /> LOCAL PREVIEW</span></div>
            <div className="admin-stat-grid">
              <article className="admin-stat-card"><span>Watumiaji wa majaribio</span><strong>{users.length}</strong><small>Walioingizwa kwenye browser hii</small></article>
              <article className="admin-stat-card"><span>Miradi iliyohifadhiwa</span><strong>{projects.length}</strong><small>Miradi ya kifaa hiki</small></article>
              <article className="admin-stat-card"><span>Scenes</span><strong>{scenes.length}</strong><small>Scenes zinazopatikana hapa</small></article>
              <article className="admin-stat-card"><span>Credits zilizotolewa</span><strong>{totalCredits.toLocaleString()}</strong><small>Kwa watumiaji wa majaribio</small></article>
            </div>
            <div className="admin-panel-grid">
              <article className="admin-panel"><div className="admin-panel-heading"><h3>Muhtasari wa mfumo</h3><span>STATUS</span></div><div className="admin-status-row"><span>Frontend</span><b className="status-ok">Inaendelea</b></div><div className="admin-status-row"><span>Firebase</span><b className="status-pending">Haijaunganishwa</b></div><div className="admin-status-row"><span>Payments</span><b className="status-pending">Haijaunganishwa</b></div><div className="admin-status-row"><span>AI APIs</span><b className="status-pending">Hazijaunganishwa</b></div></article>
              <article className="admin-panel"><div className="admin-panel-heading"><h3>Mapato na matumizi</h3><span>FINANCIALS</span></div><div className="admin-empty"><span>◎</span><strong>Bado hakuna taarifa za kifedha</strong><p>Mapato na gharama zitaonekana baada ya kuunganisha malipo na API.</p></div></article>
            </div>
          </>}
          {section === 'users' && <>
            <div className="admin-section-heading"><div><h2>Users Management</h2><p>Orodha ya watumiaji wa majaribio iliyohifadhiwa kwenye ukurasa huu pekee.</p></div><button className="admin-primary-button" type="button" onClick={addDemoUser}>＋ Ongeza demo user</button></div>
            <input className="admin-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Tafuta jina au email..." />
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>MTUMIAJI</th><th>EMAIL</th><th>CREDITS</th><th>HALI</th></tr></thead><tbody>{filteredUsers.length ? filteredUsers.map(user => <tr key={user.id}><td>{user.name}</td><td>{user.email || '—'}</td><td>{user.credits}</td><td><span className="admin-user-status">{user.status}</span></td></tr>) : <tr><td colSpan="4" className="admin-table-empty">Hakuna watumiaji. Firebase ikishaunganishwa, orodha halisi itaonekana hapa.</td></tr>}</tbody></table></div>
          </>}
          {section === 'credits' && <>
            <div className="admin-section-heading"><div><h2>Credits Management</h2><p>Jaribu kuongeza credits kwa demo user.</p></div></div>
            <div className="admin-panel admin-form-panel"><label>Chagua mtumiaji<select value={creditTarget} onChange={event => setCreditTarget(event.target.value)}><option value="">Chagua demo user</option>{users.map(user => <option key={user.id} value={user.id}>{user.name} — {user.credits} credits</option>)}</select></label><label>Idadi ya credits<input type="number" min="1" value={creditAmount} onChange={event => setCreditAmount(event.target.value)} /></label><button className="admin-primary-button" type="button" onClick={adjustCredits} disabled={!users.length}>＋ Ongeza Credits</button>{!users.length && <p className="admin-hint">Anza kwa kuongeza demo user kwenye sehemu ya Users.</p>}</div>
          </>}
          {section === 'payments' && <>
            <div className="admin-section-heading"><div><h2>Payments & Transactions</h2><p>Ufuatiliaji wa miamala ya wateja.</p></div></div>
            <div className="admin-empty-card"><span>▤</span><h3>Payment gateway haijaunganishwa</h3><p>Baada ya kuweka Firebase na njia za malipo, hapa tutaonyesha miamala, kiasi, tarehe na hali ya malipo.</p></div>
          </>}
          {section === 'usage' && <>
            <div className="admin-section-heading"><div><h2>AI Usage & Costs</h2><p>Fuatilia matumizi ya API na gharama za uzalishaji.</p></div></div>
            <div className="admin-stat-grid"><article className="admin-stat-card"><span>API requests</span><strong>—</strong><small>Data haijaunganishwa</small></article><article className="admin-stat-card"><span>Gharama za AI</span><strong>—</strong><small>Data haijaunganishwa</small></article><article className="admin-stat-card"><span>Video generations</span><strong>—</strong><small>Data haijaunganishwa</small></article><article className="admin-stat-card"><span>Image generations</span><strong>—</strong><small>Data haijaunganishwa</small></article></div>
            <div className="admin-empty-card"><span>⌁</span><h3>API monitoring itawekwa hatua inayofuata</h3><p>Tutaunganisha matumizi ya kila provider na kurekodi gharama kwa kila request.</p></div>
          </>}
          {section === 'settings' && <>
            <div className="admin-section-heading"><div><h2>System Settings</h2><p>Mipangilio ya msingi ya mfumo.</p></div></div>
            <div className="admin-panel admin-settings-list"><div><div><strong>Jina la mfumo</strong><small>Jina linaloonekana kwa watumiaji</small></div><b>MWIJANO AI</b></div><div><div><strong>Hali ya backend</strong><small>Firebase Authentication na database</small></div><b className="status-pending">Haijawekwa</b></div><div><div><strong>Admin access</strong><small>Ulinzi wa admin kwa role na server rules</small></div><b className="status-pending">Bado</b></div></div>
          </>}
          {notice && <div className="admin-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')}>✕</button></div>}
        </section>
      </div>
      <div className="admin-footer-note">MWIJANO AI · Admin workspace preview · 2026</div>
    </main>
  )
}

export default AdminDashboard
