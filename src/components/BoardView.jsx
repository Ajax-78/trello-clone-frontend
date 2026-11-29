
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core'

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'

import { CSS } from '@dnd-kit/utilities'

import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Circle,
  GripVertical,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react'

import api, { unwrap } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'
import TaskModal from './TaskModal'


// --------------------------------------------------
// CONSTANTS AND HELPERS
// --------------------------------------------------

const columnsMeta = [
  { key: 'violet', label: 'Planning' },
  { key: 'blue', label: 'In motion' },
  { key: 'mint', label: 'Complete' },
  { key: 'amber', label: 'Focus' },
]

const priorityClass = (priority) =>
  `priority-${(priority || 'MEDIUM').toLowerCase()}`

const dateLabel = (date) => {
  if (!date) return null

  const parsed = new Date(`${date}T00:00:00`)

  if (Number.isNaN(parsed.getTime())) return null

  return parsed.toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  })
}

const getErrorMessage = (err, fallback) => {
  const data = err.response?.data

  if (typeof data?.detail === 'string') {
    return data.detail
  }

  if (typeof data?.error === 'string') {
    return data.error
  }

  if (Array.isArray(data?.non_field_errors)) {
    return data.non_field_errors[0]
  }

  return fallback
}


// --------------------------------------------------
// SORTABLE TASK
// --------------------------------------------------

function SortableTask({ card, onEdit, canEdit }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `card-${card.id}`,
    data: {
      type: 'card',
      cardId: card.id,
      listId: card.board_list,
    },
    disabled: !canEdit,
  })

  return (
    <article
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`task-card ${isDragging ? 'dragging' : ''}`}
      onClick={() => onEdit(card)}
    >
      <div className="task-card-top">
        <span className={`priority-dot ${priorityClass(card.priority)}`} />

        <span className={`priority-label ${priorityClass(card.priority)}`}>
          {(card.priority || 'MEDIUM').toLowerCase()}
        </span>

        {canEdit && (
          <button
            type="button"
            className="drag-handle"
            {...attributes}
            {...listeners}
            onClick={(event) => event.stopPropagation()}
            title="Drag task"
          >
            <GripVertical size={15} />
          </button>
        )}
      </div>

      <h4>{card.title}</h4>

      {card.description && (
        <p className="task-description">{card.description}</p>
      )}

      <div className="task-card-footer">
        {card.due_date ? (
          <span className="due-date">
            <CalendarDays size={13} />
            {dateLabel(card.due_date)}
          </span>
        ) : (
          <span />
        )}

        <span className="task-assignee">
          {(card.title || 'T').slice(0, 1).toUpperCase()}
        </span>
      </div>
    </article>
  )
}


// --------------------------------------------------
// SORTABLE COLUMN
// --------------------------------------------------

function SortableColumn({
  list,
  cards,
  index,
  onAdd,
  onEditTask,
  onEditList,
  canEdit,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `list-${list.id}`,
    data: {
      type: 'list',
      listId: list.id,
    },
    disabled: !canEdit,
  })

  const taskIds = cards.map((card) => `card-${card.id}`)

  const tone = columnsMeta[index % columnsMeta.length].key

  return (
    <section
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`board-column column-${tone} ${
        isDragging ? 'column-dragging' : ''
      }`}
    >
      <div className="column-heading">
        <div className="column-title-wrap">
          <span className={`column-indicator ${tone}`} />

          <h3>{list.title}</h3>

          <span className="column-count">{cards.length}</span>
        </div>

        <div className="column-tools">
          {canEdit && (
            <>
              <button
                type="button"
                className="icon-btn tiny"
                {...attributes}
                {...listeners}
                title="Drag column"
              >
                <GripVertical size={15} />
              </button>

              <button
                type="button"
                className="icon-btn tiny"
                onClick={() => onEditList(list)}
                title="Edit column"
              >
                <MoreHorizontal size={17} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="column-dropzone">
        <SortableContext
          items={taskIds}
          strategy={verticalListSortingStrategy}
        >
          {cards.map((card) => (
            <SortableTask
              key={card.id}
              card={card}
              onEdit={onEditTask}
              canEdit={canEdit}
            />
          ))}
        </SortableContext>

        {!cards.length && (
          <div className="column-empty">
            <Circle size={17} />
            <span>Drop a task here</span>
          </div>
        )}
      </div>

      {canEdit && (
        <button
          type="button"
          className="add-task-btn"
          onClick={() => onAdd(list)}
        >
          <Plus size={16} />
          Add a task
        </button>
      )}
    </section>
  )
}


