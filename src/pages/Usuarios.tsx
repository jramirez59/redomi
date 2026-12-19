import { useEffect, useState } from 'react'
import { supabase, tempClient } from '../lib/supabase'
import { useAuth, ROLE_LABEL } from '../lib/auth'
const ROLES = ['admin_general', 'admin_cuentas', 'responsable_area', 'autorizado', 'invitado']
const blank = { full_name: '', email: '', password: '', role: 'autorizado', areas: [] as string[], until: '' }
export default function Usuarios() {
  const { isAdmin, profile: me } = useAuth()
  const [list, setList] = useState<any[]>([]); const [areas, setAreas] = useState<any[]>([]); const [perms, setPerms] = useState<any[]>([])
  const [f, setF] = useState<any>(blank); const [ed, setEd] = useState<any>(null); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const roles = ROLES.filter(r => isAdmin || r !== 'admin_general')
  const load = async () => {
    setList((await supabase.from('profiles').select('*').order('created_at')).data || [])
    setAreas((await supabase.from('areas').select('*').eq('active', true)).data || [])
    setPerms((await supabase.from('user_permissions').select('*')).data || [])
  }
  useEffect(() => { load() }, [])
  const setAreasFor = async (uid: string, ids: string[]) => {
    await supabase.from('user_permissions').delete().eq('user_id', uid)
    if (ids.length) { const { error } = await supabase.from('user_permissions').insert(ids.map(area_id => ({ user_id: uid, area_id }))); if (error) throw error }
  }
  const create = async (e: any) => {
    e.preventDefault(); setBusy(true); setMsg('')
    try {
      if (f.role === 'invitado' && !f.until) throw new Error('Indica la fecha de vencimiento del invitado')
      const { data, error } = await tempClient().auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.full_name } } })
      if (error) throw error
      if (!data.user || data.user.identities?.length === 0) throw new Error('Ese correo ya está registrado')
      const up = await supabase.from('profiles').update({ full_name: f.full_name, role: f.role, active: true }).eq('id', data.user.id).select()
      if (up.error) throw up.error
      if (!up.data?.length) throw new Error('No se pudo activar la cuenta')
      if (f.role !== 'admin_cuentas' && f.role !== 'invitado') await setAreasFor(data.user.id, f.areas)
      if (f.role === 'invitado') { const g = await supabase.from('guest_access').insert({ user_id: data.user.id, valid_until: f.until + 'T23:59:59', active: true }); if (g.error) throw g.error }
      setF(blank); setMsg('Usuario creado. Ya puede ingresar con su correo y contraseña.'); load()
    } catch (er: any) { setMsg(er.message) }
    setBusy(false)
  }
  const save = async () => {
    setMsg('')
    try {
      const up = await supabase.from('profiles').update({ full_name: ed.full_name, role: ed.role, active: ed.active }).eq('id', ed.id)
      if (up.error) throw up.error
      await setAreasFor(ed.id, ed.areas); setEd(null); load()
    } catch (er: any) { setMsg(er.message) }
  }
  const Areas = ({ v, on }: any) => <div className="checks">{areas.map(a => <label key={a.id}><input type="checkbox" checked={v.includes(a.id)} onChange={e => on(e.target.checked ? [...v, a.id] : v.filter((x: string) => x !== a.id))} />{a.name}</label>)}</div>
  return <>
    <h1>Usuarios</h1><p className="sub">Crea cuentas y define el rol y las áreas de cada persona.</p>
    <form className="card" onSubmit={create}><h3>Crear usuario</h3><div className="row">
      <div><label>Nombre completo</label><input required value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></div>
      <div><label>Correo</label><input type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
      <div><label>Contraseña (mín. 8)</label><input type="text" required minLength={8} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
      <div><label>Rol</label><select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{roles.map(r => <option key={r} value={r}>{ROLE_LABEL[r as keyof typeof ROLE_LABEL]}</option>)}</select></div>
      {f.role === 'invitado' && <div><label>Vence el</label><input type="date" required value={f.until} onChange={e => setF({ ...f, until: e.target.value })} /></div>}</div>
      {!['admin_cuentas', 'invitado'].includes(f.role) && f.role !== 'admin_general' && <><label>Áreas autorizadas</label><Areas v={f.areas} on={(a: string[]) => setF({ ...f, areas: a })} /></>}
      <p><button disabled={busy}>Crear usuario</button></p></form>
    {msg && <p className={msg.startsWith('Usuario') ? 'okmsg' : 'err'}>{msg}</p>}
    <div className="scroll"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Áreas</th><th></th></tr></thead><tbody>
      {list.map(u => ed?.id === u.id ? <tr key={u.id}><td><input value={ed.full_name} onChange={e => setEd({ ...ed, full_name: e.target.value })} /></td><td>{u.email}</td>
        <td><select value={ed.role} onChange={e => setEd({ ...ed, role: e.target.value })}>{roles.map(r => <option key={r} value={r}>{ROLE_LABEL[r as keyof typeof ROLE_LABEL]}</option>)}</select></td>
        <td><label className="checks"><input type="checkbox" checked={ed.active} onChange={e => setEd({ ...ed, active: e.target.checked })} />Activo</label></td>
        <td><Areas v={ed.areas} on={(a: string[]) => setEd({ ...ed, areas: a })} /></td><td><button onClick={save}>Guardar</button> <button className="ghost" onClick={() => setEd(null)}>Cancelar</button></td></tr>
        : <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{ROLE_LABEL[u.role as keyof typeof ROLE_LABEL]}</td><td>{u.active ? 'Activo' : 'Inactivo'}</td>
          <td>{perms.filter(p => p.user_id === u.id).map(p => areas.find(a => a.id === p.area_id)?.name).join(', ') || '—'}</td>
          <td>{u.id !== me?.id && (isAdmin || u.role !== 'admin_general') && <button className="ghost" onClick={() => setEd({ ...u, areas: perms.filter(p => p.user_id === u.id).map(p => p.area_id) })}>Editar</button>}</td></tr>)}</tbody></table></div>
  </>
}
