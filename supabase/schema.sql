create table if not exists configuracion (
  id                   int primary key default 1 check (id = 1),
  nombre_centro        text not null default 'JR Estética',
  direccion            text not null default 'Av. Ejemplo y Calle Ejemplo, Edificio Ejemplo',
  piso                 text not null default 'Piso 5, consultorio 502',
  mapa                 text not null default '',
  whatsapp             text not null default '0990000000',
  indicaciones         text not null default E'Llega 10 minutos antes de tu hora.\nTrae tu cédula y tu faja o prenda de compresión.\nUsa ropa cómoda y fácil de quitar.\nPara subir, muestra tu código QR en el lector del ascensor.',
  mensaje_sin_qr       text not null default 'Tu código del ascensor aún no está listo. Pide acceso en recepción o escríbenos por WhatsApp.',
  qr_respaldo          bytea,
  qr_respaldo_mime     text,
  permitir_mismo_dia   boolean not null default false,
  horas_min_cambio     int not null default 2,
  dias_adelante        int not null default 30,
  dias_cerrados        int[] not null default '{0,6}',
  no_asistio_descuenta boolean not null default false
);
insert into configuracion (id) values (1) on conflict (id) do nothing;

create table if not exists clientes (
  cedula       text primary key,
  nombre       text not null,
  telefono     text not null,
  notas        text not null default '',
  acepto_datos boolean not null default false,
  acepto_fecha timestamptz,
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now()
);
alter table clientes add column if not exists codigo text;
create unique index if not exists clientes_codigo_idx on clientes (codigo) where codigo is not null;

create table if not exists tratamientos (
  id                   uuid primary key default gen_random_uuid(),
  cedula               text not null references clientes(cedula) on update cascade,
  tipo_cirugia         text not null default '',
  sesiones_contratadas int  not null default 10 check (sesiones_contratadas > 0),
  estado               text not null default 'activo' check (estado in ('activo', 'terminado', 'cancelado')),
  pago                 text not null default 'pendiente' check (pago in ('pendiente', 'abono', 'pagado')),
  notas                text not null default '',
  creado               timestamptz not null default now(),
  actualizado          timestamptz not null default now()
);
create index if not exists tratamientos_cedula_idx on tratamientos (cedula);
alter table tratamientos add column if not exists sesiones_previas int not null default 0 check (sesiones_previas >= 0);
alter table tratamientos add column if not exists origen text not null default 'admin' check (origen in ('cliente', 'admin'));
alter table tratamientos add column if not exists estetica text not null default '';
alter table tratamientos add column if not exists tipo text not null default 'drenaje' check (tipo in ('drenaje', 'curacion'));

create table if not exists citas (
  id                   text primary key,
  cedula               text not null references clientes(cedula) on update cascade,
  tratamiento_id       uuid references tratamientos(id) on delete set null,
  fecha                date not null,
  hora                 int  not null check (hora between 0 and 23),
  nombre               text not null,
  telefono             text not null,
  cirugia              text not null default '',
  notas                text not null default '',
  notas_admin          text not null default '',
  estado               text not null default 'confirmada'
                       check (estado in ('confirmada', 'completada', 'no_asistio', 'cancelada_cliente', 'cancelada_admin')),
  pago                 text not null default 'pendiente' check (pago in ('pendiente', 'abono', 'pagado')),
  recordatorio_enviado boolean not null default false,
  recordatorio_fecha   timestamptz,
  sobrecupo            boolean not null default false,
  creada_por           text not null default 'cliente' check (creada_por in ('cliente', 'admin')),
  creada               timestamptz not null default now(),
  actualizada          timestamptz not null default now()
);
alter table citas add column if not exists por_aprobar boolean not null default false;
alter table configuracion add column if not exists faltas_para_aprobar int not null default 2 check (faltas_para_aprobar >= 0);
alter table tratamientos add column if not exists aviso_fin boolean not null default false;
alter table tratamientos add column if not exists automatico boolean not null default false;
alter table citas add column if not exists por_comprar boolean not null default false;
alter table configuracion add column if not exists paquete_auto int not null default 10 check (paquete_auto >= 0);
create index if not exists citas_slot_idx on citas (fecha, hora);
create index if not exists citas_cedula_idx on citas (cedula);
create index if not exists citas_trat_idx on citas (tratamiento_id);

