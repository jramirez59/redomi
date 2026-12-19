import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, ROLE_LABEL } from '../lib/auth'
export default function Perfil() {
  const { profile, role } = useAuth(); const [p, setP] = useState(''); const [msg, setMsg] = useState('')
  const change = async (e: any) => { e.preventDefault(); const { error } = await supabase.auth.updateUser({ password: p }); setMsg(error ? error.message : 'Contraseña actualizada'); if (!error) setP('') }
  return <><h1>Mi perfil</h1><div className="card"><b>{profile?.full_name}</b><br />{profile?.email}<br /><small>{ROLE_LABEL[role as keyof typeof ROLE_LABEL]}</small></div>
    <form className="card" onSubmit={change}><h3>Cambiar contraseña</h3><input type="password" minLength={8} required placeholder="Nueva contraseña (mín. 8)" value={p} onChange={e => setP(e.target.value)} /> <button>Guardar</button>{msg && <p className="okmsg">{msg}</p>}</form></>
}
