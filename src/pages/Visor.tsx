import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase, BUCKET } from '../lib/supabase'
import { useAuth } from '../lib/auth'
function GeoMap({ data }: { data: any }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const map = L.map(ref.current)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map)
    const g = L.geoJSON(data, { pointToLayer: (_f, ll) => L.circleMarker(ll, { radius: 6 }) }).addTo(map)
    try { map.fitBounds(g.getBounds()) } catch { map.setView([-16.5, -68.15], 5) }
    return () => { map.remove() }
  }, [data])
  return <div ref={ref} className="map" />
}
export default function Visor() {
  const { id } = useParams(); const [sp] = useSearchParams(); const { isGuest, session } = useAuth()
  const [doc, setDoc] = useState<any>(null); const [ver, setVer] = useState<any>(null)
  const [url, setUrl] = useState(''); const [text, setText] = useState(''); const [geo, setGeo] = useState<any>(null); const [err, setErr] = useState('')
  useEffect(() => {
    (async () => {
      const d = await supabase.from('documents').select('*').eq('id', id).maybeSingle()
      if (!d.data) return setErr('No tienes acceso a este documento.')
      setDoc(d.data)
      const vid = sp.get('v') || d.data.current_version_id
      if (!vid) return setErr('Este documento todavía no tiene una versión aprobada.')
      const v = await supabase.from('document_versions').select('*').eq('id', vid).maybeSingle()
      if (!v.data) return setErr('Esta versión no está disponible para tu perfil.')
      setVer(v.data)
      const f = await supabase.storage.from(BUCKET).download(v.data.storage_path)
      if (f.error) return setErr('No se pudo abrir el archivo: ' + f.error.message)
      const ext = v.data.file_type, blob = f.data as Blob
      if (ext === 'pdf') setUrl(URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })))
      else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) setUrl(URL.createObjectURL(blob))
      else if (['txt', 'csv'].includes(ext)) setText(await blob.text())
      else if (['geojson', 'json'].includes(ext)) { try { setGeo(JSON.parse(await blob.text())) } catch { setErr('El archivo GeoJSON no es válido.') } }
      else setUrl('download:' + URL.createObjectURL(blob))
      supabase.from('audit_logs').insert({ user_id: session.user.id, action: 'VIEW', entity: 'document_versions', entity_id: vid })
    })()
  }, [id])
  if (err) return <><p className="err">{err}</p><Link to="/dashboard">Volver</Link></>
  if (!ver) return <p>Cargando documento…</p>
  const ext = ver.file_type
  return <>
    <h1>{doc.title}</h1><p className="sub">Versión {ver.version_number} · {ver.file_name}{!isGuest && doc && <> · <Link to={`/documentos/${doc.id}`}>Detalle</Link></>}</p>
    <div className="viewer" onContextMenu={e => isGuest && e.preventDefault()}>
      {ext === 'pdf' && url && <iframe title="PDF" src={url + (isGuest ? '#toolbar=0&navpanes=0' : '')} />}
      {['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext) && url && <img src={url} alt={doc.title} draggable={false} />}
      {text && <pre>{text}</pre>}{geo && <GeoMap data={geo} />}
      {url.startsWith('download:') && <div style={{ padding: '1.5rem' }}><p>El formato <b>.{ext}</b> se conserva en el repositorio, pero este visor aún no puede mostrarlo en el navegador.</p>
        {!isGuest && <a className="btn" href={url.slice(9)} download={ver.file_name}>Descargar original</a>}</div>}
      {isGuest && <div className="wm">{Array.from({ length: 24 }).map((_, i) => <span key={i}>{session.user.email}</span>)}</div>}</div>
    {isGuest && <p className="sub">Documento de solo consulta. Descarga, impresión y compartición no están habilitadas.</p>}
  </>
}