create table if not exists excepciones (
  id     uuid primary key default gen_random_uuid(),
  fecha  date not null,
  hora   int,
  cupo   int  not null default 0 check (cupo >= 0),
  motivo text not null default '',
  creado timestamptz not null default now(),
  unique nulls not distinct (fecha, hora)
);

create table if not exists qr_ascensor (
  fecha  date not null,
  hora   int  not null,
  imagen bytea not null,
  mime   text not null,
  subido timestamptz not null default now(),
  primary key (fecha, hora)
);

create table if not exists novedades (
  id      bigint generated always as identity primary key,
  cita_id text references citas(id),
  cedula  text,
  accion  text not null,
  actor   text not null,
  detalle text not null default '',
  creado  timestamptz not null default now()
);
create index if not exists novedades_creado_idx on novedades (creado desc);

create table if not exists intentos (
  clave           text primary key,
  fallos          int not null default 0,
  bloqueado_hasta timestamptz,
  actualizado     timestamptz not null default now()
);

alter table configuracion enable row level security;
alter table clientes      enable row level security;
alter table tratamientos  enable row level security;
alter table citas         enable row level security;
alter table excepciones   enable row level security;
alter table qr_ascensor   enable row level security;
alter table novedades     enable row level security;
alter table intentos      enable row level security;

create or replace function ahora_ec() returns timestamp
language sql stable as $$ select (now() at time zone 'America/Guayaquil') $$;

create or replace function hoy_ec() returns date
language sql stable as $$ select ahora_ec()::date $$;

create or replace function limpiar_qr_vencidos() returns int
language sql as $$
  with b as (
    delete from qr_ascensor
    where fecha + make_time(hora, 0, 0) + interval '1 hour' <= ahora_ec()
    returning 1
  ) select count(*)::int from b
$$;

create or replace function horas_hasta(f date, h int) returns numeric
language sql stable as $$ select extract(epoch from ((f + make_time(h, 0, 0)) - ahora_ec())) / 3600 $$;

create or replace function cupo_base(h int) returns int
language sql immutable as $$ select case when h in (12, 13, 17) then 2 else 3 end $$;

create or replace function cupo_dia(f date, h int) returns int
language sql immutable as $$
  select case when extract(dow from f)::int = 6 then (case h when 8 then 3 when 9 then 3 when 10 then 3 when 11 then 3 when 12 then 2 else 0 end)
              else cupo_base(h) end
$$;

create or replace function cupo_efectivo(f date, h int) returns int
language sql stable as $$
  select coalesce(
    (select cupo from excepciones where fecha = f and hora = h),
    (select least(cupo, cupo_dia(f, h)) from excepciones where fecha = f and hora is null),
    cupo_dia(f, h))
$$;

create or replace function dia_cerrado(f date) returns boolean
language sql stable as $$ select extract(dow from f)::int = any (dias_cerrados) from configuracion where id = 1 $$;

create or replace function estado_ocupa(e text) returns boolean
language sql immutable as $$ select e in ('confirmada', 'completada', 'no_asistio') $$;

create or replace function ocupados(f date, h int, excluir text default null) returns int
language sql stable as $$
  select count(*)::int from citas
  where fecha = f and hora = h and estado_ocupa(estado) and (excluir is null or id <> excluir)
$$;

create or replace function disponibilidad(f date, horas int[])
returns table (hora int, cupo int, ocupados int, pasada boolean, cerrado_dia boolean)
language sql stable as $$
  select h, cupo_efectivo(f, h), ocupados(f, h), horas_hasta(f, h) <= 0, dia_cerrado(f)
  from unnest(horas) as h order by h
$$;

create or replace function sesiones_usadas(t uuid) returns int
language sql stable as $$
  select coalesce((select sesiones_previas from tratamientos where id = t), 0) + (
    select count(*)::int from citas c, configuracion k
    where k.id = 1 and c.tratamiento_id = t
      and (c.estado = 'completada' or (k.no_asistio_descuenta and c.estado = 'no_asistio')))
$$;

create or replace function numero_sesion(t uuid, f date, h int) returns int
language sql stable as $$
  select case when t is null then null else
    coalesce((select sesiones_previas from tratamientos where id = t), 0) + 1 + (
      select count(*)::int from citas c, configuracion k
      where k.id = 1 and c.tratamiento_id = t and (c.fecha, c.hora) < (f, h)
        and (c.estado in ('completada', 'confirmada') or (k.no_asistio_descuenta and c.estado = 'no_asistio')))
  end
