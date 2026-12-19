import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge } from '../components'
export default function Dashboard() {
  const { role, profile, isAdmin, isResp, isGuest, canAccounts } = useAuth()
  const [docs, setDocs] = useState<any[]>([]); const [pend, setPend] = useState(0); const [users, setUsers] = useState(0)
  useEffect(() => {
    (async () => {
      if (role !== 'admin_cuentas') {
        const d = await supabase.from('documents').select('id,title,code,status,doc_type').order('created_at', { ascending: false }).limit(15)
        setDocs(d.data || [])
        if (isAdmin || isResp) { const p = await supabase.from('document_versions').select('id', { count: 'exact', head: true }).eq('status', 'pendiente'); setPend(p.count || 0) }
      }
      if (canAccounts) { const u = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('active', true); setUsers(u.count || 0) }
    })()
  }, [role])
  return <>
    <h1>Hola, {profile?.full_name}</h1>
    <p className="sub">{isGuest ? 'Estos son los documentos autorizados para tu visita.' : 'Resumen de tu actividad.'}</p>
    {(isAdmin || isResp) && <div className="card"><b>{pend}</b> versiones pendientes de aprobación. <Link to="/pendientes">Ver pendientes</Link></div>}
    {canAccounts && <div className="card"><b>{users}</b> usuarios activos. <Link to="/usuarios">Administrar usuarios</Link></div>}
    {role !== 'admin_cuentas' && <><h2>{isGuest ? 'Documentos autorizados' : 'Documentos recientes'}</h2>
      <div className="list">{docs.length === 0 && <div className="item">Todavía no hay documentos disponibles.</div>}
        {docs.map(d => <Link className="item" key={d.id} to={isGuest ? `/visor/${d.id}` : `/documentos/${d.id}`}>
          <span><b>{d.title}</b><br /><small>{d.code || 'Sin código'} · {d.doc_type || 'Sin tipo'}</small></span><Badge s={d.status} /></Link>)}</div></>}
  </>
}
