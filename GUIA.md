# Portal de reservas de drenajes — Guía

## Qué hay

### Para el cliente (sin cuenta)
- **/**: elige día y hora (solo ve horas con cupo) y pone nombre, cédula, celular y cirugía. Puede marcar "es mi primera sesión" y debe aceptar el uso de sus datos. Al reservar ve el **QR del ascensor** de esa hora, junto con la dirección, el piso y las indicaciones.
- **/mi-cita**: con **cédula + nombre + últimos 4 dígitos del celular** ve su cita y su QR. Puede **cambiarla de hora** o **cancelarla** hasta X horas antes (2 por defecto). Si falta menos, le sale un botón de WhatsApp al centro.
  - Si se equivoca 8 veces seguidas, se bloquea 15 minutos.
- **/privacidad**: política de datos (Ley de Protección de Datos del Ecuador).

### Para la admin (/admin, con contraseña)
- **Agenda**: citas del día por hora, con el cupo real (ej. 2/3).
  - Marcar **Asistió / No asistió** (con Deshacer).
  - **Pago**: pendiente, abono o pagado.
  - **Mover**, **Cancelar** y WhatsApp.
  - **+ Agendar** para clientes que llaman por teléfono. Puede agendar aunque la hora esté llena (queda marcado como *sobrecupo*).
  - **QR del ascensor** de cada hora; se puede repetir el mismo QR varios días.
- **Clientes**: fichas con datos, notas internas, **paquetes de sesiones** y el historial.
  - Paquete, ej. "Lipo, 10 sesiones": muestra cuántas usó y cuántas le quedan, y el pago del paquete.
  - Al completar todas las sesiones, el paquete se termina solo.
  - Arriba está el botón **Descargar Excel**.
- **Recordatorios**: citas de mañana con un botón que abre WhatsApp con el mensaje ya escrito. Queda marcado "✓ Enviado" en la base de datos, aunque cambies de celular o computadora.
- **Novedades**: todo lo que pasó (reservas, cambios, cancelaciones, asistencias, pagos), con número de no vistas.
- **Horarios**:
  - Cerrar un día completo o solo algunas horas.
  - Cambiar el cupo, ej. de 3 a 1 si falta una terapeuta.
  - Los domingos ya están cerrados.
- **Ajustes**:
  - Nombre del centro, dirección, piso, WhatsApp, Google Maps e indicaciones.
  - Mensaje si no hay QR.
  - Con cuántas horas de anticipación se puede cambiar.
  - Si se permiten 2 citas el mismo día.
  - Si un "No asistió" descuenta la sesión del paquete (por defecto **no**).
  - **QR de respaldo**: el cliente lo ve si olvidas subir el QR de una hora.

### Reglas y seguridad
- Horario de 9:00 a 18:00. Hay 3 personas por hora, excepto de 12 a 1 y de 1 a 2, que tienen 2. Los domingos está cerrado.
- Una cita por cédula por día (se puede cambiar en Ajustes).
- Todo se calcula con la **hora de Ecuador** dentro de la base de datos, no con el reloj del celular del cliente.
- Los cupos se reservan con un bloqueo dentro de la base. Si dos personas toman el último lugar al mismo tiempo, solo una lo consigue.
- Nada se borra: una cita cancelada queda guardada como "Canceló el cliente" o "Cancelada por el centro".
- Contraseña de la admin:
  - Se guarda cifrada.
  - La sesión dura 12 horas.
  - 5 intentos fallidos bloquean 15 minutos.

## 1. Probarlo en tu computadora
En la carpeta `portal web`:

```powershell
npm run dev
```

Abre http://localhost:3000 (cliente) y http://localhost:3000/admin (la contraseña está en `.env.local`, en `ADMIN_PASSWORD`).
Mientras `DATABASE_URL` esté vacío, los datos se guardan en la carpeta `.data/`. Es una base de datos de prueba igual a la real; para empezar de cero, borra esa carpeta.

## 2. Crear la base de datos en Supabase (gratis)
1. Entra a https://supabase.com y crea una cuenta (puedes usar tu Google).
2. Crea un **New project**:
   - Ponle un nombre (ej. `reservas-drenajes`).
   - Inventa una **contraseña de base de datos** y guárdala.
   - En **Region** elige **East US** o **São Paulo**.
   - Espera 1–2 minutos.
3. En el menú izquierdo abre **SQL Editor → New query**. Pega todo el archivo `supabase/schema.sql` y presiona **Run**. Debe decir *Success*.
4. Arriba presiona **Connect**. En **Transaction pooler** (puerto **6543**) copia la cadena de conexión. Se ve así:
   `postgresql://postgres.abcd1234:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres`
   Reemplaza `[YOUR-PASSWORD]` por la contraseña del paso 2.
   ⚠️ Esta cadena es la llave de la base: no la mandes por WhatsApp ni la subas a internet.
5. Pégala en `.env.local` así: `DATABASE_URL=la-cadena`
6. Reinicia `npm run dev` (Ctrl+C y otra vez `npm run dev`). En el panel ya no saldrá el aviso de "Modo prueba".
7. Entra a **Ajustes** y pon los datos reales del centro.

**Espacio:** el plan gratis tiene 500 MB, suficiente para cientos de miles de citas. Supabase pausa un proyecto gratis después de una semana sin uso; con citas diarias eso no pasa. Como respaldo extra, descarga el Excel cada mes desde **Clientes → Descargar Excel**.

## 3. Contraseña segura para publicar
En la carpeta del portal:

```powershell
npm run clave-admin -- "tu-contraseña-segura"
```

Te da una línea `ADMIN_PASSWORD_HASH=scrypt....`. Esa es la contraseña cifrada que va en Netlify. La contraseña real no se guarda en ningún lado, así que no la olvides.

Guárdala en Netlify (sin publicar nada todavía):

```powershell
npx netlify-cli env:set ADMIN_PASSWORD_HASH "scrypt.xxx.xxx" --secret --context production deploy-preview branch-deploy
```

## 4. Publicarlo en internet (Netlify, gratis)
Ya está configurado:
- Sitio: **jr-estetica-citas** → https://jr-estetica-citas.netlify.app (cuenta de Master Cirugías, plan gratis).
- Ya guardadas en Netlify: `DATABASE_URL` (Supabase) y `SESSION_SECRET`. Falta `ADMIN_PASSWORD_HASH` (paso 3).
- No pongas `ADMIN_PASSWORD` en Netlify.

En Windows, Netlify no puede armar el portal (falla al crear enlaces, error EPERM), así que se arma dentro de Ubuntu (WSL), que ya está instalado con Node 22.

Desde PowerShell, en la carpeta del portal. Probar que se arma bien, sin subir nada:

```powershell
.\scripts\publicar-netlify.ps1
```

Publicar de verdad:

```powershell
.\scripts\publicar-netlify.ps1 -Subir
```

Plan gratis: 300 créditos al mes. Cada publicación gasta 15, así que conviene juntar cambios y publicar pocas veces. Si se acaban, el sitio se pausa hasta el mes siguiente; nunca cobra.

## Personalizar
- Datos del centro, indicaciones y reglas: desde **Ajustes** en el panel (no hace falta programar).
- Horas y cupos base: `lib/config.ts` y la función `cupo_base` en `supabase/schema.sql`.
- Mensaje del recordatorio de WhatsApp: función `mensaje` en `app/admin/Panel.tsx`.
