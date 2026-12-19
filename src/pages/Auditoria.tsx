import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmt } from '../components'
export default function Auditoria() {
  const [rows, setRows] = useState<any[]>([])
  useEffect(() => { supabase.from('audit_logs').select('*, profiles(email)').order('created_at', { ascending: false }).limit(300).then(r => setRows(r.data || [])) }, [])
  return <>
    <h1>Auditoría</h1><p className="sub">Últimos 300 movimientos. Estos registros no se pueden modificar ni borrar.</p>
    <div className="scroll"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Elemento</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.id}><td>{fmt(r.created_at)}</td><td>{r.profiles?.email || 'Sistema'}</td><td>{r.action}</td><td>{r.entity}</td></tr>)}</tbody></table></div></>
}
