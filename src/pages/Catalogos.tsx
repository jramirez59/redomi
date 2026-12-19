import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
export default function Catalogos({ kind }: { kind: 'areas' | 'ubicaciones' }) {
  const { role } = useAuth()
  const [areas, setAreas] = useState<any[]>([]); const [deps, setDeps] = useState<any[]>([]); const [locs, setLocs] = useState<any[]>([])
  const [n, setN] = useState(''); const [dn, setDn] = useState({ name: '', area: '' }); const [ln, setLn] = useState({ name: '', parent: '' }); const [msg, setMsg] = useState('')
  const load = async () => {
    if (kind === 'areas') { setAreas((await supabase.from('areas').select('*').order('name')).data || []); setDeps((await supabase.from('departments').select('*').order('name')).data || []) }
    else setLocs((await supabase.from('locations').select('*').order('name')).data || [])
  }
  useEffect(() => { load() }, [kind])
  const run = async (p: any) => { const { error } = await p; setMsg(error?.message || ''); load() }
  if (kind === 'areas') return <>
    <h1>Áreas y departamentos</h1><p className="sub">Se pueden agregar nuevas áreas y departamentos sin tocar el código.</p>
    <form className="card" onSubmit={e => { e.preventDefault(); run(supabase.from('areas').insert({ name: n })); setN('') }}><div className="row"><div><label>Nueva área</label><input required value={n} onChange={e => setN(e.target.value)} /></div><button>Agregar</button></div></form>
    <form className="card" onSubmit={e => { e.preventDefault(); run(supabase.from('departments').insert({ name: dn.name, area_id: dn.area })); setDn({ ...dn, name: '' }) }}><div className="row">
      <div><label>Área</label><select required value={dn.area} onChange={e => setDn({ ...dn, area: e.target.value })}><option value="">Elegir…</option>{areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
      <div><label>Nuevo departamento</label><input required value={dn.name} onChange={e => setDn({ ...dn, name: e.target.value })} /></div><button>Agregar</button></div></form>
    {msg && <p className="err">{msg}</p>}
    {areas.map(a => <div className="card" key={a.id}><h3>{a.name} {!a.active && '(inactiva)'} <button className="ghost" onClick={() => run(supabase.from('areas').update({ active: !a.active }).eq('id', a.id))}>{a.active ? 'Desactivar' : 'Activar'}</button></h3>
      <div className="list">{deps.filter(d => d.area_id === a.id).map(d => <div className="item" key={d.id}><span>{d.name} {!d.active && '(inactivo)'}</span><button className="ghost" onClick={() => run(supabase.from('departments').update({ active: !d.active }).eq('id', d.id))}>{d.active ? 'Desactivar' : 'Activar'}</button></div>)}</div></div>)}</>
  return <>
    <h1>Ubicaciones</h1><p className="sub">Mina, campamento, planta, proyectos… pueden tener ubicaciones dentro de otras.</p>
    <form className="card" onSubmit={e => { e.preventDefault(); run(supabase.from('locations').insert({ name: ln.name, parent_id: ln.parent || null })); setLn({ name: '', parent: '' }) }}><div className="row">
      <div><label>Nueva ubicación</label><input required value={ln.name} onChange={e => setLn({ ...ln, name: e.target.value })} /></div>
      <div><label>Dentro de</label><select value={ln.parent} onChange={e => setLn({ ...ln, parent: e.target.value })}><option value="">(nivel principal)</option>{locs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div><button>Agregar</button></div></form>
    {msg && <p className="err">{msg}</p>}
    <div className="list">{locs.map(l => <div className="item" key={l.id}><span>{l.parent_id ? '↳ ' : ''}<b>{l.name}</b> <small>{l.parent_id && locs.find(x => x.id === l.parent_id)?.name}</small> {!l.active && '(inactiva)'}</span>
      <button className="ghost" onClick={() => run(supabase.from('locations').update({ active: !l.active }).eq('id', l.id))}>{l.active ? 'Desactivar' : 'Activar'}</button></div>)}</div></>
}
