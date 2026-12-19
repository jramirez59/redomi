import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge, TIPOS, clean } from '../components'
export default function Busqueda() {
  const { isAdmin, isResp } = useAuth()
  const [areas, setAreas] = useState<any[]>([]); const [locs, setLocs] = useState<any[]>([])
  const [f, setF] = useState({ q: '', area: '', tipo: '', loc: '', status: '', from: '', to: '' })
  const [res, setRes] = useState<any[] | null>(null)
  useEffect(() => { supabase.from('areas').select('*').then(r => setAreas(r.data || [])); supabase.from('locations').select('*').then(r => setLocs(r.data || [])) }, [])
  const go = async (e: any) => {
    e.preventDefault()
    let q = supabase.from('documents').select('id,title,code,doc_type,status,created_at,areas(name)').order('title').limit(100)
    const t = clean(f.q)
    if (t) {
      const kw = await supabase.from('document_keywords').select('document_id').ilike('keyword', `%${t}%`)
      const ids = (kw.data || []).map(k => k.document_id)
      q = q.or(`title.ilike.%${t}%,code.ilike.%${t}%,description.ilike.%${t}%${ids.length ? `,id.in.(${ids.join(',')})` : ''}`)
    }
    if (f.area) q = q.eq('area_id', f.area)
    if (f.tipo) q = q.eq('doc_type', f.tipo)
    if (f.status) q = q.eq('status', f.status)
    if (f.from) q = q.gte('created_at', f.from)
    if (f.to) q = q.lte('created_at', f.to + 'T23:59:59')
    if (f.loc) { const dl = await supabase.from('document_locations').select('document_id').eq('location_id', f.loc); q = q.in('id', (dl.data || []).map(x => x.document_id)) }
    setRes((await q).data || [])
  }
  return <>
    <h1>Búsqueda</h1><p className="sub">Solo se muestran los documentos que tienes autorizados.</p>
    <form className="card" onSubmit={go}><div className="row">
      <div style={{ flex: '2 1 240px' }}><label>Nombre, código, descripción o palabra clave</label><input style={{ width: '100%' }} value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
      <div><label>Área</label><select value={f.area} onChange={e => setF({ ...f, area: e.target.value })}><option value="">Todas</option>{areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
      <div><label>Tipo</label><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="">Todos</option>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></div>
      <div><label>Ubicación</label><select value={f.loc} onChange={e => setF({ ...f, loc: e.target.value })}><option value="">Todas</option>{locs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
      {(isAdmin || isResp) && <div><label>Estado</label><select value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="">Todos</option>{['publicado', 'pendiente', 'retirado', 'oculto'].map(s => <option key={s}>{s}</option>)}</select></div>}
      <div><label>Desde</label><input type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} /></div>
      <div><label>Hasta</label><input type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} /></div>
      <button>Buscar</button></div></form>
    {res && <div className="list">{res.length === 0 && <div className="item">Sin resultados.</div>}
      {res.map(d => <Link className="item" key={d.id} to={`/documentos/${d.id}`}><span><b>{d.title}</b><br /><small>{d.code || 'Sin código'} · {d.doc_type} · {d.areas?.name || 'General'}</small></span><Badge s={d.status} /></Link>)}</div>}
  </>
}
