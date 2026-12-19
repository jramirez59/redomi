import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './lib/auth'
import { configured } from './lib/supabase'
import './styles.css'
createRoot(document.getElementById('root')!).render(
  configured ? <BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>
  : <div className="center"><div className="card"><h2>Falta conectar Supabase</h2><p>Abre el archivo <b>.env</b> y reemplaza <b>VITE_SUPABASE_URL</b> y <b>VITE_SUPABASE_ANON_KEY</b> con los datos de tu proyecto. Luego vuelve a ejecutar la aplicación.</p></div></div>)