$$;

create or replace function revisar_tratamiento(t uuid) returns void
language sql as $$
  update tratamientos set estado = case when sesiones_usadas(id) >= sesiones_contratadas then 'terminado' else 'activo' end,
         actualizado = now()
  where id = t and estado in ('activo', 'terminado')
    and estado <> case when sesiones_usadas(id) >= sesiones_contratadas then 'terminado' else 'activo' end
$$;

create or replace function registrar(p_cita text, p_cedula text, p_accion text, p_actor text, p_detalle text)
returns void language sql as $$
  insert into novedades (cita_id, cedula, accion, actor, detalle) values (p_cita, p_cedula, p_accion, p_actor, coalesce(p_detalle, ''))
$$;

create or replace function validar_horario(f date, h int, admin boolean) returns void
language plpgsql stable as $$
declare k configuracion;
begin
  select * into k from configuracion where id = 1;
  if admin then return; end if;
  if dia_cerrado(f) then raise exception 'Ese día no atendemos'; end if;
  if horas_hasta(f, h) <= 0 then raise exception 'Esa hora ya pasó'; end if;
  if f > hoy_ec() + k.dias_adelante then raise exception 'Solo se puede reservar hasta % días adelante', k.dias_adelante; end if;
  if cupo_efectivo(f, h) = 0 then raise exception 'Esa hora no está disponible'; end if;
end $$;

create or replace function paquete_orden(t uuid) returns int
language sql stable as $$
  select case when x.tipo <> 'drenaje' then null else 1 + (
    select count(*)::int from tratamientos a where a.cedula = x.cedula and a.tipo = 'drenaje' and a.estado <> 'cancelado' and (a.creado, a.id) < (x.creado, x.id)) end
    from tratamientos x where x.id = t
$$;
create or replace function drenajes_anteriores(t uuid) returns int
language sql stable as $$
  select coalesce(sum(sesiones_usadas(a.id) + (select count(*) from citas c where c.tratamiento_id = a.id and c.estado = 'confirmada')), 0)::int
    from tratamientos x join tratamientos a on a.cedula = x.cedula and a.tipo = 'drenaje' and a.estado <> 'cancelado' and (a.creado, a.id) < (x.creado, x.id)
   where x.id = t and x.tipo = 'drenaje'
$$;

create or replace function paquete_lleno(t uuid) returns boolean
language sql stable as $$
  select sesiones_usadas(x.id) + (select count(*) from citas c where c.tratamiento_id = x.id and c.estado = 'confirmada') >= x.sesiones_contratadas
    from tratamientos x where x.id = t
$$;

create or replace function numero_compra(ced text, f date, h int) returns int
language sql stable as $$
  select (coalesce((select sum(sesiones_usadas(t.id) + (select count(*) from citas c where c.tratamiento_id = t.id and c.estado = 'confirmada'))
                      from tratamientos t where t.cedula = ced and t.tipo = 'drenaje' and t.estado <> 'cancelado'), 0)
          + (select count(*) from citas c where c.cedula = ced and c.por_comprar and c.estado = 'confirmada' and (c.fecha, c.hora) <= (f, h)))::int
$$;

create or replace function crear_cita(
  p_id text, p_fecha date, p_hora int, p_nombre text, p_cedula text, p_telefono text,
  p_cirugia text, p_notas text, p_acepto boolean, p_admin boolean, p_forzar boolean, p_tratamiento uuid
) returns citas
language plpgsql as $$
declare
  k configuracion;
  n int;
  t uuid;
  r citas;
  sobre boolean := false;
  espera boolean := false;
  compra boolean := false;
  u tratamientos;
