# Portal de reservas de citas · JR Estética

Sistema web completo para que las pacientes de un consultorio de drenajes postoperatorios reserven su cita desde el celular, y para que el consultorio administre toda la agenda del día desde un panel.

**En producción:** usado a diario por el consultorio (más de 20 citas en un solo día desde el mismo panel).

| Reserva pública | Panel de administración |
|---|---|
| ![Reserva](docs/portal_reserva_publica.jpg) | ![Agenda](docs/portal_admin_agenda.jpg) |

*Los nombres de pacientes de las capturas fueron reemplazados.*

## Funcionalidades

**Paciente**
- Reserva en 3 pasos, sin crear cuenta, con cupos libres por hora en tiempo real.
- Código QR de confirmación para el acceso al edificio.
- Cambio o cancelación de la cita hasta 12 horas antes.

**Consultorio (panel admin)**
- Agenda por hora con capacidad, sobrecupos y marcado de asistencia.
- Paquetes de sesiones (por ejemplo 7 de 10) y aviso de los que están por terminar.
- Recordatorios por WhatsApp de las citas del día siguiente.
- Clientes, garantías, horarios, feriados y exportación a Excel.

## Retos técnicos resueltos
- **Concurrencia:** si dos personas toman el último cupo a la vez, solo una lo obtiene (bloqueo dentro de la base de datos).
- **Zona horaria:** todos los cálculos se hacen con la hora de Ecuador en el servidor.
- **Seguridad:** contraseña de administración cifrada, sesiones con expiración y bloqueo tras intentos fallidos.
- **Auditoría:** nada se borra; cada cancelación queda registrada.

## Stack
Next.js (App Router) · React · TypeScript · Tailwind CSS · PostgreSQL (Supabase) · Netlify

## Correr en local
```bash
npm install
cp .env.example .env.local   # completar con tus credenciales de Supabase
npm run dev
```
El esquema de la base está en `supabase/schema.sql`. La guía paso a paso está en [GUIA.md](GUIA.md).

Desarrollado por **Anthony Proaño** · [LinkedIn](https://www.linkedin.com/in/anthony-proa%C3%B1o-271043244) · [GitHub](https://github.com/thonyjoel26)

---

## Guía de instalación original


Next.js + TypeScript, base de datos Supabase (Postgres). Ver **[GUIA.md](GUIA.md)**.
