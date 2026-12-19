import { NavLink, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth, ROLE_LABEL } from './lib/auth'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Repositorio from './pages/Repositorio'
import Documento from './pages/Documento'
import Visor from './pages/Visor'
import Busqueda from './pages/Busqueda'
import Pendientes from './pages/Pendientes'
import Usuarios from './pages/Usuarios'
import Invitados from './pages/Invitados'
import Catalogos from './pages/Catalogos'
import Auditoria from './pages/Auditoria'
import Perfil from './pages/Perfil'

const NAV: [string, string, string[]][] = [
  ['/dashboard', 'Inicio', ['admin_general', 'admin_cuentas', 'responsable_area', 'autorizado', 'invitado']],
  ['/repositorio', 'Repositorio', ['admin_general', 'responsable_area', 'autorizado']],
  ['/busqueda', 'Búsqueda', ['admin_general', 'responsable_area', 'autorizado']],
  ['/pendientes', 'Pendientes', ['admin_general', 'responsable_area']],
  ['/usuarios', 'Usuarios', ['admin_general', 'admin_cuentas']],
  ['/invitados', 'Invitados', ['admin_general', 'admin_cuentas']],
  ['/areas', 'Áreas', ['admin_general', 'admin_cuentas']],
  ['/ubicaciones', 'Ubicaciones', ['admin_general', 'responsable_area']],
  ['/auditoria', 'Auditoría', ['admin_general']],
  ['/perfil', 'Perfil', ['admin_general', 'admin_cuentas', 'responsable_area', 'autorizado', 'invitado']]]

function Shell() {
  const { session, role, profile, loading, signOut, canAccounts } = useAuth()
  if (loading) return <div className="center">Cargando…</div>
  if (!session) return <Navigate to="/login" replace />
  if (!role) return <div className="center"><div className="card"><h2>Cuenta no disponible</h2>
    <p>Tu cuenta está inactiva, pendiente de activación o su acceso ya venció. Comunícate con el administrador de cuentas.</p>
    <button onClick={signOut}>Salir</button></div></div>
  const items = NAV.filter(([p, , r]) => r.includes(role) && !(p === '/usuarios' && role === 'admin_general' && !canAccounts) && !(p === '/areas' && role === 'admin_general' && false))
  return <div className="shell">
    <aside><div className="brand"><span className="strata"><i /><i /><i /></span><b>RDM</b><small>Repositorio Documental Minero</small></div>
      <nav>{items.map(([p, l]) => <NavLink key={p} to={p}>{l}</NavLink>)}</nav>
      <div className="me"><b>{profile?.full_name}</b><span>{ROLE_LABEL[role as keyof typeof ROLE_LABEL]}</span><button onClick={signOut}>Salir</button></div></aside>
    <main><Outlet /></main></div>
}
function Only({ roles, children }: { roles: string[], children: any }) {
  const { role, canAccounts } = useAuth()
  return roles.includes(role) ? children : <Navigate to="/dashboard" replace />
}
const ALL = ['admin_general', 'responsable_area', 'autorizado']
export default function App() {
  return <Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<Shell />}>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/repositorio" element={<Only roles={ALL}><Repositorio /></Only>} />
      <Route path="/repositorio/:id" element={<Only roles={ALL}><Repositorio /></Only>} />
      <Route path="/documentos/:id" element={<Only roles={ALL}><Documento /></Only>} />
      <Route path="/visor/:id" element={<Visor />} />
      <Route path="/busqueda" element={<Only roles={ALL}><Busqueda /></Only>} />
      <Route path="/pendientes" element={<Only roles={['admin_general', 'responsable_area']}><Pendientes /></Only>} />
      <Route path="/historial" element={<Navigate to="/pendientes" replace />} />
      <Route path="/usuarios" element={<Only roles={['admin_general', 'admin_cuentas']}><Usuarios /></Only>} />
      <Route path="/permisos" element={<Navigate to="/usuarios" replace />} />
      <Route path="/invitados" element={<Only roles={['admin_general', 'admin_cuentas']}><Invitados /></Only>} />
      <Route path="/carpetas" element={<Navigate to="/repositorio" replace />} />
      <Route path="/areas" element={<Only roles={['admin_general', 'admin_cuentas']}><Catalogos kind="areas" /></Only>} />
      <Route path="/ubicaciones" element={<Only roles={['admin_general', 'responsable_area']}><Catalogos kind="ubicaciones" /></Only>} />
      <Route path="/auditoria" element={<Only roles={['admin_general']}><Auditoria /></Only>} />
      <Route path="/perfil" element={<Perfil />} />
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>
}