begin
  perform pg_advisory_xact_lock(hashtext('slot:' || p_fecha || ':' || p_hora));
  perform pg_advisory_xact_lock(hashtext('ced:' || p_cedula));
  select * into k from configuracion where id = 1;

  if not p_admin and not coalesce(p_acepto, false) then
    raise exception 'Debes aceptar el uso de tus datos para reservar';
  end if;
  perform validar_horario(p_fecha, p_hora, p_admin);

  if not k.permitir_mismo_dia and exists (
    select 1 from citas where cedula = p_cedula and fecha = p_fecha and estado_ocupa(estado)
  ) then
    raise exception 'Ya tienes una cita ese día. Si quieres cambiar la hora, usa "Mi cita".';
  end if;

  n := ocupados(p_fecha, p_hora);
  if n >= cupo_efectivo(p_fecha, p_hora) then
    if p_admin and p_forzar then sobre := true;
    elsif cupo_efectivo(p_fecha, p_hora) = 0 then raise exception 'Esa hora está cerrada. Elige otra.';
    else raise exception 'Esa hora se acaba de llenar. Elige otra.';
    end if;
  end if;

  insert into clientes (cedula, nombre, telefono, acepto_datos, acepto_fecha)
  values (p_cedula, p_nombre, p_telefono, coalesce(p_acepto, false), case when p_acepto then now() end)
  on conflict (cedula) do update
    set telefono = excluded.telefono,
        acepto_datos = clientes.acepto_datos or excluded.acepto_datos,
        acepto_fecha = coalesce(clientes.acepto_fecha, excluded.acepto_fecha),
        actualizado = now();

  t := coalesce(p_tratamiento, (
    select id from tratamientos where cedula = p_cedula and estado = 'activo' order by creado desc limit 1));

  if t is null and not exists (select 1 from tratamientos where cedula = p_cedula and estado <> 'cancelado') then
    insert into tratamientos (cedula, tipo_cirugia, sesiones_contratadas, tipo, automatico)
    values (p_cedula, left(coalesce(p_cirugia, ''), 120), case when k.paquete_auto > 0 then k.paquete_auto else 10 end, 'drenaje', true) returning id into t;
    perform registrar(null, p_cedula, 'tratamiento', case when p_admin then 'admin' else 'cliente' end,
                      coalesce(nullif(left(coalesce(p_cirugia, ''), 120), ''), 'Paquete') || ' · ' || (select sesiones_contratadas from tratamientos where id = t) || ' sesiones (automático)');
  end if;

  if k.paquete_auto > 0 then
    select * into u from tratamientos
     where (t is not null and id = t) or (t is null and cedula = p_cedula and tipo = 'drenaje' and estado <> 'cancelado')
     order by creado desc limit 1;
    if u.id is not null and u.tipo = 'drenaje' and paquete_lleno(u.id) then
      t := (select id from tratamientos where cedula = p_cedula and estado = 'activo' and tipo = 'drenaje' and not paquete_lleno(id)
             order by creado desc limit 1);
      compra := t is null;
    end if;
  end if;

  if not p_admin and k.faltas_para_aprobar > 0 then
    espera := (select count(*) from citas where cedula = p_cedula and estado = 'no_asistio' and not falta_justificada
                 and fecha > hoy_ec() - 90) >= k.faltas_para_aprobar;
  end if;

  insert into citas (id, cedula, tratamiento_id, fecha, hora, nombre, telefono, cirugia, notas, sobrecupo, por_aprobar, por_comprar, creada_por)
  values (p_id, p_cedula, t, p_fecha, p_hora, p_nombre, p_telefono, coalesce(p_cirugia, ''), coalesce(p_notas, ''),
          sobre, espera or compra, compra, case when p_admin then 'admin' else 'cliente' end)
  returning * into r;

  perform registrar(r.id, r.cedula, case when compra then 'por_comprar' when espera then 'por_aprobar' else 'creada' end, case when p_admin then 'admin' else 'cliente' end,
                    to_char(p_fecha, 'YYYY-MM-DD') || ' ' || p_hora || ':00' || case when sobre then ' (sobrecupo)' else '' end);
  return r;
end $$;

create or replace function aprobar_cita(p_id text) returns citas
language plpgsql as $$
declare
  k configuracion;
  r citas;
  t uuid;
  u tratamientos;
begin
  select * into r from citas where id = p_id;
  if not found then raise exception 'No encontramos esa cita'; end if;
  perform pg_advisory_xact_lock(hashtext('ced:' || r.cedula));
  select * into k from configuracion where id = 1;
  select * into r from citas where id = p_id for update;
  if not r.por_aprobar or r.estado <> 'confirmada' then raise exception 'Esa reserva ya no está esperando aprobación'; end if;
  t := r.tratamiento_id;
  if r.por_comprar then
    t := (select id from tratamientos where cedula = r.cedula and estado = 'activo' and tipo = 'drenaje' and not paquete_lleno(id) order by creado desc limit 1);
    if t is null then
      select * into u from tratamientos where cedula = r.cedula and tipo = 'drenaje' and estado <> 'cancelado' order by creado desc limit 1;
      insert into tratamientos (cedula, tipo_cirugia, sesiones_contratadas, estetica, tipo)
      values (r.cedula, coalesce(u.tipo_cirugia, ''), case when k.paquete_auto > 0 then k.paquete_auto else 10 end, coalesce(u.estetica, ''), 'drenaje') returning id into t;
      perform registrar(null, r.cedula, 'tratamiento', 'admin', 'Compró otro paquete de ' || (select sesiones_contratadas from tratamientos where id = t) || ' drenajes');
    end if;
  end if;
  update citas set por_aprobar = false, por_comprar = false, tratamiento_id = t, actualizada = now() where id = p_id returning * into r;
  perform registrar(r.id, r.cedula, 'aprobada', 'admin', to_char(r.fecha, 'YYYY-MM-DD') || ' ' || r.hora || ':00');
  return r;
