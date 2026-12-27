# Guía del modo edición y las herramientas de desarrollo

Casi todo lo de esta guía **solo existe con `npm run dev`**. En el juego empaquetado no aparece.
Algunas cosas también se pueden activar con la marca de pruebas (`?pruebas` en la dirección, o
`localStorage['frankmangames.dev'] = '1'`).

## Teclas rápidas

| Tecla | Qué hace |
|---|---|
| F12 | Abre y cierra el editor del mundo (ver abajo). |
| º | Inspector de escena. Con Alt + clic en el mundo dice qué malla es; también permite apagar y encender capas. |
| F2 | Acelera el reloj del día ×40 (pulsa otra vez para volver a la velocidad normal). |
| F3 | Adelanta el reloj 3 horas. |
| Fin | Medidor de daño. |
| Insert | Cambia el clima al siguiente. |

## Piedras Pintadas en desarrollo

- En `npm run dev` el menú de cualquier Piedra **lista todas las piedras de todas las provincias**.
  Al pulsar una te teletransporta allí y la marca como conocida.
- Para ver solo las conocidas, como en una partida normal, escribe en la consola
  `localStorage['frankmangames.devAllStones'] = '0'` y recarga la página. Para volver a verlas todas,
  borra esa clave.
- **Punto de regreso:** se elige a mano. En el menú de la piedra donde estás aparece el botón
  «Guardar «X» como punto de regreso». Tocar o viajar a una piedra no lo cambia.

## Editor del mundo (F12)

Sirve para tres cosas: **crear un mapa desde cero y jugarlo**, retocar el mundo exterior y retocar el
piso de mazmorra donde estés. La guía corta está dentro del propio editor (**F1**).

**Crear un mapa nuevo**

1. F12, botón del mapa (arriba a la izquierda) → **Mapa nuevo**: nombre, medida y suelo de base.
2. Pinta el suelo con el **Pincel** (B): pasto, tierra, arena, nieve, losa o agua.
3. Pon piezas: clic en una ficha de la izquierda y clic en el mapa. Hay casas, árboles, pasto,
   utilería, criaturas y personajes. Se sigue poniendo la misma hasta pulsar Esc.
4. **P** para probarlo con tu personaje; Esc vuelve al editor donde estabas.
5. **Ctrl+S** lo guarda en `data/maps/propios/<id>.json`. Con «Abierto a los jugadores» marcado, sale
   como destino en la Piedra Pintada de Villa Raspadura.

**Teclas para orientar piezas (como en Blender)**

| Tecla | Qué hace |
|---|---|
| G / R / S | Mover, girar o cambiar el tamaño siguiendo el ratón |
| X / Z mientras mueves | Sólo por ese eje |
| Un número | El valor exacto: `G X 5` mueve 5 m; `R 45` gira 45°; `S 1.5` agranda la mitad |
| Ctrl / Mayús | Invertir el ajuste a la rejilla / ir más despacio |
| Clic o Intro · clic derecho o Esc | Confirmar · cancelar |
| Mayús+D · Supr o X · F | Duplicar · borrar · llevar la cámara a la pieza |
| Ctrl+Z · Ctrl+Y | Deshacer · rehacer |

**Cámara:** WASD pasea, la rueda acerca y el botón derecho gira la vista. El botón del sol pone luz de
mediodía mientras editas; no cambia la hora del juego.

**Qué escribe:** el mundo exterior guarda en los JSON de `data/`; una mazmorra, en
`data/dungeons/<id>/floors/NNN.json`; un mapa propio, en `data/maps/propios/`. Sólo se guarda en
desarrollo (`npm start`); el botón de descarga baja una copia del archivo.

**Límites de hoy:** el suelo de los mapas propios es llano y los personajes que pongas son los que ya
existen en el juego. Las fichas de piezas salen de `data/editor/piezas.json`, que se regenera con
`node scripts/catalogoPiezas.mjs` cuando entra un modelo nuevo.

## Partidas de prueba y ajustes

- **Partidas de prueba:** en la pantalla de personajes hay partidas ya preparadas, sacadas de
  `data/dev/presets.json`. Puedes añadir o cambiar partidas en ese archivo.
- **Opciones → Desarrollo:** perfil de progresión y deslizadores por nivel. Solo afectan a las
  partidas de prueba.
- **Montura y catálogo de pruebas:** en desarrollo se te da una montura y un objeto de cada tipo.
  Para quitarlos: `localStorage['frankmangames.devMount'] = '0'` y recarga.

## Consola (F12 del navegador de Electron / Ctrl+Mayús+I)

- `window.__game` da acceso al estado del juego en desarrollo, para mirar o tocar valores a mano.

## Si sale «Failed to fetch dynamically imported module»

Es la caché de Vite desfasada. Ya está corregido en `vite.config.ts`, pero si vuelve a pasar:
cierra `npm run dev`, borra la carpeta `node_modules/.vite` y arráncalo otra vez.
