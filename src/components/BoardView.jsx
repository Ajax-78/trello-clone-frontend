import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DndContext, PointerSensor, KeyboardSensor, closestCorners, useSensor, useSensors,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy, horizontalListSortingStrategy,
  arrayMove, sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowLeft, CalendarDays, Check, ChevronDown, Circle, Clock3, MoreHorizontal,
  Plus, Search, SlidersHorizontal, Sparkles, Users, X, GripVertical, Pencil,
} from 'lucide-react'
import api, { unwrap } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'
import TaskModal from './TaskModal'

const columnsMeta = [
  { key: 'violet', label: 'Planning' },
  { key: 'blue', label: 'In motion' },
  { key: 'mint', label: 'Complete' },
  { key: 'amber', label: 'Focus' },
]
const priorityClass = (priority) => `priority-${(priority || 'MEDIUM').toLowerCase()}`
const dateLabel = (date) => {
  if (!date) return null
  const parsed = new Date(`${date}T00:00:00`)
  return parsed.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

function SortableTask({ card, onEdit, canEdit }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `card-${card.id}`,
    data: { type: 'card', cardId: card.id, listId: card.board_list },
    disabled: !canEdit,
  })
  return (
    <article ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`task-card ${isDragging ? 'dragging' : ''}`} onClick={() => onEdit(card)}>
      <div className="task-card-top"><span className={`priority-dot ${priorityClass(card.priority)}`} /><span className={`priority-label ${priorityClass(card.priority)}`}>{(card.priority || 'MEDIUM').toLowerCase()}</span><button className="drag-handle" {...attributes} {...listeners} onClick={(e) => e.stopPropagation()} title="Drag task"><GripVertical size={15} /></button></div>
      <h4>{card.title}</h4>
      {card.description && <p className="task-description">{card.description}</p>}
      <div className="task-card-footer">{card.due_date ? <span className="due-date"><CalendarDays size={13} />{dateLabel(card.due_date)}</span> : <span />}<span className="task-assignee">{(card.title || 'T').slice(0, 1).toUpperCase()}</span></div>
    </article>
  )
}

function SortableColumn({ list, cards, index, onAdd, onEditTask, onEditList, canEdit, onDropZone }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `list-${list.id}`,
    data: { type: 'list', listId: list.id },
    disabled: !canEdit,
  })
  const taskIds = cards.map((card) => `card-${card.id}`)
  const tone = columnsMeta[index % columnsMeta.length].key
  return (
    <section ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`board-column column-${tone} ${isDragging ? 'column-dragging' : ''}`}>
      <div className="column-heading">
        <div className="column-title-wrap"><span className={`column-indicator ${tone}`} /><h3>{list.title}</h3><span className="column-count">{cards.length}</span></div>
        <div className="column-tools"><button className="icon-btn tiny" {...attributes} {...listeners} title="Drag column"><GripVertical size={15} /></button><button className="icon-btn tiny" onClick={() => onEditList(list)} title="Edit column"><MoreHorizontal size={17} /></button></div>
      </div>
      <div className="column-dropzone" onDragOver={onDropZone}>
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => <SortableTask key={card.id} card={card} onEdit={onEditTask} canEdit={canEdit} />)}
        </SortableContext>
        {!cards.length && <div className="column-empty"><Circle size={17} /><span>Drop a task here</span></div>}
      </div>
      {canEdit && <button className="add-task-btn" onClick={() => onAdd(list)}><Plus size={16} /> Add a task</button>}
    </section>
  )
}

