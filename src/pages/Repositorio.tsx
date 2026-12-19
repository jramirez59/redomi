import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, BUCKET } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge, TIPOS, clean } from '../components'

export async function uploadVersion(doc: any, file: File, uid: string) {
  const vid = crypto.randomUUID()
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'bin'
  const path = `${doc.area_id || 'general'}/${doc.id}/${vid}.${ext}`
  const up = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || 'application/octet-stream' })
  if (up.error) throw up.error
  const { error } = await supabase.from('document_versions').insert({ id: vid, document_id: doc.id, storage_path: path, file_name: file.name, file_type: ext, file_size: file.size, uploaded_by: uid, status: 'pendiente' })
  if (error) throw error
}

export default function Repositorio() {
  const { id } = useParams()
  const { isAdmin, isResp, session } = useAuth()
  const canEdit = isAdmin || isResp
  const [folders, setFolders] = useState<any[]>([]); const [docs, setDocs] = useState<any[]>([]); const [cur, setCur] = useState<any>(null)
  const [areas, setAreas] = useState<any[]>([]); const [locs, setLocs] = useState<any[]>([]); const [hidden, setHidden] = useState(false)
  const [fn, setFn] = useState({ name: '', area: '' })
  const [d, setD] = useState<any>({ title: '', code: '', doc_type: 'Informe', description: '', keywords: '', locs: [] as string[] }); const [file, setFile] = useState<File | null>(null)
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const load = async () => {
    let fq = supabase.from('folders').select('*').order('name'); fq = id ? fq.eq('parent_id', id) : fq.is('parent_id', null)
    setFolders((await fq).data || [])
    if (id) {
      setCur((await supabase.from('folders').select('*').eq('id', id).maybeSingle()).data)
      setDocs((await supabase.from('documents').select('*').eq('folder_id', id).order('title')).data || [])
    } else { setCur(null); setDocs([]) }
  }
  useEffect(() => { load(); setMsg('') }, [id])
  useEffect(() => { supabase.from('areas').select('*').eq('active', true).then(r => setAreas(r.data || [])); supabase.from('locations').select('*').eq('active', true).then(r => setLocs(r.data || [])) }, [])
  const addFolder = async (e: any) => {
    e.preventDefault(); setMsg('')
    const area_id = id ? cur?.area_id : (fn.area || null)
    const { error } = await supabase.from('folders').insert({ name: fn.name, parent_id: id || null, area_id, created_by: session.user.id })
    if (error) setMsg(error.message); else { setFn({ name: '', area: '' }); load() }
  }
  const toggle = async (f: any) => { const { error } = await supabase.rpc('set_folder_visible', { p_folder: f.id, p_visible: !f.visible }); if (error) setMsg(error.message); else load() }
  const addDoc = async (e: any) => {
    e.preventDefault(); if (!file) return setMsg('Elige un archivo'); setBusy(true); setMsg('')
    try {
      const ins = await supabase.from('documents').insert({ folder_id: id, area_id: cur.area_id, title: d.title, code: d.code || null, doc_type: d.doc_type, description: d.description || null, status: 'pendiente', created_by: session.user.id }).select().single()
      if (ins.error) throw ins.error
      const doc = ins.data
      await uploadVersion(doc, file, session.user.id)
      const kws = d.keywords.split(',').map((k: string) => k.trim()).filter(Boolean)
      if (kws.length) await supabase.from('document_keywords').insert(kws.map((keyword: string) => ({ document_id: doc.id, keyword })))
      if (d.locs.length) await supabase.from('document_locations').insert(d.locs.map((location_id: string) => ({ document_id: doc.id, location_id })))
      setD({ title: '', code: '', doc_type: 'Informe', description: '', keywords: '', locs: [] }); setFile(null)
      setMsg('Documento registrado. Queda pendiente de aprobación del administrador general.'); load()
    } catch (er: any) { setMsg(er.message) }
    setBusy(false)
  }
  const shown = folders.filter(f => hidden || f.visible)
  return <>
    <div className="crumbs"><Link to="/repositorio">Repositorio</Link>{cur && <> / {cur.name}</>}{cur?.parent_id && <> · <Link to={`/repositorio/${cur.parent_id}`}>subir un nivel</Link></>}</div>
    <h1>{cur ? cur.name : 'Repositorio'}</h1><p className="sub">Carpetas y documentos publicados según tus permisos.</p>
    {canEdit && <label className="checks"><input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} /> Mostrar carpetas ocultas</label>}
    <h2>Carpetas</h2>
    <div className="list">{shown.length === 0 && <div className="item">No hay carpetas en este nivel.</div>}
      {shown.map(f => <div key={f.id} className={'item folder' + (f.visible ? '' : ' off')}>
        <Link to={`/repositorio/${f.id}`}>{f.name}{!f.visible && ' (oculta)'}</Link>
        {canEdit && <button className="ghost" onClick={() => toggle(f)}>{f.visible ? 'Ocultar' : 'Recuperar'}</button>}</div>)}</div>
    {canEdit && <form className="card" style={{ marginTop: '1rem' }} onSubmit={addFolder}><div className="row">
      <div><label>Nueva {id ? 'subcarpeta' : 'carpeta'}</label><input required value={fn.name} onChange={e => setFn({ ...fn, name: e.target.value })} /></div>
      {!id && <div><label>Área</label><select value={fn.area} onChange={e => setFn({ ...fn, area: e.target.value })}>{isAdmin && <option value="">General (sin área)</option>}{areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>}
      <button>Crear carpeta</button></div></form>}
    {id && <><h2>Documentos</h2>
      <div className="list">{docs.length === 0 && <div className="item">Esta carpeta no tiene documentos visibles.</div>}
        {docs.map(x => <Link className="item" key={x.id} to={`/documentos/${x.id}`}><span><b>{x.title}</b><br /><small>{x.code || 'Sin código'} · {x.doc_type}</small></span><Badge s={x.status} /></Link>)}</div>
      {isResp && <form className="card" style={{ marginTop: '1rem' }} onSubmit={addDoc}><h3>Registrar documento nuevo</h3>
        <div className="row"><div><label>Título</label><input required value={d.title} onChange={e => setD({ ...d, title: e.target.value })} /></div>
          <div><label>Código</label><input value={d.code} onChange={e => setD({ ...d, code: e.target.value })} /></div>
          <div><label>Tipo</label><select value={d.doc_type} onChange={e => setD({ ...d, doc_type: e.target.value })}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></div></div>
        <label>Descripción</label><textarea style={{ width: '100%' }} value={d.description} onChange={e => setD({ ...d, description: e.target.value })} />
        <label>Palabras clave (separadas por coma)</label><input style={{ width: '100%' }} value={d.keywords} onChange={e => setD({ ...d, keywords: e.target.value })} />
        <label>Ubicaciones</label><div className="checks">{locs.map(l => <label key={l.id}><input type="checkbox" checked={d.locs.includes(l.id)} onChange={e => setD({ ...d, locs: e.target.checked ? [...d.locs, l.id] : d.locs.filter((x: string) => x !== l.id) })} />{l.name}</label>)}</div>
        <label>Archivo</label><input type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
        <p><button disabled={busy}>{busy ? 'Subiendo…' : 'Registrar y enviar a aprobación'}</button></p></form>}</>}
    {msg && <p className={msg.startsWith('Documento') ? 'okmsg' : 'err'}>{msg}</p>}
  </>
}
