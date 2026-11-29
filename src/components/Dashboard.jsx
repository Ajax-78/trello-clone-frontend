import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Bell, ChevronDown, CircleHelp, FolderKanban, LayoutGrid, LogOut, Plus, Search, Settings2, Sparkles, Users } from 'lucide-react'
import api, { unwrap } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'

const palettes = ['violet', 'blue', 'mint', 'amber']
const initials = (name = 'U') => name.slice(0, 1).toUpperCase()

export default function Dashboard({ onOpenBoard }) {
  const { user, logout } = useAuth()
  const [boards, setBoards] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadBoards = async () => {
    setLoading(true)
    try { const { data } = await api.get('/boards/'); setBoards(unwrap(data)) }
    catch (err) { setError('Could not load boards. Check that your Django API is running and CORS is configured.') }
    finally { setLoading(false) }
  }

  useEffect(() => { loadBoards() }, [])

  const filtered = useMemo(() => boards.filter((board) => `${board.title} ${board.description || ''}`.toLowerCase().includes(search.toLowerCase())), [boards, search])

  const createBoard = async (event) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const { data } = await api.post('/boards/', { title, description })
      setBoards((old) => [data, ...old])
      setShowCreate(false); setTitle(''); setDescription('')
      onOpenBoard(data)
    } catch (err) { setError(err.response?.data?.title?.[0] || 'Unable to create board. Please try again.') }
    finally { setBusy(false) }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><FolderKanban size={18}/></span> flowboard</div>
        <div className="workspace-switch"><div className="workspace-avatar">W</div><div><b>Workspace</b><small>Personal space</small></div><ChevronDown size={15}/></div>
        <div className="side-label">WORKSPACE</div>
        <button className="side-link active"><LayoutGrid size={17}/> Overview</button>
        <button className="side-link" onClick={() => setShowCreate(true)}><Plus size={17}/> Create a board</button>
        <div className="side-label side-label-spaced">YOUR BOARDS <span>{boards.length}</span></div>
        <div className="side-board-list">
          {boards.slice(0, 6).map((board, i) => <button key={board.id} className="side-board" onClick={() => onOpenBoard(board)}><span className={`board-dot ${palettes[i % palettes.length]}`}/>{board.title}</button>)}
          {!boards.length && <small className="side-empty">Your boards will appear here.</small>}
        </div>
        <div className="sidebar-bottom">
          <button className="side-link"><CircleHelp size={17}/> Help & support</button>
          <div className="profile-mini"><div className="avatar">{initials(user?.username)}</div><div className="profile-text"><b>{user?.username || 'Your account'}</b><small>Workspace member</small></div><button className="icon-btn tiny" onClick={logout} title="Sign out"><LogOut size={16}/></button></div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>Overview</strong></div>
          <div className="topbar-actions"><div className="search-box"><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search boards…"/><kbd>⌘ K</kbd></div><button className="icon-btn notification"><Bell size={18}/><i/></button><div className="avatar avatar-top">{initials(user?.username)}</div></div>
        </header>
        <div className="dashboard-content">
          <section className="welcome-row">
            <div><span className="eyebrow"><Sparkles size={13}/> YOUR WORKSPACE</span><h1>Good work starts<br className="mobile-break"/> with <em>good flow.</em></h1><p>Keep your projects moving and your team in sync.</p></div>
            <button className="btn btn-primary create-board-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> New board</button>
          </section>
          <section className="stats-strip">
            <div className="stat-item"><span className="stat-icon lavender"><LayoutGrid size={18}/></span><div><b>{boards.length}</b><small>Active boards</small></div></div>
            <div className="stat-divider"/>
            <div className="stat-item"><span className="stat-icon peach"><Users size={18}/></span><div><b>Team-ready</b><small>Shared collaboration</small></div></div>
            <div className="stat-divider"/>
            <div className="stat-item"><span className="stat-icon mint-bg"><Sparkles size={18}/></span><div><b>One clear view</b><small>Work, organized</small></div></div>
          </section>
          <div className="section-heading"><div><span className="eyebrow">OVERVIEW</span><h2>Your boards <span className="count-pill">{filtered.length}</span></h2></div><button className="sort-button"><Settings2 size={15}/> Recently updated</button></div>
          {error && <div className="inline-error">{error}</div>}
          {loading ? <div className="loading-grid">{[1,2,3].map((x) => <div className="skeleton-card" key={x}/>)}</div> : filtered.length ? (
            <div className="board-grid">
              {filtered.map((board, i) => <button className="board-card" key={board.id} onClick={() => onOpenBoard(board)}>
                <div className={`board-card-art art-${palettes[i % palettes.length]}`}><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-lines"><span/><span/><span/></div><span className="art-number">0{i + 1}</span></div>
                <div className="board-card-body"><div className="board-card-title"><h3>{board.title}</h3><ArrowUpRight size={17}/></div><p>{board.description || 'A place to plan, organize, and make progress.'}</p><div className="board-card-meta"><span className="board-owner"><span className="mini-avatar">{initials(board.owner || user?.username)}</span>{board.owner === user?.username ? 'You own this' : `By ${board.owner || 'your team'}`}</span><span className="updated-label">Open board</span></div></div>
              </button>)}
              <button className="add-board-card" onClick={() => setShowCreate(true)}><span><Plus size={21}/></span><b>Create a new board</b><small>Start with a fresh workspace</small></button>
            </div>
          ) : <div className="empty-state"><div className="empty-illustration"><FolderKanban size={30}/></div><h3>{search ? 'No boards found' : 'Your first board starts here'}</h3><p>{search ? 'Try another search term.' : 'Create a board to bring your next project into focus.'}</p>{!search && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16}/> Create your first board</button>}</div>}
          <footer className="dashboard-footer"><span>Made for thoughtful work.</span><span>FLOWBOARD · 2026</span></footer>
        </div>
      </main>
      {showCreate && <Modal title="Create a board" subtitle="Give your project a home." onClose={() => setShowCreate(false)}><form className="modal-form" onSubmit={createBoard}><label>Board name<input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Website redesign" required maxLength={150}/></label><label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this board for?" rows={3}/></label><div className="modal-actions"><span className="action-spacer"/><button type="button" className="btn btn-quiet" onClick={() => setShowCreate(false)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create board'}</button></div></form></Modal>}
    </div>
  )
}