export default function BoardView({ board, onBack }) {
  const { user } = useAuth()
  const [lists, setLists] = useState([])
  const [cardsByList, setCardsByList] = useState({})
  const [role, setRole] = useState(board.owner === user?.username ? 'OWNER' : 'MEMBER')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [taskModal, setTaskModal] = useState(null)
  const [activeList, setActiveList] = useState(null)
  const [listModal, setListModal] = useState(false)
  const [listTitle, setListTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [showMembers, setShowMembers] = useState(false)
  const [members, setMembers] = useState([])
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState('MEMBER')
  const [busyMember, setBusyMember] = useState(false)
  const canEdit = role !== 'VIEWER'
  const isOwner = role === 'OWNER'

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const loadBoard = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [listResponse] = await Promise.all([api.get(`/boards/${board.id}/lists/`)])
      const nextLists = unwrap(listResponse.data).sort((a, b) => a.position - b.position)
      setLists(nextLists)
      const cardResults = await Promise.all(nextLists.map((list) => api.get(`/boards/${board.id}/lists/${list.id}/cards/`)))
      const nextCards = {}
      nextLists.forEach((list, i) => { nextCards[list.id] = unwrap(cardResults[i].data).sort((a, b) => a.position - b.position) })
      setCardsByList(nextCards)
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load this board. Check your board/list/card API routes.')
    } finally { setLoading(false) }
  }, [board.id])

  useEffect(() => { loadBoard() }, [loadBoard])

  useEffect(() => {
    if (board.owner === user?.username) { setRole('OWNER'); return }
    // The current backend does not expose the signed-in user's membership role.
    // If the board payload is later extended with current_user_role, the UI uses it.
    setRole(board.current_user_role || 'MEMBER')
  }, [board, user])

  const visibleCards = useMemo(() => {
    const result = {}
    Object.entries(cardsByList).forEach(([listId, cards]) => {
      result[listId] = cards.filter((card) => {
        const matchesSearch = `${card.title} ${card.description || ''}`.toLowerCase().includes(search.toLowerCase())
        const matchesPriority = priorityFilter === 'ALL' || card.priority === priorityFilter
        return matchesSearch && matchesPriority
      })
    })
    return result
  }, [cardsByList, search, priorityFilter])

  const refresh = async () => loadBoard()

 