// --------------------------------------------------
// MAIN BOARD COMPONENT
// --------------------------------------------------

export default function BoardView({ board, onBack }) {
  const { user } = useAuth()

  // Board data
  const [lists, setLists] = useState([])
  const [cardsByList, setCardsByList] = useState({})

  // Loading states
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyMember, setBusyMember] = useState(false)
  const [loadingMembers, setLoadingMembers] = useState(false)

  // Error
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('ALL')

  // Task modal
  const [taskModal, setTaskModal] = useState(null)

  // List modal
  const [listModal, setListModal] = useState(false)
  const [listTitle, setListTitle] = useState('')

  // Members
  const [showMembers, setShowMembers] = useState(false)
  const [members, setMembers] = useState([])
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState('MEMBER')

  // Permissions
  const [role, setRole] = useState(
    board.owner === user?.username ? 'OWNER' : 'MEMBER'
  )

  const canEdit = role !== 'VIEWER'
  const isOwner = role === 'OWNER'


  // --------------------------------------------------
  // DRAG SENSORS
  // --------------------------------------------------

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )


  // --------------------------------------------------
  // LOAD BOARD
  // --------------------------------------------------

  const loadBoard = useCallback(async ({ showLoader = false } = {}) => {
    if (showLoader) {
      setLoading(true)
    }

    setError('')

    try {
      const { data } = await api.get(`/boards/${board.id}/lists/`)

      const nextLists = unwrap(data).sort(
        (a, b) => a.position - b.position
      )

      const cardResults = await Promise.all(
        nextLists.map((list) =>
          api.get(`/boards/${board.id}/lists/${list.id}/cards/`)
        )
      )

      const nextCards = {}

      nextLists.forEach((list, index) => {
        nextCards[list.id] = unwrap(cardResults[index].data).sort(
          (a, b) => a.position - b.position
        )
      })

      setLists(nextLists)
      setCardsByList(nextCards)
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Unable to load this board. Please check your API routes.'
        )
      )
    } finally {
      if (showLoader) {
        setLoading(false)
      }
    }
  }, [board.id])


  useEffect(() => {
    loadBoard({ showLoader: true })
  }, [loadBoard])


  // --------------------------------------------------
  // USER ROLE
  // --------------------------------------------------

  useEffect(() => {
    if (board.owner === user?.username) {
      setRole('OWNER')
      return
    }

    setRole(board.current_user_role || 'MEMBER')
  }, [board, user])


  // --------------------------------------------------
  // FILTER CARDS
  // --------------------------------------------------

  const visibleCards = useMemo(() => {
    const result = {}

    Object.entries(cardsByList).forEach(([listId, cards]) => {
      result[listId] = cards.filter((card) => {
        const searchText = `${card.title} ${
          card.description || ''
        }`.toLowerCase()

        const matchesSearch = searchText.includes(search.toLowerCase())

        const matchesPriority =
          priorityFilter === 'ALL' ||
          card.priority === priorityFilter

        return matchesSearch && matchesPriority
      })
    })

    return result
  }, [cardsByList, search, priorityFilter])


  // --------------------------------------------------
  // REFRESH BOARD
  // --------------------------------------------------

  const refresh = useCallback(() => {
    return loadBoard()
  }, [loadBoard])


  // --------------------------------------------------
  // CREATE / UPDATE TASK
  // --------------------------------------------------

  const saveTask = async (form) => {
    if (!canEdit || !taskModal?.list || saving) return

    setSaving(true)
    setError('')

    try {
      if (taskModal.card) {
        await api.patch(
          `/boards/${board.id}/cards/${taskModal.card.id}/`,
          form
        )
      } else {
        await api.post(
          `/boards/${board.id}/lists/${taskModal.list.id}/cards/`,
          form
        )
      }

      setTaskModal(null)

      await refresh()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save task.'))
    } finally {
      setSaving(false)
    }
  }


  // --------------------------------------------------
  // DELETE TASK
  // --------------------------------------------------

  const deleteTask = async () => {
    if (!canEdit || !taskModal?.card || saving) return

    if (!window.confirm('Delete this task?')) return

    setSaving(true)
    setError('')

    try {
      await api.delete(
        `/boards/${board.id}/cards/${taskModal.card.id}/`
      )

      setTaskModal(null)

      await refresh()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete task.'))
    } finally {
      setSaving(false)
    }
  }


  // --------------------------------------------------
  // CREATE LIST
  // --------------------------------------------------

  const createList = async (event) => {
    event.preventDefault()

    if (!canEdit || saving || !listTitle.trim()) return

    setSaving(true)
    setError('')

    try {
      await api.post(`/boards/${board.id}/lists/`, {
        title: listTitle.trim(),
      })

      setListModal(false)
      setListTitle('')

      await refresh()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create list.'))
    } finally {
      setSaving(false)
    }
  }


  // --------------------------------------------------
  // EDIT LIST
  // --------------------------------------------------

  const editList = async (list) => {
    if (!canEdit || saving) return

    const title = window.prompt('Rename this list:', list.title)

    if (!title?.trim() || title.trim() === list.title) return

    setSaving(true)
    setError('')

    try {
      await api.patch(
        `/boards/${board.id}/lists/${list.id}/`,
        {
          title: title.trim(),
        }
      )

      await refresh()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not rename list.'))
    } finally {
      setSaving(false)
    }
  }


  // --------------------------------------------------
  // DRAG AND DROP
  // --------------------------------------------------

  const handleDragEnd = async ({ active, over }) => {
    if (!canEdit || !over || active.id === over.id) return

    const activeData = active.data.current
    const overData = over.data.current

    if (!activeData || !overData) return

    setError('')

    try {
      // ----------------------------------------------
      // REORDER LISTS
      // ----------------------------------------------

      if (
        activeData.type === 'list' &&
        overData.type === 'list'
      ) {
        const from = lists.findIndex(
          (list) => list.id === activeData.listId
        )

        const to = lists.findIndex(
          (list) => list.id === overData.listId
        )

        if (from < 0 || to < 0) return

        const reordered = arrayMove(lists, from, to)

        setLists(reordered)

        try {
          await api.post(
            `/boards/${board.id}/lists/${activeData.listId}/reorder/`,
            {
              position: to,
            }
          )
        } catch (err) {
          await refresh()
          throw err
        }

        await refresh()
        return
      }


      // ----------------------------------------------
      // MOVE / REORDER CARDS
      // ----------------------------------------------

      if (activeData.type === 'card') {
        const sourceListId = activeData.listId

        const targetListId =
          overData.type === 'card'
            ? overData.listId
            : overData.type === 'list'
              ? overData.listId
              : null

        if (!targetListId) return

        const sourceCards = cardsByList[sourceListId] || []
        const targetCards = cardsByList[targetListId] || []

        const sourceIndex = sourceCards.findIndex(
          (card) => card.id === activeData.cardId
        )

        if (sourceIndex < 0) return

        // Find the position of the card being dropped on.
        let position = targetCards.length

        if (overData.type === 'card') {
          const overIndex = targetCards.findIndex(
            (card) => card.id === overData.cardId
          )

          if (overIndex < 0) return

          position = overIndex
        }

        // Moving inside the same list.
        if (sourceListId === targetListId) {
          const reordered = arrayMove(
            sourceCards,
            sourceIndex,
            position
          )

          setCardsByList((previous) => ({
            ...previous,
            [sourceListId]: reordered,
          }))
        }

        await api.post(
          `/boards/${board.id}/cards/${activeData.cardId}/reorder/`,
          {
            target_list_id: targetListId,
            position,
          }
        )

        await refresh()
      }
    } catch (err) {
      setError(
        getErrorMessage(err, 'Reordering failed. The board was refreshed.')
      )

      await refresh()
    }
  }


  // --------------------------------------------------
  // LOAD MEMBERS
  // --------------------------------------------------

  const loadMembers = async () => {
    setLoadingMembers(true)

    try {
      const { data } = await api.get(
        `/boards/${board.id}/members/`
      )

      setMembers(unwrap(data))
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Could not load board members.'
        )
      )
    } finally {
      setLoadingMembers(false)
    }
  }


  const openMembers = () => {
    setShowMembers(true)
    loadMembers()
  }


  // --------------------------------------------------
  // INVITE MEMBER
  // --------------------------------------------------

  const inviteMember = async (event) => {
    event.preventDefault()

    if (!isOwner || busyMember || !memberEmail.trim()) return

    setBusyMember(true)
    setError('')

    try {
      await api.post(
        `/boards/${board.id}/members/`,
        {
          email: memberEmail.trim(),
          role: memberRole,
        }
      )

      setMemberEmail('')

      await loadMembers()
    } catch (err) {
      const emailError = err.response?.data?.email?.[0]

      setError(
        emailError ||
        getErrorMessage(err, 'Could not add this member.')
      )
    } finally {
      setBusyMember(false)
    }
  }


  // --------------------------------------------------
  // UPDATE MEMBER ROLE
  // --------------------------------------------------

  const updateMember = async (member, roleValue) => {
    if (!isOwner || busyMember || member.role === roleValue) return

    setBusyMember(true)
    setError('')

    try {
      await api.patch(
        `/boards/${board.id}/members/${member.id}/`,
        {
          role: roleValue,
        }
      )

      await loadMembers()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Could not update member role.')
      )
    } finally {
      setBusyMember(false)
    }
  }


  // --------------------------------------------------
  // REMOVE MEMBER
  // --------------------------------------------------

  const removeMember = async (member) => {
    if (!isOwner || busyMember) return

    if (!window.confirm(`Remove ${member.username} from this board?`)) {
      return
    }

    setBusyMember(true)
    setError('')

    try {
      await api.delete(
        `/boards/${board.id}/members/${member.id}/`
      )

      await loadMembers()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Could not remove member.')
      )
    } finally {
      setBusyMember(false)
    }
  }


  // --------------------------------------------------
  // COUNTS
  // --------------------------------------------------

  const totalCards = Object.values(cardsByList).reduce(
    (sum, cards) => sum + cards.length,
    0
  )


  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="app-shell board-shell">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <span className="brand-mark">
            <span className="brand-glyph">f</span>
          </span>
          flowboard
        </div>

        <button
          type="button"
          className="back-workspace"
          onClick={onBack}
        >
          <ArrowLeft size={16} />
          All boards
        </button>

        <div className="side-label">CURRENT BOARD</div>

        <div className="current-board-nav">
          <span className="board-dot violet" />
          <b>{board.title}</b>
        </div>

        <div className="side-label side-label-spaced">
          BOARD TOOLS
        </div>

        <button type="button" className="side-link active">
          <LayoutGridIcon />
          Board view
        </button>

        <button
          type="button"
          className="side-link"
          onClick={openMembers}
        >
          <Users size={17} />
          Members
        </button>

        <div className="sidebar-bottom">

          <div className="workspace-note">
            <Sparkles size={16} />
            <span>
              Small steps add up
              <br />
              to big progress.
            </span>
          </div>

          <div className="profile-mini">
            <div className="avatar">
              {(user?.username || 'U').slice(0, 1).toUpperCase()}
            </div>

            <div className="profile-text">
              <b>{user?.username}</b>
              <small>{role.toLowerCase()} access</small>
            </div>
          </div>

        </div>
      </aside>


      {/* MAIN AREA */}

      <main className="main-area board-main">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="breadcrumbs">
            <button type="button" onClick={onBack}>
              Boards
            </button>

            <b>/</b>

            <strong>{board.title}</strong>
          </div>

          <div className="topbar-actions">

            <div className="search-box board-search">
              <Search size={16} />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a task..."
              />
            </div>

            <div className="avatar avatar-top">
              {(user?.username || 'U').slice(0, 1).toUpperCase()}
            </div>

          </div>
        </header>


        {/* BOARD CONTENT */}

        <div className="board-content">

          {/* BOARD TITLE */}

          <div className="board-title-row">

            <div>
              <div className="eyebrow">
                <span className="live-dot" />
                PROJECT BOARD
              </div>

              <h1>{board.title}</h1>

              <p>
                {board.description ||
                  'A shared space to turn plans into progress.'}
              </p>
            </div>

            <div className="board-actions">

              <div className="avatar-stack">
                <span>
                  {(user?.username || 'U').slice(0, 1).toUpperCase()}
                </span>

                <span>
                  <Users size={13} />
                </span>
              </div>

              <button
                type="button"
                className="btn btn-outline"
                onClick={openMembers}
              >
                <Users size={16} />
                Share
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={!canEdit || saving}
                onClick={() => setListModal(true)}
              >
                <Plus size={16} />
                Add list
              </button>

            </div>
          </div>


          {/* TOOLBAR */}

          <div className="board-toolbar">

            <div className="board-summary">

              <span>
                <span className="summary-dot" />
                {lists.length} lists
              </span>

              <i />

              <span>{totalCards} tasks</span>

              <i />

              <span className="role-chip">
                {role.toLowerCase()}
              </span>

            </div>

            <div className="toolbar-filters">

              <label className="filter-select">
                <SlidersHorizontal size={15} />

                <select
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value)
                  }
                >
                  <option value="ALL">All priorities</option>
                  <option value="HIGH">High priority</option>
                  <option value="MEDIUM">Medium priority</option>
                  <option value="LOW">Low priority</option>
                </select>

                <ChevronDown size={14} />
              </label>

              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={refresh}
                disabled={loading}
              >
                <Sparkles size={14} />
                Refresh
              </button>

            </div>
          </div>


          {/* ERROR */}

          {error && (
            <div className="inline-error board-error">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError('')}
              >
                <X size={15} />
              </button>
            </div>
          )}


          {/* BOARD */}

          {loading ? (

            <div className="board-loading">
              {[1, 2, 3].map((item) => (
                <div className="skeleton-column" key={item} />
              ))}
            </div>

          ) : (

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragEnd={handleDragEnd}
            >

              <SortableContext
                items={lists.map((list) => `list-${list.id}`)}
                strategy={horizontalListSortingStrategy}
              >

                <div className="columns-scroller">

                  {lists.map((list, index) => (

                    <SortableColumn
                      key={list.id}
                      list={list}
                      cards={visibleCards[list.id] || []}
                      index={index}
                      canEdit={canEdit}

                      onAdd={(item) => {
                        setTaskModal({ list: item })
                      }}

                      onEditTask={(card) => {
                        if (!canEdit) return

                        const parentList = lists.find(
                          (item) => item.id === card.board_list
                        )

                        if (!parentList) {
                          setError('Could not find the task list.')
                          return
                        }

                        setTaskModal({
                          list: parentList,
                          card,
                        })
                      }}

                      onEditList={editList}
                    />

                  ))}

                  {canEdit && (
                    <button
                      type="button"
                      className="add-column"
                      onClick={() => setListModal(true)}
                    >
                      <Plus size={17} />
                      Add another list
                    </button>
                  )}

                </div>

              </SortableContext>

            </DndContext>

          )}


          {!canEdit && (
            <div className="viewer-notice">
              You're viewing this board as a viewer. Editing is disabled.
            </div>
          )}


          <footer className="board-footer">
            <span>Drag tasks to keep the momentum going.</span>
            <span>LAST SYNCED JUST NOW</span>
          </footer>

        </div>
      </main>


      {/* TASK MODAL */}

      {taskModal && (
        <TaskModal
          initial={taskModal.card}
          onClose={() => {
            if (!saving) setTaskModal(null)
          }}
          onSave={saveTask}
          onDelete={deleteTask}
          busy={saving}
        />
      )}


      {/* CREATE LIST MODAL */}

      {listModal && (
        <Modal
          title="Add a list"
          subtitle="Create another stage for your workflow."
          onClose={() => {
            if (!saving) setListModal(false)
          }}
        >
          <form className="modal-form" onSubmit={createList}>

            <label>
              List name

              <input
                autoFocus
                value={listTitle}
                onChange={(event) => setListTitle(event.target.value)}
                placeholder="e.g. In review"
                required
                maxLength={100}
                disabled={saving}
              />
            </label>

            <div className="modal-actions">

              <span className="action-spacer" />

              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setListModal(false)}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || !listTitle.trim()}
              >
                {saving ? 'Creating...' : 'Create list'}
              </button>

            </div>
          </form>
        </Modal>
      )}


      {/* MEMBERS MODAL */}

      {showMembers && (
        <Modal
          title="Board members"
          subtitle="Invite teammates and manage their access."
          onClose={() => {
            if (!busyMember) setShowMembers(false)
          }}
          wide
        >

          <div className="members-panel">

            {isOwner && (
              <form
                className="invite-form"
                onSubmit={inviteMember}
              >

                <input
                  type="email"
                  value={memberEmail}
                  onChange={(event) =>
                    setMemberEmail(event.target.value)
                  }
                  placeholder="teammate@company.com"
                  required
                  disabled={busyMember}
                />

                <select
                  value={memberRole}
                  onChange={(event) =>
                    setMemberRole(event.target.value)
                  }
                  disabled={busyMember}
                >
                  <option value="MEMBER">Member</option>
                  <option value="VIEWER">Viewer</option>
                </select>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busyMember || !memberEmail.trim()}
                >
                  <Plus size={15} />
                  {busyMember ? 'Please wait...' : 'Invite'}
                </button>

              </form>
            )}

            {!isOwner && (
              <p className="member-readonly-note">
                Only the board owner can manage membership.
              </p>
            )}


            <div className="member-list">

              {loadingMembers ? (

                <div className="member-empty">
                  Loading members...
                </div>

              ) : (

                <>
                  {members.map((member) => (

                    <div className="member-row" key={member.id}>

                      <div className="avatar">
                        {(member.username || 'U')
                          .slice(0, 1)
                          .toUpperCase()}
                      </div>

                      <div className="member-info">
                        <b>{member.username}</b>
                        <small>{member.user_email}</small>
                      </div>

                      {isOwner ? (

                        <>
                          <select
                            value={member.role}
                            onChange={(event) =>
                              updateMember(member, event.target.value)
                            }
                            disabled={busyMember}
                          >
                            <option value="MEMBER">Member</option>
                            <option value="VIEWER">Viewer</option>
                          </select>

                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => removeMember(member)}
                            disabled={busyMember}
                            title="Remove member"
                          >
                            <X size={16} />
                          </button>
                        </>

                      ) : (

                        <span className="role-chip">
                          {member.role}
                        </span>

                      )}

                    </div>

                  ))}

                  {!members.length && (
                    <div className="member-empty">
                      No members have been added yet.
                    </div>
                  )}
                </>

              )}

            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}


// --------------------------------------------------
// SMALL ICON COMPONENT
// --------------------------------------------------

function LayoutGridIcon() {
  return (
    <span className="grid-icon">
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}
