import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
export const configured = !!url && !!key && !url.includes('TU-PROYECTO')
export const supabase = createClient(configured ? url : 'https://example.supabase.co', configured ? key : 'x')
// Cliente temporal: sirve para crear usuarios sin cerrar la sesión del administrador
export const tempClient = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
export const BUCKET = 'repositorio-minero'
