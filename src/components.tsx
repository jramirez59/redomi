import { useState } from 'react'
import { supabase } from './lib/supabase'
export const fmt = (d?: string) => d ? new Date(d).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
export const ST: Record<string, string> = { pendiente: 'Pendiente', publicado: 'Publicado', aprobada: 'Aprobada', rechazada: 'Rechazada', sustituida: 'Sustituida', retirado: 'Retirado', oculto: 'Oculto' }
export const Badge = ({ s }: { s: string }) => <span className={'badge b-' + s}>{ST[s] || s}</span>
export const TIPOS = ['Procedimiento', 'Informe', 'Contrato', 'Plano', 'Mapa', 'Planilla', 'Presentación', 'Otro']
export const clean = (t: string) => t.replace(/[,()%*]/g, ' ').trim()
export function Review({ id, onDone }: { id: string, onDone: () => void }) {
  const [c, setC] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const go = async (d: string) => {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('review_version', { p_version: id, p_decision: d, p_comments: c || null })
    setBusy(false); if (error) setErr(error.message); else onDone()
  }
  return <div className="review">
    <input placeholder="Observaciones (opcional)" value={c} onChange={e => setC(e.target.value)} />
    <button className="ok" disabled={busy} onClick={() => go('aprobada')}>Aprobar y publicar</button>
    <button className="danger" disabled={busy} onClick={() => go('rechazada')}>Rechazar</button>
    {err && <p className="err">{err}</p>}
  </div>
}
