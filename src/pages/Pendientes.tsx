import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge, Review, fmt } from '../components'
export default function Pendientes() {
  const { isAdmin } = useAuth()
  const [st, setSt] = useState('pendiente'); const [rows, setRows] = useState<any[]>([])
  const load = async () => {
    let q = supabase.from('document_versions').select('*, documents(id,title,code)').order('created_at', { ascending: false }).limit(100)
    if (st) q = q.eq('status', st)
    setRows((await q).data || [])
  }
  useEffect(() => { load() }, [st])
  return <>
    <h1>Aprobaciones</h1><p className="sub">{isAdmin ? 'Revisa las cargas y actualizaciones. Solo tú puedes aprobar o rechazar.' : 'Estado de las versiones que cargaste en tus áreas.'}</p>
    <div className="card"><label>Estado</label><select value={st} onChange={e => setSt(e.target.value)}>
      <option value="pendiente">Pendientes</option><option value="rechazada">Rechazadas</option><option value="aprobada">Aprobadas</option><option value="">Todas</option></select></div>
    <div className="list">{rows.length === 0 && <div className="item">No hay versiones en este estado.</div>}
      {rows.map(v => <div className="item" key={v.id} style={{ display: 'block' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}><span><Link to={`/documentos/${v.documents?.id}`}><b>{v.documents?.title}</b></Link> · versión {v.version_number}<br /><small>{v.file_name} · {fmt(v.created_at)}</small>{v.comments && <><br /><small>Observaciones: {v.comments}</small></>}</span><Badge s={v.status} /></div>
        {isAdmin && v.status === 'pendiente' && <><Link to={`/visor/${v.documents?.id}?v=${v.id}`}>Revisar archivo</Link><Review id={v.id} onDone={load} /></>}</div>)}</div>
  </>
}
