---
name: "Centro Drenar — Design System"
description: "Sistema de diseño sereno y orgánico para Centro Drenar, enfocado en reservas rápidas desde el celular y gestión clínica clara."
---

## Overview

Centro Drenar combina calma clínica y calidez humana para pacientes postoperatorios y clientes frecuentes de drenaje linfático. El estilo visual apuesta por **capas tonales suaves sobre blanco perla**, tipografía legible de alto contraste y esquinas orgánicas que transmiten cuidado sin caer en la frialdad hospitalaria ni en el exceso decorativo.

## Colors

La paleta parte de un **blanco perla** (`#F8F9FA`) limpio como lienzo principal, acompañado de un **verde esmeralda profundo** (`#003E1C` / `#1E5631`) para acciones principales y estados de disponibilidad, y un **ámbar cálido** (`#8F4E00` / `#D9822B`) para avisos de cupos limitados y acentos puntuales.

- **Primary:** Verde esmeralda profundo para confirmar citas, horarios seleccionados y elementos de marca.
- **Secondary:** Ámbar cálido para alertas de últimos cupos o recordatorios sin generar alarma innecesaria.
- **Surfaces:** Capas tonales neutras (`surface-container-low` a `surface-container-highest`) que separan bloques sin depender de bordes pesados.

```yaml
colors:
  accent: "#D9822B"
  light:
    primary: "#003E1C"
    on-primary: "#FFFFFF"
    primary-container: "#1E5631"
    on-primary-container: "#C4FFCD"
    secondary: "#8F4E00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFEEE2"
    on-secondary-container: "#6D3A00"
    tertiary: "#5B222E"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFD9DD"
    on-tertiary-container: "#551D29"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8F9FA"
    on-background: "#191C1D"
    surface: "#F8F9FA"
    surface-dim: "#D9DADB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F4F5"
    surface-container: "#EDEEEF"
    surface-container-high: "#E7E8E9"
    surface-container-highest: "#E1E3E4"
    on-surface: "#191C1D"
    surface-variant: "#DCE5DA"
    on-surface-variant: "#414941"
    outline: "#717970"
    outline-variant: "#C0C9BE"
    inverse-surface: "#2E3132"
    inverse-on-surface: "#F0F1F2"
    inverse-primary: "#99D4A4"
  dark:
    primary: "#99D4A4"
    on-primary: "#003919"
    primary-container: "#1E5631"
    on-primary-container: "#C4FFCD"
    secondary: "#FFB77A"
    on-secondary: "#4C2700"
    secondary-container: "#6D3A00"
    on-secondary-container: "#FFEEE2"
    tertiary: "#FFB2BD"
    on-tertiary: "#551D29"
    tertiary-container: "#773844"
    on-tertiary-container: "#FFD9DD"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111415"
    on-background: "#E1E3E4"
    surface: "#111415"
    surface-dim: "#111415"
    surface-bright: "#373A3B"
    surface-container-lowest: "#0C0F10"
    surface-container-low: "#191C1D"
    surface-container: "#1D2021"
    surface-container-high: "#282A2B"
    surface-container-highest: "#323536"
    on-surface: "#E1E3E4"
    surface-variant: "#414941"
    on-surface-variant: "#C0C9BE"
    outline: "#8A9389"
    outline-variant: "#414941"
    inverse-surface: "#E1E3E4"
    inverse-on-surface: "#2E3132"
    inverse-primary: "#326942"
```

## Typography

Usamos **Lato** en titulares por su calidez humanista y lectura inmediata, **Plus Jakarta Sans** en cuerpo y controles por su geometría abierta en pantallas móviles, y **Red Hat Mono** para horarios, cédulas y códigos de acceso al ascensor.

```yaml
typography:
  display-lg:
    fontFamily: "Lato"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Lato"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Lato"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Lato"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

El sistema usa un **Fluid Grid** en móvil (`390px`, margen lateral `16px`) con ritmo estricto de `8px` (y medio paso de `4px` para microajustes). Las tarjetas y secciones respiran con `16px` o `24px` de relleno, y cada objetivo táctil mantiene al menos `48px` de altura para facilitar el uso con una mano.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

La jerarquía se resuelve mediante **capas tonales** (`surface` -> `surface-container-lowest` para tarjetas activas -> `surface-container-low` para bloques secundarios) sin sombras pesadas ni bordes gruesos. Solo la barra inferior fija de confirmación y los modales usan una elevación sutil para separarse del contenido desplazable.

## Shapes

Las tarjetas principales utilizan esquinas orgánicas de `16px` (`lg`), los botones e inputs usan `12px` (`md`), y los chips de días o insignias de cupos usan `9999px` (`full`) o `12px` según su densidad.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Las transiciones son rápidas y serenas: los cambios de estado en botones y franjas horarias responden en `120ms`, mientras que la aparición de tarjetas de confirmación o cambio entre "Reservar" y "Mi cita" se resuelven en `220ms` con desaceleración suave. Se respeta `prefers-reduced-motion` y solo se animan `transform`, `opacity` y color.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono de voz:** Cercano, tranquilo y directo. Acompaña sin tecnicismos médicos ni frases publicitarias vacías. Ejemplo: *"Elige tu horario"* en lugar de *"Seleccione su franja de atención"*.
- **Mayúsculas:** Tipo oración (*Sentence case*) en títulos, botones y etiquetas.
- **Terminología:** Usar siempre **cita** (no turno ni reserva), **cupo** (no vacante), **cédula** (no documento) y **QR del ascensor** (no pase ni ticket).
- **Acciones:** Verbos claros con resultado concreto (*Confirmar cita*, *Cambiar hora*, *Cancelar cita*, *Buscar mi cita*).
- **Números y horas:** Formato 24h claro (`09:00`, `12:00`, `18:00`) con `tabular-nums` para alinear franjas horarias y conteo de cupos.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