end $$;

create or replace function mover_cita(p_id text, p_fecha date, p_hora int, p_admin boolean, p_forzar boolean)
returns citas language plpgsql as $$
declare
  k configuracion;
  r citas;
  sobre boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext('slot:' || p_fecha || ':' || p_hora));
  select * into k from configuracion where id = 1;
  select * into r from citas where id = p_id for update;
  if not found then raise exception 'No encontramos esa cita'; end if;
  if r.estado <> 'confirmada' then raise exception 'Esa cita ya no se puede mover'; end if;
  if not p_admin and horas_hasta(r.fecha, r.hora) < k.horas_min_cambio then
    raise exception 'Solo se puede cambiar hasta % horas antes. Escríbenos por WhatsApp.', k.horas_min_cambio;
  end if;
  perform validar_horario(p_fecha, p_hora, p_admin);
  if not k.permitir_mismo_dia and exists (
    select 1 from citas where cedula = r.cedula and fecha = p_fecha and estado_ocupa(estado) and id <> p_id
  ) then
    raise exception 'Ya hay otra cita de esta persona ese día';
  end if;
  if ocupados(p_fecha, p_hora, p_id) >= cupo_efectivo(p_fecha, p_hora) then
    if p_admin and p_forzar then sobre := true;
    else raise exception 'Esa hora está llena. Elige otra.';
    end if;
  end if;
  perform registrar(r.id, r.cedula, 'movida', case when p_admin then 'admin' else 'cliente' end,
    'de ' || to_char(r.fecha, 'YYYY-MM-DD') || ' ' || r.hora || ':00 a ' || to_char(p_fecha, 'YYYY-MM-DD') || ' ' || p_hora || ':00');
  update citas set fecha = p_fecha, hora = p_hora, sobrecupo = sobre, recordatorio_enviado = false,
                   recordatorio_fecha = null, actualizada = now()
   where id = p_id returning * into r;
  return r;
end $$;

create or replace function cancelar_cita(p_id text, p_admin boolean) returns citas
language plpgsql as $$
declare
  k configuracion;
  r citas;
begin
  select * into k from configuracion where id = 1;
  select * into r from citas where id = p_id for update;
  if not found then raise exception 'No encontramos esa cita'; end if;
  if r.estado <> 'confirmada' then raise exception 'Esa cita ya no se puede cancelar'; end if;
  if not p_admin and horas_hasta(r.fecha, r.hora) < k.horas_min_cambio then
    raise exception 'Solo se puede cancelar hasta % horas antes. Escríbenos por WhatsApp.', k.horas_min_cambio;
  end if;
  update citas set estado = case when p_admin then 'cancelada_admin' else 'cancelada_cliente' end, actualizada = now()
   where id = p_id returning * into r;
  perform registrar(r.id, r.cedula, 'cancelada', case when p_admin then 'admin' else 'cliente' end,
                    to_char(r.fecha, 'YYYY-MM-DD') || ' ' || r.hora || ':00');
  return r;
end $$;

create or replace function marcar_asistencia(p_id text, p_estado text) returns citas
language plpgsql as $$
declare
  r citas;
  tr tratamientos;
