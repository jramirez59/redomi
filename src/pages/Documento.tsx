import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge, Review, fmt } from '../components'
import { uploadVersion } from './Repositorio'
export default function Documento() {
  const { id } = useParams()
  const { isAdmin, isResp, session } = useAuth()
  const [doc, setDoc] = useState<any>(null); const [vers, setVers] = useState<any[]>([]); const [kw, setKw] = useState<any[]>([]); const [locs, setLocs] = useState<any[]>([])
  const [file, setFile] = useState<File | null>(null); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const load = async () => {
    const d = await supabase.from('documents').select('*, areas(name)').eq('id', id).maybeSingle(); setDoc(d.data)
    setVers((await supabase.from('document_versions').select('*').eq('document_id', id).order('version_number', { ascending: false })).data || [])
    setKw((await supabase.from('document_keywords').select('keyword').eq('document_id', id)).data || [])
    setLocs((await supabase.from('document_locations').select('locations(name)').eq('document_id', id)).data || [])
  }
  useEffect(() => { load() }, [id])
  if (!doc) return <p>No se encontró el documento o no tienes acceso.</p>
  const status = async (s: string) => { const { error } = await supabase.rpc('set_document_status', { p_doc: id, p_status: s }); if (error) setMsg(error.message); else load() }
  const upload = async (e: any) => {
    e.preventDefault(); if (!file) return; setBusy(true); setMsg('')
    try { await uploadVersion(doc, file, session.user.id); setFile(null); setMsg('Nueva versión enviada a aprobación. La versión publicada sigue vigente mientras tanto.'); load() } catch (er: any) { setMsg(er.message) }
    setBusy(false)
  }
  return <>
    <div className="crumbs"><Link to={`/repositorio/${doc.folder_id}`}>← Volver a la carpeta</Link></div>
    <h1>{doc.title}</h1><p className="sub">{doc.code || 'Sin código'} · {doc.doc_type} · {doc.areas?.name || 'General'} · <Badge s={doc.status} /></p>
    <div className="card">{doc.description || 'Sin descripción.'}
      <p><small>Palabras clave: {kw.map(k => k.keyword).join(', ') || '—'}<br />Ubicaciones: {locs.map(l => l.locations?.name).join(', ') || '—'}<br />Registrado: {fmt(doc.created_at)}</small></p>
      <div className="row" style={{ alignItems: 'center' }}>
        {doc.current_version_id && <Link className="btn" to={`/visor/${doc.id}`}>Abrir versión vigente</Link>}
        {isAdmin && doc.status !== 'retirado' && <button className="danger" onClick={() => status('retirado')}>Retirar de publicación</button>}
        {isAdmin && doc.status !== 'publicado' && doc.current_version_id && <button className="ok" onClick={() => status('publicado')}>Publicar de nuevo</button>}
        {(isAdmin || isResp) && doc.status !== 'oculto' && <button className="ghost" onClick={() => status('oculto')}>Ocultar</button>}</div></div>
    <h2>Versiones</h2>
    <div className="scroll"><table><thead><tr><th>N.º</th><th>Archivo</th><th>Cargado</th><th>Estado</th><th>Observaciones</th><th></th></tr></thead><tbody>
      {vers.map(v => <tr key={v.id}><td>{v.version_number}{v.id === doc.current_version_id && ' (vigente)'}</td><td>{v.file_name}</td><td>{fmt(v.created_at)}</td><td><Badge s={v.status} /><br /><small>{v.reviewed_at && fmt(v.reviewed_at)}</small></td><td>{v.comments || '—'}</td>
        <td><Link to={`/visor/${doc.id}?v=${v.id}`}>Ver</Link>{isAdmin && v.status === 'pendiente' && <Review id={v.id} onDone={load} />}</td></tr>)}</tbody></table></div>
    {isResp && <form className="card" style={{ marginTop: '1rem' }} onSubmit={upload}><h3>Subir una actualización</h3><input type="file" onChange={e => setFile(e.target.files?.[0] || null)} /> <button disabled={busy || !file}>Enviar a aprobación</button></form>}
    {msg && <p className={msg.startsWith('Nueva') ? 'okmsg' : 'err'}>{msg}</p>}
  </>
}
