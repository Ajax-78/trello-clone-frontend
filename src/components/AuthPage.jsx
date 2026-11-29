import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, Layers3, LockKeyhole, Mail, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm_password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const change = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'register') await register(form)
      else await login({ username: form.username, password: form.password })
    } catch (err) {
      const data = err.response?.data
      setError(typeof data === 'string' ? data : Object.entries(data || {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : JSON.stringify(value)}`).join(' · ') || 'Unable to sign in. Check your API server and credentials.')
    } finally { setBusy(false) }
  }

  return (
    <main className="auth-shell">
      <section className="auth-art">
        <div className="brand brand-light"><span className="brand-mark"><Layers3 size={19}/></span> flowboard</div>
        <div className="art-copy">
          <span className="eyebrow light-eyebrow"><Sparkles size={14}/> YOUR TEAM'S WORKSPACE</span>
          <h1>Make room for<br/><em>great work.</em></h1>
          <p>Bring projects, people, and progress together in one calm, clear workspace.</p>
          <div className="art-preview">
            <div className="preview-top"><span/><span/><span/><small>Product launch</small></div>
            <div className="preview-columns">
              <div><b>To do</b><i/><i/><i/></div>
              <div><b>In progress</b><i/><i/></div>
              <div><b>Done</b><i/><i/></div>
            </div>
            <div className="preview-glow"/>
          </div>
        </div>
        <div className="art-footer"><span>Clarity for every next step.</span><span>01 / 03</span></div>
      </section>
      <section className="auth-panel">
        <div className="auth-mobile-brand brand"><span className="brand-mark"><Layers3 size={19}/></span> flowboard</div>
        <div className="auth-card">
          <div className="auth-heading">
            <span className="eyebrow">WELCOME {mode === 'login' ? 'BACK' : 'ABOARD'}</span>
            <h2>{mode === 'login' ? 'Sign in to Flowboard' : 'Create your account'}</h2>
            <p>{mode === 'login' ? 'Pick up where your team left off.' : 'Start organizing your work in minutes.'}</p>
          </div>
          <form onSubmit={submit} className="auth-form">
            <label>Username<div className="input-wrap"><Mail size={17}/><input value={form.username} onChange={change('username')} placeholder="Your username" autoComplete="username" required/></div></label>
            {mode === 'register' && <label>Email address<div className="input-wrap"><Mail size={17}/><input type="email" value={form.email} onChange={change('email')} placeholder="you@company.com" required/></div></label>}
            <label>Password<div className="input-wrap"><LockKeyhole size={17}/><input type="password" value={form.password} onChange={change('password')} placeholder="At least 8 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8}/></div></label>
            {mode === 'register' && <label>Confirm password<div className="input-wrap"><LockKeyhole size={17}/><input type="password" value={form.confirm_password} onChange={change('confirm_password')} placeholder="Repeat your password" required minLength={8}/></div></label>}
            {error && <div className="form-error">{error}</div>}
            <button className="btn btn-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowUpRight size={17}/></button>
          </form>
          <div className="auth-switch">{mode === 'login' ? "Don't have an account?" : 'Already have an account?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'Create one' : 'Sign in'}</button></div>
          <div className="secure-note"><CheckCircle2 size={15}/> Your workspace is private and secure.</div>
        </div>
        <span className="auth-copyright">© 2026 Flowboard · Thoughtful work, together.</span>
      </section>
    </main>
  )
}