begin
  if p_estado not in ('completada', 'no_asistio', 'confirmada') then raise exception 'Estado inválido'; end if;
  select * into r from citas where id = p_id for update;
  if not found then raise exception 'No encontramos esa cita'; end if;
  if not estado_ocupa(r.estado) then raise exception 'Esa cita está cancelada'; end if;
  if r.por_aprobar and r.estado = 'confirmada' and p_estado = 'completada' then raise exception 'Primero aprueba esta reserva y después marca la asistencia'; end if;
  update citas set estado = p_estado, actualizada = now() where id = p_id returning * into r;
  perform registrar(r.id, r.cedula, case p_estado when 'completada' then 'asistio' when 'no_asistio' then 'no_asistio' else 'asistencia_borrada' end, 'admin',
                    to_char(r.fecha, 'YYYY-MM-DD') || ' ' || r.hora || ':00');
  if r.tratamiento_id is not null then
    select * into tr from tratamientos where id = r.tratamiento_id;
    if tr.estado = 'activo' and sesiones_usadas(tr.id) >= tr.sesiones_contratadas then
      update tratamientos set estado = 'terminado', actualizado = now() where id = tr.id;
    elsif tr.estado = 'terminado' and sesiones_usadas(tr.id) < tr.sesiones_contratadas then
      update tratamientos set estado = 'activo', actualizado = now() where id = tr.id;
    end if;
  end if;
  return r;
end $$;

create or replace function normalizar_nombre(n text) returns text
language sql immutable as $$
  select trim(regexp_replace(translate(lower(coalesce(n, '')), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g'))
$$;

drop function if exists unir_importada(text, text);
create or replace function unir_importada(ced text, tel text, nom text default null) returns boolean
language plpgsql as $$
declare vieja text; t text := right(regexp_replace(coalesce(tel, ''), '[^0-9]', '', 'g'), 9);
begin
  if ced !~ '^[0-9A-Z]{5,20}$' or ced ~ '^PCT[0-9]' or exists (select 1 from clientes where cedula = ced) then return false; end if;
  if length(t) >= 9 then
    select cedula into vieja from clientes
     where codigo is not null and cedula ~ '^PCT[0-9]' and right(regexp_replace(telefono, '[^0-9]', '', 'g'), 9) = t
     order by actualizado desc limit 1;
  end if;
  if vieja is null and nom is not null then
    select min(cedula) into vieja from clientes
     where codigo is not null and cedula ~ '^PCT[0-9]' and coalesce(regexp_replace(telefono, '[^0-9]', '', 'g'), '') = ''
       and normalizar_nombre(nombre) = normalizar_nombre(nom)
    having count(*) = 1;
  end if;
  if vieja is null then return false; end if;
  update clientes set cedula = ced, actualizado = now() where cedula = vieja;
  update novedades set cedula = ced where cedula = vieja;
  return true;
end $$;

alter table configuracion add column if not exists clave_enfermeria text;

alter table citas add column if not exists falta_justificada boolean not null default false;
alter table tratamientos add column if not exists garantia_restaurada boolean not null default false;
alter table configuracion add column if not exists faltas_perdonadas int not null default 1 check (faltas_perdonadas >= 0);

drop view if exists tratamientos_resumen;
create view tratamientos_resumen with (security_invoker = true) as
select t.*,
       sesiones_usadas(t.id) as usadas,
       (select count(*)::int from citas c where c.tratamiento_id = t.id and c.estado = 'confirmada') as agendadas,
       (select count(*)::int from citas c where c.tratamiento_id = t.id and c.estado = 'no_asistio') as faltas,
       (select count(*)::int from citas c where c.tratamiento_id = t.id and c.estado = 'no_asistio' and not c.falta_justificada) as faltas_injustificadas,
       (select to_char(max(c.fecha), 'YYYY-MM-DD') from citas c where c.tratamiento_id = t.id and c.estado = 'completada') as ultima_asistida,
       (select to_char(min(c.fecha), 'YYYY-MM-DD') from citas c where c.tratamiento_id = t.id and c.estado = 'confirmada' and c.fecha >= hoy_ec()) as proxima
from tratamientos t;

drop view if exists clientes_resumen;
create view clientes_resumen with (security_invoker = true) as
select c.*,
       count(x.id) filter (where x.estado = 'completada')::int as sesiones,
       count(x.id) filter (where x.estado = 'no_asistio')::int as faltas,
       count(x.id) filter (where x.estado = 'confirmada' and x.fecha >= hoy_ec())::int as proximas,
       max(x.fecha) filter (where estado_ocupa(x.estado)) as ultima_fecha,
       (select t.tipo_cirugia from tratamientos t where t.cedula = c.cedula order by t.creado desc limit 1) as cirugia
from clientes c
left join citas x on x.cedula = c.cedula
group by c.cedula;
