# RDM · Repositorio Documental Minero — Guía paso a paso

## PARTE 1 · SUPABASE (una sola vez)
1. Entra a https://supabase.com, crea una cuenta y pulsa **New project**. Ponle un nombre y una contraseña y espera 1–2 minutos.
2. Menú izquierdo → **SQL Editor** → **New query**. Abre el archivo `SCRIPT_BASE_DE_DATOS.sql`, copia TODO, pégalo y pulsa **Run**. Debe decir "Success". Esto crea tablas, seguridad, datos iniciales (áreas, departamentos, ubicaciones) y el bucket privado.
3. Menú izquierdo → **Authentication** → **Sign In / Providers** (o *Providers* → *Email*). **Desactiva "Confirm email"** y guarda. Sin esto, los usuarios nuevos no podrán entrar de inmediato.
4. Menú izquierdo → **Storage**: verifica que exista el bucket **repositorio-minero** (privado). Si no aparece, créalo con ese nombre exacto y deja **Public bucket apagado**, y vuelve a ejecutar el script.
5. **Project Settings → API**: copia la **Project URL** y la **Publishable / anon key**.

## PARTE 2 · CONECTAR LA APLICACIÓN
Abre el archivo `.env` (en la carpeta raíz) y cambia solo dos líneas:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-publica
```

## PARTE 3 · PROBAR EN TU COMPUTADORA (opcional)
Instala Node.js 20 (https://nodejs.org). En la carpeta del proyecto: `npm install` y luego `npm run dev`.

## PARTE 4 · PUBLICAR EN NETLIFY
Opción A (la más simple): `npm install` y `npm run build`. Entra a https://app.netlify.com/drop y arrastra la carpeta **dist**.
Opción B (con GitHub): sube el proyecto a GitHub → Netlify → *Add new site → Import from Git*. En *Site configuration → Environment variables* agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Netlify detecta el resto (`netlify.toml`).

## PARTE 5 · PRIMER INGRESO
1. Abre tu sitio. La primera vez verás **"Crear el administrador inicial"**: escribe TU nombre, correo y contraseña. Hazlo de inmediato después de publicar: esa pantalla desaparece cuando existe el primer usuario.
2. Ese usuario es **Administrador general** (aprueba documentos) y también puede crear usuarios.
3. Entra a **Usuarios → Crear usuario** para agregar empleados, responsables de área, administrador de cuentas e invitados (con fecha de vencimiento). No necesitas volver a Supabase.

## FLUJO DE TRABAJO
Responsable de área sube documento/actualización → queda **Pendiente** → el Administrador general lo **aprueba o rechaza** en *Pendientes* → al aprobar se publica y la versión anterior queda en el historial como "Sustituida".

## LIMITACIONES (ser realistas)
- Visor integrado: PDF, imágenes (JPG/PNG), TXT, CSV y GeoJSON (mapa). Los demás formatos (DOCX, XLSX, PPTX, DWG, DXF, SHP, KML, GeoTIFF…) **se guardan intactos** pero aún no se visualizan en el navegador; el personal interno puede descargarlos.
- Invitados: se bloquea descarga, impresión, menú contextual y se muestra marca de agua con su correo. No es posible impedir capturas de pantalla ni fotos externas.
- Permisos en esta versión: por usuario, rol y **área** (más documento para invitados). Los permisos por departamento o carpeta individual quedan para una siguiente fase.
- Crear usuarios desde el sistema requiere "Confirm email" desactivado. Cuentas registradas por terceros nacen **inactivas** y no ven nada.
