import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
export default function Login() {
  const { session } = useAuth()
  const [setup, setSetup] = useState(false)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { supabase.rpc('needs_setup').then(r => setSetup(r.data === true)) }, [])
  if (session) return <Navigate to="/dashboard" replace />
  const submit = async (e: any) => {
    e.preventDefault(); setBusy(true); setErr(''); setInfo('')
    if (setup) {
      const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } })
      if (error) setErr(error.message)
      else if (!data.session) setInfo('Cuenta creada. Si Supabase tiene activada la confirmación por correo, desactívala (ver guía) o confirma el correo e ingresa.')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      if (error) setErr('Correo o contraseña incorrectos')
    }
    setBusy(false)
  }
  return <div className="center"><form className="card" onSubmit={submit}>
    <div className="brand" style={{ color: 'var(--ink)', marginBottom: '1rem' }}><span className="strata"><i /><i /><i /></span><b>RDM</b><small>Repositorio Documental Minero</small></div>
    <h2 style={{ marginTop: 0 }}>{setup ? 'Crear el administrador inicial' : 'Ingresar'}</h2>
    {setup && <p className="sub">Es la primera vez que se abre el sistema. Esta cuenta será el administrador general.</p>}
    {setup && <><label>Nombre completo</label><input required style={{ width: '100%' }} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></>}
    <label>Correo</label><input type="email" required style={{ width: '100%' }} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
    <label>Contraseña {setup && '(mínimo 8 caracteres)'}</label><input type="password" required minLength={setup ? 8 : 1} style={{ width: '100%' }} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
    {err && <p className="err">{err}</p>}{info && <p className="okmsg">{info}</p>}
    <p><button disabled={busy} style={{ width: '100%' }}>{setup ? 'Crear administrador' : 'Ingresar'}</button></p>
  </form></div>
}