const saveTask = async (form) => {
  if (!taskModal?.list || saving) return

  setSaving(true)
  setError('')

  try {
    if (taskModal.card) {
      // Update existing task
      await api.patch(
        `/boards/${board.id}/cards/${taskModal.card.id}/`,
        form
      )
    } else {
      // Create new task
      await api.post(
        `/boards/${board.id}/lists/${taskModal.list.id}/cards/`,
        form
      )
    }

    // Close modal after successful API response
    setTaskModal(null)

    // Refresh board to display updated task
    await loadBoard()

  } catch (err) {
    setError(
      err.response?.data?.detail || 'Could not save task.'
    )
  } finally {
    setSaving(false)
  }
}


 const deleteTask = async () => {
  if (!taskModal?.card || saving) return
  if (!window.confirm('Delete this task?')) return

  setSaving(true)
  setError('')

  try {
    await api.delete(`/boards/${board.id}/cards/${taskModal.card.id}/`)

    setTaskModal(null)
    await loadBoard()
  } catch (err) {
    setError(err.response?.data?.detail || 'Could not delete task.')
  } finally {
    setSaving(false)
  }
}

  const createList = async (event) => {
  event.preventDefault()

  if (saving || !listTitle.trim()) return

  setSaving(true)
  setError('')

  try {
    await api.post(`/boards/${board.id}/lists/`, {
      title: listTitle.trim(),
    })

    setListModal(false)
    setListTitle('')
    await loadBoard()
  } catch (err) {
    setError(err.response?.data?.detail || 'Could not create list.')
  } finally {
    setSaving(false)
  }
}

  const editList = async (list) => {
  const title = window.prompt('Rename this list:', list.title)

  if (!title?.trim() || title.trim() === list.title || saving) return

  setSaving(true)
  setError('')

  try {
    await api.patch(`/boards/${board.id}/lists/${list.id}/`, {
      title: title.trim(),
    })

    await loadBoard()
  } catch (err) {
    setError(err.response?.data?.detail || 'Could not rename list.')
  } finally {
    setSaving(false)
  }
}

  const handleDragEnd = async ({ active, over }) => {
    if (!over || !canEdit || active.id === over.id) return
    const activeData = active.data.current
    const overData = over.data.current
    try {
      if (activeData?.type === 'list' && overData?.type === 'list') {
        const from = lists.findIndex((item) => item.id === activeData.listId)
        const to = lists.findIndex((item) => item.id === overData.listId)
        if (from < 0 || to < 0) return
        const reordered = arrayMove(lists, from, to)
        setLists(reordered)
        await api.post(`/boards/${board.id}/lists/${activeData.listId}/reorder/`, { position: to })
        await refresh()
      } else if (activeData?.type === 'card') {
        const sourceListId = activeData.listId
        const targetListId = overData?.type === 'card' ? overData.listId : overData?.type === 'list' ? overData.listId : null
        if (!targetListId) return
        const targetCards = cardsByList[targetListId] || []
        let position = targetCards.length
        if (overData.type === 'card') {
          const overIndex = targetCards.findIndex((item) => item.id === overData.cardId)
          position = Math.max(0, overIndex)
        }
        await api.post(`/boards/${board.id}/cards/${activeData.cardId}/reorder/`, { target_list_id: targetListId, position })
        await refresh()
      }
    } catch (err) { setError(err.response?.data?.detail || 'Reordering failed. Refreshing the board.'); await refresh() }
  }

  const loadMembers = async () => {
    try { const { data } = await api.get(`/boards/${board.id}/members/`); setMembers(unwrap(data)) }
    catch { setError('Only the board owner can view and manage members with the current backend API.') }
  }

  const inviteMember = async (event) => {
    event.preventDefault(); setBusyMember(true)
    try { await api.post(`/boards/${board.id}/members/`, { email: memberEmail, role: memberRole }); setMemberEmail(''); await loadMembers() }
    catch (err) { setError(err.response?.data?.email?.[0] || 'Could not add this member. Check that the email belongs to a registered user.') }
    finally { setBusyMember(false) }
  }

  const updateMember = async (member, roleValue) => {
    try { await api.patch(`/boards/${board.id}/members/${member.id}/`, { role: roleValue }); await loadMembers() }
    catch { setError('Could not update member role.') }
  }

  const removeMember = async (member) => {
    if (!window.confirm(`Remove ${member.username} from this board?`)) return
    try { await api.delete(`/boards/${board.id}/members/${member.id}/`); await loadMembers() }
    catch { setError('Could not remove member.') }
  }

  const totalCards = Object.values(cardsByList).reduce((sum, cards) => sum + cards.length, 0)

  return (
    <div className="app-shell board-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><span className="brand-glyph">f</span></span> flowboard</div>
        <button className="back-workspace" onClick={onBack}><ArrowLeft size={16} /> All boards</button>
        <div className="side-label">CURRENT BOARD</div>
        <div className="current-board-nav"><span className="board-dot violet" /><b>{board.title}</b></div>
        <div className="side-label side-label-spaced">BOARD TOOLS</div>
        <button className="side-link active"><LayoutGridIcon /> Board view</button>
        <button className="side-link" onClick={() => { setShowMembers(true); loadMembers() }}><Users size={17} /> Members</button>
        <div className="sidebar-bottom"><div className="workspace-note"><Sparkles size={16} /><span>Small steps add up<br />to big progress.</span></div><div className="profile-mini"><div className="avatar">{(user?.username || 'U').slice(0, 1).toUpperCase()}</div><div className="profile-text"><b>{user?.username}</b><small>{role.toLowerCase()} access</small></div></div></div>
      </aside>
      <main className="main-area board-main">
        <header className="topbar">
          <div className="breadcrumbs"><button onClick={onBack}>Boards</button><b>/</b><strong>{board.title}</strong></div>
          <div className="topbar-actions"><div className="search-box board-search"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a task…" /></div><div className="avatar avatar-top">{(user?.username || 'U').slice(0, 1).toUpperCase()}</div></div>
        </header>
        <div className="board-content">
          <div className="board-title-row"><div><div className="eyebrow"><span className="live-dot" /> PROJECT BOARD</div><h1>{board.title}</h1><p>{board.description || 'A shared space to turn plans into progress.'}</p></div><div className="board-actions"><div className="avatar-stack"><span>{(user?.username || 'U').slice(0, 1).toUpperCase()}</span><span><Users size={13} /></span></div><button className="btn btn-outline" onClick={() => { setShowMembers(true); loadMembers() }}><Users size={16} /> Share</button><button className="btn btn-primary" disabled={!canEdit} onClick={() => setListModal(true)}><Plus size={16} /> Add list</button></div></div>
          <div className="board-toolbar"><div className="board-summary"><span><span className="summary-dot" />{lists.length} lists</span><i /><span>{totalCards} tasks</span><i /><span className="role-chip">{role.toLowerCase()}</span></div><div className="toolbar-filters"><label className="filter-select"><SlidersHorizontal size={15} /><select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}><option value="ALL">All priorities</option><option value="HIGH">High priority</option><option value="MEDIUM">Medium priority</option><option value="LOW">Low priority</option></select><ChevronDown size={14} /></label><button className="btn btn-quiet btn-sm" onClick={refresh}><Sparkles size={14} /> Refresh</button></div></div>
          {error && <div className="inline-error board-error"><span>{error}</span><button onClick={() => setError('')}><X size={15} /></button></div>}
          {loading ? <div className="board-loading">{[1, 2, 3].map((x) => <div className="skeleton-column" key={x} />)}</div> : (
            <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
              <SortableContext items={lists.map((list) => `list-${list.id}`)} strategy={horizontalListSortingStrategy}>
                <div className="columns-scroller">
                  {lists.map((list, index) => <SortableColumn key={list.id} list={list} cards={visibleCards[list.id] || []} index={index} canEdit={canEdit} onAdd={(item) => setTaskModal({ list: item })} onEditTask={(card) => canEdit && setTaskModal({ list: lists.find((item) => item.id === card.board_list) || list, card })} onEditList={editList} />)}
                  {canEdit && <button className="add-column" onClick={() => setListModal(true)}><Plus size={17} /> Add another list</button>}
                </div>
              </SortableContext>
            </DndContext>
          )}
          {!canEdit && <div className="viewer-notice">You're viewing this board as a viewer. Editing is disabled.</div>}
          <footer className="board-footer"><span>Drag tasks to keep the momentum going.</span><span>LAST SYNCED JUST NOW</span></footer>
        </div>
      </main>
      {taskModal && <TaskModal initial={taskModal.card} onClose={() => setTaskModal(null)} onSave={saveTask} onDelete={deleteTask} busy={saving} />}
      {listModal && <Modal title="Add a list" subtitle="Create another stage for your workflow." onClose={() => setListModal(false)}><form className="modal-form" onSubmit={createList}><label>List name<input autoFocus value={listTitle} onChange={(e) => setListTitle(e.target.value)} placeholder="e.g. In review" required maxLength={100} /></label><div className="modal-actions"><span className="action-spacer" /><button type="button" className="btn btn-quiet" onClick={() => setListModal(false)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create list'}</button></div></form></Modal>}
      {showMembers && <Modal title="Board members" subtitle="Invite teammates and manage their access." onClose={() => setShowMembers(false)} wide><div className="members-panel">{isOwner && <form className="invite-form" onSubmit={inviteMember}><input type="email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder="teammate@company.com" required /><select value={memberRole} onChange={(e) => setMemberRole(e.target.value)}><option value="MEMBER">Member</option><option value="VIEWER">Viewer</option></select><button className="btn btn-primary" disabled={busyMember}><Plus size={15} /> Invite</button></form>}{!isOwner && <p className="member-readonly-note">Only the board owner can manage membership with the current API.</p>}<div className="member-list">{members.map((member) => <div className="member-row" key={member.id}><div className="avatar">{(member.username || 'U').slice(0, 1).toUpperCase()}</div><div className="member-info"><b>{member.username}</b><small>{member.user_email}</small></div>{isOwner ? <><select value={member.role} onChange={(e) => updateMember(member, e.target.value)}><option value="MEMBER">Member</option><option value="VIEWER">Viewer</option></select><button className="icon-btn" onClick={() => removeMember(member)}><X size={16} /></button></> : <span className="role-chip">{member.role}</span>}</div>)}{!members.length && <div className="member-empty">No members have been added yet.</div>}</div></div></Modal>}
    </div>
  )
}

function LayoutGridIcon() { return <span className="grid-icon"><i /><i /><i /><i /></span> }
