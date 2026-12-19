import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
export default function Invitados() {
  const { isAdmin, canAccounts } = useAuth()
  const [guests, setGuests] = useState<any[]>([]); const [open, setOpen] = useState(''); const [docs, setDocs] = useState<any[]>([]); const [assigned, setAssigned] = useState<string[]>([]); const [msg, setMsg] = useState('')
  const load = async () => {
    const p = (await supabase.from('profiles').select('id,full_name,email,active').eq('role', 'invitado')).data || []
    const g = (await supabase.from('guest_access').select('*')).data || []
    setGuests(p.map(x => ({ ...x, acc: g.find(a => a.user_id === x.id) })))
  }
  useEffect(() => { load() }, [])
  const setUntil = async (g: any, v: string) => {
    const { error } = await supabase.from('guest_access').update({ valid_until: v + 'T23:59:59' }).eq('user_id', g.id)
    setMsg(error ? error.message : 'Vencimiento actualizado'); load()
  }
  const toggleActive = async (g: any) => { const { error } = await supabase.from('profiles').update({ active: !g.active }).eq('id', g.id); setMsg(error ? error.message : ''); load() }
  const openDocs = async (id: string) => {
    if (open === id) return setOpen('')
    setOpen(id)
    setDocs((await supabase.from('documents').select('id,title,code').eq('status', 'publicado').order('title')).data || [])
    setAssigned(((await supabase.from('guest_document_access').select('document_id').eq('guest_user_id', id).eq('active', true)).data || []).map(x => x.document_id))
  }
  const assign = async (gid: string, did: string, on: boolean) => {
    const { error } = await supabase.from('guest_document_access').upsert({ guest_user_id: gid, document_id: did, active: on }, { onConflict: 'guest_user_id,document_id' })
    if (error) return setMsg(error.message)
    setAssigned(on ? [...assigned, did] : assigned.filter(x => x !== did))
  }
  return <>
    <h1>Invitados</h1><p className="sub">Las cuentas de invitado se crean en Usuarios (rol Invitado). Aquí se define su vencimiento{isAdmin && ' y los documentos que pueden ver'}.</p>
    {msg && <p className="okmsg">{msg}</p>}
    {guests.length === 0 && <div className="card">Todavía no hay invitados.</div>}
    {guests.map(g => <div className="card" key={g.id}>
      <div className="row" style={{ alignItems: 'center' }}><span><b>{g.full_name}</b><br /><small>{g.email} · {g.active ? 'Activo' : 'Inactivo'}</small></span>
        <span><label>Vence el</label><input type="date" disabled={!canAccounts} defaultValue={g.acc?.valid_until?.slice(0, 10)} onBlur={e => e.target.value && setUntil(g, e.target.value)} /></span>
        {canAccounts && <button className="ghost" onClick={() => toggleActive(g)}>{g.active ? 'Desactivar' : 'Activar'}</button>}
        {isAdmin && <button onClick={() => openDocs(g.id)}>Documentos</button>}</div>
      {open === g.id && <div className="checks" style={{ marginTop: '.8rem', flexDirection: 'column' }}>
        {docs.length === 0 && <span>No hay documentos publicados.</span>}
        {docs.map(d => <label key={d.id}><input type="checkbox" checked={assigned.includes(d.id)} onChange={e => assign(g.id, d.id, e.target.checked)} />{d.title} <small>({d.code || 'sin código'})</small></label>)}</div>}</div>)}
  </>
}
