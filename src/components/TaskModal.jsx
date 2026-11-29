import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import Modal from './Modal'

export default function TaskModal({ initial, onClose, onSave, onDelete, busy }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    priority: initial?.priority || 'MEDIUM',
    due_date: initial?.due_date || '',
  })
  const change = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }))
  const submit = async (event) => {
  event.preventDefault()

  await onSave({
    ...form,
    due_date: form.due_date || null,
  })
}

  return (
    <Modal title={initial ? 'Edit task' : 'Create a task'} subtitle="Give this work a clear next step." onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Task title<input autoFocus value={form.title} onChange={change('title')} placeholder="e.g. Prepare launch checklist" required maxLength={200}/></label>
        <label>Description<textarea value={form.description} onChange={change('description')} placeholder="Add a little context…" rows={4}/></label>
        <div className="form-grid">
          <label>Priority<select value={form.priority} onChange={change('priority')}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
          <label>Due date<span className="date-input"><CalendarDays size={16}/><input type="date" value={form.due_date || ''} onChange={change('due_date')}/></span></label>
        </div>
        <div className="modal-actions">
          {initial && <button type="button" className="btn btn-danger-ghost" onClick={onDelete}>Delete task</button>}
          <span className="action-spacer"/>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create task'}</button>
        </div>
      </form>
    </Modal>
  )
}
