import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react'
import { supabase } from './supabase'
export type Role = 'admin_general' | 'admin_cuentas' | 'responsable_area' | 'autorizado' | 'invitado'
export const ROLE_LABEL: Record<Role, string> = {
  admin_general: 'Administrador general', admin_cuentas: 'Administrador de cuentas',
  responsable_area: 'Responsable de área', autorizado: 'Personal autorizado', invitado: 'Invitado' }
const C = createContext<any>(null)
export const useAuth = () => useContext(C)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(async (s: any) => {
    if (!s) { setProfile(null); setRole(null); setLoading(false); return }
    const p = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    const r = await supabase.rpc('my_role')
    setProfile(p.data); setRole((r.data as Role) || null); setLoading(false)
  }, [])
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); load(data.session) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setTimeout(() => load(s), 0) })
    return () => sub.subscription.unsubscribe()
  }, [load])
  const isAdmin = role === 'admin_general'
  const value = {
    session, profile, role, loading, isAdmin,
    isResp: role === 'responsable_area', isGuest: role === 'invitado',
    canAccounts: role === 'admin_cuentas' || (isAdmin && !!profile?.can_manage_accounts),
    refresh: () => load(session),
    signOut: async () => { await supabase.auth.signOut() } }
  useEffect(() => { document.body.classList.toggle('guest', role === 'invitado') }, [role])
  return <C.Provider value={value}>{children}</C.Provider>
}
