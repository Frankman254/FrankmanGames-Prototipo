# Arquitectura actual

Mapa de implementación inspeccionado2026-11-02, no propuesta de refactor.

| Lugar | Responsabilidad | Relación verificable |
|---|---|---|
| `electron/` | Ventana de escritorio y proceso principal | Destino Windows; juego en renderer, sin cargar URLs remotas en producción |
| `src/main.ts` | Composición de sesión, mundo, entrada, vistas e interiores | Coordina CryptScene/BankScene y enlaza sesión al mundo; no constituye servidor. El clic de andar declara sus objetivos y los ordena `src/input/clickRouter.ts` (ARQ-01) |
| `src/app/frameLoop.ts` | Esqueleto del fotograma: límite de FPS, tope del paso, orden de fases y mediciones (ARQ-06) | Las fases (`frameControls`, `frameSimulate`, `frameEvents`, `framePresent`) siguen en `main.ts` |
| `src/data/index.ts`, `src/rpg/content.ts` | Carga y validación de datos | JSON→RpgContent; campos no parseados como configInicial no llegan al juego. `src/data/`, `src/sim/` y `src/rpg/` no importan `render/`, `ui/`, `scenes/` ni Babylon (`tests/data/arq03_capas.test.ts`, ARQ-03) |
| `src/rpg/contracts.ts` | Definiciones de contenido, vistas, comandos y guardado | Contrato usado por lógica y menús |
| `src/rpg/character.ts` | Personaje, stats, equipo, inventario, banco y reconstrucción de guardado | Comparte el mismo personaje con GameSession y World; no son dos estados independientes |
| `src/rpg/items.ts`, `bank.ts` | Creación de copias, mochila por peso, equipo/sets y almacén personal | Identidad por UID; las reglas de fusión/restauración requieren C01/C02 |
| `src/rpg/session.ts` | Comandos de interfaz, misiones, comercio, Pulso y botín pendiente | Delega movimiento/efectos al mundo enlazado y expone vistas para menús |
| `src/sim/` | Paso fijo, navegación, encuentros, combate y entidades | Lógica independiente del DOM/Babylon; World usa Character compartido. Pesca, recolección, vuelo, trampas e interacción con PNJ y botín (`interaction.ts`, ARQ-02) son módulos con «anfitrión»: reciben una interfaz estrecha del `World` |
| `src/scenes/` | Transiciones de cripta y banco | Construyen mundos de interior conservando personaje; main coordina vistas/guardado |
| `src/render/`, `src/camera/` | Babylon, representación e interacción de cámara | Consumen simulación; no confundir presencia visual con reglas RPG |
| `src/ui/menus/`, `src/ui/map/` | DOM/CSS, mochila/comercio/banco, mapa y minimapa | Mapas con canvas HTML real; no se migraron a mallas Babylon |
| `src/world/` | Terreno, zonas, cartografía, viaje y sectores | Streaming es selección de sectores; carga regional real pendiente |
| `src/audio/` | Motor Web Audio, música contextual y efectos sintetizados | Buses (master, música, efectos, ambiente, interfaz) con limitador; contextos musicales con crossfade exponencial de 2 s (AUD-J2); SFX por recetas de `data/audio/sfx.json` |
| `server/` | Servidor autoritativo local en loopback: `maps.ts` abre copias del mapa, `gameServer.ts` recibe órdenes y manda instantáneas, `pages.ts` genera el terreno en hilos | No guarda nada ni hay cuentas; el juego no se conecta |
| `src/sim/sharedPlay.ts`, `fights.ts`, `sharing.ts` | Varios jugadores en un `World`: la pelea de cada grupo y el reparto de XP y botín | Solo existen con `WorldOptions.shared`; la partida de un jugador no los crea |
| `tests/`, `scripts/balance/` | Regresión y mediciones | Vitest no sustituye typecheck, build ni prueba visual. Fixture compartido en `tests/fixtures/overworld.ts` (QA-03) cachea overworld, worldData y gameData en `globalThis` para evitar reconstruir el mundo en cada archivo de prueba |

Datos vigentes: `data/`. Borradores de diseño: [propuestas](propuestas/README.md), sin carga automática. Assets: [procedencia](../PROCEDENCIA.md). Reglas de juego y clean-room: [AGENTS](../AGENTS.md).

No se ha decidido extraer equipment/roll: el intento previo fue incompatible. Antes de una extracción futura debe demostrarse conservación de comportamiento a través de los contratos existentes; no es una tarea de esta limpieza.

## Dónde va cada cosa (2026-11-13)

El paso a paso de cada tipo de contenido, con sus reglas y su reparto, está en [COMO_CREAR](COMO_CREAR.md).

Regla general: **el contenido es dato, no código**. Si para añadir un monstruo o un hechizo hay que tocar `src/`, falta una pieza del sistema y eso se pide como tarea aparte.

| Quiero añadir o cambiar… | Datos | Código que lo lee | Arte | Se comprueba con |
|---|---|---|---|---|
| **Un hechizo** | `data/rpg/spells.json` (cifras, nivel, rango), `data/rpg/statuses.json` (estados) | `src/rpg/spells.ts`, `src/rpg/effects.ts`; tipos en `src/rpg/contracts.ts` | Efecto en `data/spell-fx.json` y `src/render/fx/`; icono en `assets/icons/` | `npm test`, `npm run balance:v3` |
| **Una mecánica de hechizo nueva** | Un tipo nuevo en `EffectDef` | `src/rpg/contracts.ts` + `src/sim/` (sin Babylon ni DOM) | `src/render/fx/` aparte | Prueba propia en `tests/` |
| **Un monstruo** | `data/rpg/enemies.json`, botín en `data/rpg/loot.json`, conducta en `data/rpg/tactics.json` | `src/rpg/enemy.ts`, `src/sim/enemies.ts` | `assets/models/<id>.glb` + `scripts/blender/<id>.py` y `validar_<id>.py` | `npm test`; ficha de [04](diseno/04_BESTIARIO.md) |
| **Un jefe** | Lo anterior + `data/bosses.json` | `src/sim/bossPhases.ts` | Igual | Prueba de fases |
| **Una misión** | `data/rpg/quests.json`; quien la da en `data/rpg/npcs.json` | `src/rpg/quests.ts`, `src/rpg/session.ts` | — | Prueba de la cadena de principio a fin |
| **Un PNJ o tienda** | `data/rpg/npcs.json`, `data/rpg/merchants.json` | `src/rpg/shop.ts`, `src/render/npcView.ts` | Modelo en `assets/models/` | Recorrido en Electron |
| **Un objeto o conjunto** | `data/rpg/items.json`, `data/rpg/sets.json` | `src/rpg/items.ts` | Icono | `tests/rpg/` |
| **Una zona** | `data/zones.json`, `data/vegetation.json`, `data/navpaint.json`, `data/ambient.json`, `data/stones.json` | `src/world/`, `src/data/zonesSchema.ts` | — | Editor F12 ([guía](GUIA_DESARROLLO.md)); ficha de [05](diseno/05_VERSION_ESTABLE.md) |
| **Un piso de mazmorra** | `data/dungeons/` | `src/scenes/`, `src/data/dungeonSchema.ts` | Piezas en `assets/models/` | Escenario `cripta` de QA |
| **Un modelo 3D** | Registro en `data/assets.json` y en [PROCEDENCIA](../PROCEDENCIA.md) | `src/render/modelFiles.ts`, `assetCache.ts` | GLB en `assets/`, editable en `arte/blender/<modelo>.blend` | `validar_<modelo>.py` |
| **Música o sonido** | `data/audio/` | `src/audio/` | `assets/` + PROCEDENCIA | `scripts/checkMusic.ts` |
| **Un texto de interfaz** | `data/i18n/` | `src/i18n.ts` | — | `scripts/i18nUi.mjs` |
| **Una cifra de progresión** | `data/rpg/progression.json`, `data/rpg/classes.json` | `src/rpg/progression.ts`, `stats.ts` | — | `npm run balance:v3`. Nunca se relaja una prueba para que pase |
| **Una partida de prueba** | `data/dev/presets.json` | `src/dev/presets.ts` | — | — |

Dónde **no** va nada:
- Pruebas, capturas, vídeos, `.blend` de trabajo y reportes: `work/<agente>-<tarea>/` (fuera de Git).
- Ideas sin aprobar: `docs/propuestas/`. Dirección de diseño vigente: [docs/diseno](diseno/README.md).
- Documentos vencidos: `docs/historico/`.

## Tras ARQ-07…10 (2026-12-24)

El combate salió de `World` a cuatro módulos que comparten un anfitrión (`makeCombatHost()`). `World` conserva la misma API pública y les delega.

| Archivo | Líneas | Qué contiene |
|---|---|---|
| `src/sim/world.ts` | 3.053 (llegó a 4.013) | Estado, participantes, daño y estados, trampas, encuentros, tacleo |
| `src/sim/loot.ts` | 259 | Botín del suelo, robo, recogida, y XP y botín por cada muerte (ARQ-10) |
| `src/sim/petKeeper.ts` | 194 | Mascotas e invocados: aparición, dueño y vista del mundo de cada una (ARQ-10) |
| `src/core/` | — | `rng.ts` y `vec2.ts`; no importa nada del juego (ARQ-07) |
| `src/sim/casting.ts` | 679 | Validar, encolar y lanzar hechizos; acercarse y atacar |
| `src/sim/targeting.ts` | 240 | A quién alcanza un hechizo, alcance, línea de visión y ayuda al apuntar |
| `src/sim/displacement.ts` | 209 | Empujar, atraer, saltar, parpadear e intercambiar |
| `src/sim/spellPreview.ts` | 208 | Vista previa del hechizo apuntado |
| `src/main.ts` | 2.713 (antes 3.156) | Primera parte de ARQ-11: las partidas de prueba pasaron a `src/dev/presetsMenu.ts` (269) y el banco `?bench` a `src/dev/bench.ts` (244) |

Una mecánica nueva de hechizo toca `casting.ts` o `displacement.ts`, no `world.ts`.

## Mapa tras ARQ-01…06 (2026-12-13)

Las cifras de `world.ts` y `main.ts` de esta tabla son las de esa fecha; las actuales están arriba.

Medido con `wc -l` y `grep` sobre `master` después de ENG-01. Entre paréntesis, la auditoría de la mañana del mismo día (`work/claude-auditoria/INFORME.md`).

| Archivo | Líneas | Imports | Qué salió | Qué queda dentro |
|---|---|---|---|---|
| `src/main.ts` | 2.864 (2.812; 2.876 antes de ARQ-05) | 96 | El orden del clic a `src/input/clickRouter.ts` (ARQ-01), el esqueleto del fotograma a `src/app/frameLoop.ts` (ARQ-06) y la búsqueda del enemigo junto al clic a `src/ui/clickMove.ts` (ARQ-05) | 63 funciones sueltas: cambio de lugar (`enterPlace`, `switchInterior`, `newWorld`, `placeWorld`, `installWorld`, `resumeOutdoor`), piedras de viaje, guardado, cámara, las fases del fotograma y los menús de depuración (`devPresetsMenu`, `tierGroup`, `cryptGroup`…) |
| `src/sim/world.ts` | 3.853 (3.754) | 44 | Hablar, recoger y diálogo a `src/sim/interaction.ts` (ARQ-02) | 166 métodos: lanzamiento y validación de hechizos, daño y estados, desplazamientos (empujar, atraer, saltar, teletransporte, intercambio), invocaciones, botín y recompensas, mascotas, bloqueo y placaje, encuentros, vuelo y montura |
| `src/ui/menus/index.ts` | 1.854 (1.893) | 66 | La cola de avisos y el texto de muerte a `src/ui/menus/banners.ts` (ARQ-05) | Construcción de todos los paneles y un enrutado de menús con 20 `case` |
| `src/rpg/content.ts` | 2.032 (2.032) | — | Nada | Parser y validación de todo el contenido RPG |

Por carpeta: `src/ui/` 105 archivos y 26.676 líneas, `src/render/` 98 y 20.424, `src/rpg/` 30 y 9.841, `src/sim/` 39 y 9.275, `src/world/` 35 y 8.818. Las pruebas viven en `tests/<sistema>/`, sin archivos sueltos en la raíz (ARQ-04).

Dependencias, contadas por línea `import … from`:

| De → a | Veces | Detalle |
|---|---|---|
| `sim` → `rpg` | 32 | `contracts` 9, `character` 5, `content` 4, `progression` 3. Es lo esperable: la simulación aplica las reglas RPG |
| `rpg` → `sim` | 4 | `damage` 2, `shoals` 1, `combat` 1 (eran 17 antes de ARQ-07) |
| `ui` → `rpg` | 53 | 36 son `contracts` (tipos y vistas); el resto, `items` 5, `compendium` 2 y sueltas |
| `ui` → `sim` | 23 | Hay 14 archivos de `ui/` y `render/` que importan `sim/world` directamente |
| `render` → `sim` | 29 | Lectura de estado para dibujar |
| `data`, `sim`, `rpg` → `render`, `ui`, `scenes`, Babylon | 0 | Vigilado por `tests/data/arq03_capas.test.ts` |

### Lo que sigue siendo espagueti

1. **`World` sigue siendo grande.** El lanzamiento, los objetivos y los desplazamientos ya salieron (ARQ-08 y ARQ-09); el botín, las recompensas y las mascotas también (ARQ-10). Quedan dentro el daño y los estados.
2. **`main.ts` sigue siendo el sitio de todo lo que no tiene sitio.** Cambiar de lugar (exterior, cripta, banco, casa) son seis funciones que se llaman entre sí y comparten variables de módulo. Las partidas de prueba y el banco ya viven en `src/dev/`.
3. **`ui` y `render` leen el `World` entero.** 14 archivos importan `sim/world`, así que cualquier campo público es contrato sin querer.
4. ~~Ciclo `rpg` ↔ `sim` por utilidades~~ resuelto (ARQ-07): quedan 4 importaciones de `rpg` a `sim` (`damage`, `combat` y `shoals`).
5. **`menus/index.ts` monta todos los paneles.** Añadir un panel obliga a tocar el constructor común y el `switch` de 20 casos.
6. **Una prueba sin entorno.** `jl53_chatGrip` sigue copiando la lógica porque Vitest corre sin DOM.

### ARQ-07 en adelante (autorizadas por el creador el 2026-12-23: «trata de refactorizarlo»; ARQ-13 espera su visto bueno a la dependencia)

Mismo método que ARQ-01…06: una extracción por entrega con el patrón de anfitrión, sin cambio de comportamiento ni de cifras, con el mismo número de pruebas o más y con Electron cuando toque la entrada o el combate.

| Id | Qué | Por qué primero o después |
|---|---|---|
| ARQ-07 (hecha 2026-12-24) | `rng.ts` y `vec2.ts` pasan a `src/core/`, que no importa nada del juego; `sim` y `rpg` los importan de ahí | Rompe 13 de las 17 flechas `rpg→sim` moviendo archivos. Es la más barata y no toca lógica |
| ARQ-08 (hecha 2026-12-23) | Lanzamiento de hechizos de `world.ts` a `src/sim/casting.ts` (`checkCast`…`execute`, `targetsOf`, alcance y línea de visión) | El trozo más grande y el que más crece. Necesita las pruebas de combate que ya existen como red |
| ARQ-09 (hecha 2026-12-23; `summon` se queda en `World`) | Desplazamientos (`push`, `pull`, `dash`, `blink`, `swap`, `teleport`, `summon`) a `src/sim/displacement.ts` | Depende de ARQ-08 solo por el anfitrión |
| ARQ-10 (hecha 2026-12-24) | Botín y recompensas (`dropLoot`, `collect`, `tickLoot`, `rewardDeaths`) y mascotas (`spawnPet`, `syncPets`, `tickPets`) a módulos propios | Independiente de ARQ-08 |
| ARQ-11 (depuración hecha 2026-12-23; faltan los lugares) | Cambio de lugar de `main.ts` a `src/app/places.ts`, y los menús de depuración a `src/dev/` | La más arriesgada: toca guardado y escenas. Se prueba en Electron con las cuatro transiciones |
| ARQ-12 | Una vista de solo lectura del `World` para `ui` y `render`, empezando por los 14 archivos que lo importan | Grande y gradual. Tiene más sentido cuando se decida el servidor (MUN-PERSIST-01) |
| ARQ-13 | Entorno DOM para Vitest (happy-dom o jsdom, como dependencia de desarrollo registrada en `PROCEDENCIA.md`), y `jl53_chatGrip` prueba el componente real | Pequeña. Necesita que el creador apruebe la dependencia |
| ARQ-14 | Cada panel de `menus/index.ts` se registra solo, y desaparece el `switch` | Cuando se añada el siguiente panel |

## Desorden conocido

Cada punto es una tarea de [TAREAS](TAREAS.md), sección «Dirección de diseño». Ninguna cambia el comportamiento del juego.

| Problema | Medida | Tarea |
|---|---|---|
| Archivos que hacen demasiado | Ver «Mapa tras ARQ-01…06». `src/sim/world.ts` 3.053 líneas, `src/main.ts` 2.713, `src/rpg/content.ts` 2.183, `src/ui/menus/index.ts` 1.947 (2026-12-23) | D-43; ARQ-11 en adelante |
| Dependencias en ciclo o al revés | `sim` importa 32 veces de `rpg` y `rpg` 4 de `sim` (desde ARQ-07). `data→render` cortado (ARQ-03, hecha 2026-12-13) | Resuelto |
| ~~Pruebas sin orden~~ resuelto (2026-12-13) | Las sueltas pasaron a `tests/<sistema>/` (ARQ-04) y las que copiaban la lógica prueban ahora la función real (ARQ-05). Queda `jl53_chatGrip`, que necesita un entorno DOM | ARQ-04, ARQ-05; ARQ-13 (propuesta) |
| Datos con pareja vieja | `data/zone.json` y `zones.json`; `data/dungeon.json` y `data/dungeons/`; `data/enemies.json` y `data/rpg/enemies.json` | D-42 |
| Un solo archivo por tipo de contenido: dos agentes chocan al editarlo | `spells.json`, `enemies.json`, `quests.json` | D-44 (solo si hay choques reales) |
| No hay comprobación de referencias entre datos | Una misión puede citar un monstruo que no existe | D-45 |
| ~~Documentos fechados en la raíz de `docs/`~~ resuelto (2026-11-17) | Auditoría de Junie, plan RPG V4, informes de balance V2 y V3 y `local-ai/` movidos a `docs/historico/` | D-41 |
| ~~Pruebas de agentes en `arte/`~~ resuelto (2026-11-14) | Las 14 carpetas de pruebas de OMP y `auditoria-densidad` se movieron a `work/omp-*`; `arte/` queda sólo con `blender/` y `patrones/` | D-40 |

## Plan técnico incremental (2026-11-17)

Orden: primero lo que pide la rebanada 1–10, luego el hito 1–40. Cada paso es una tarea pequeña de [TAREAS](TAREAS.md); ninguna reescribe `src/sim/`, `src/rpg/`, `src/world/` ni el editor (D-43). «Sin tarea» quiere decir que no hace falta nada hasta que una entrega lo pida.

| Área | Estado comprobado | Siguiente paso | Tarea |
|---|---|---|---|
| Simulación y render separados | `src/sim/` no importa Babylon ni el DOM (grep, 2026-11-17). `main.ts` avanza la simulación a paso fijo con `clock.advance` e interpola con `alpha` en las vistas | Mantener la regla. `world.ts` (2 516 líneas) se reduce solo por extracciones | D-43 |
| Contratos de datos RPG | El parser de `src/rpg/content.ts` valida esquemas, pero topa niveles en 100 y no comprueba referencias cruzadas; hay un id con letra cirílica | Comprobación de referencias, tope explícito e ids ASCII | D-45, TEC-02, DATA-01 |
| Editor F12 | Ámbitos exterior y mazmorra; guardado en caliente; gizmo blindado (J1) | Casas en el editor | E03 |
| Prefabs | `src/editor/prefabRegistry.ts` cataloga objetos manuales de mazmorra con valores por defecto y validación | Ampliar al exterior cuando E03 lo necesite | Sin tarea |
| Play Mode | `PlayModeController` existe; la interfaz lo tiene desactivado | Conectar instantánea, juego y restauración | ED-01 |
| Generación de mapas reproducible | Terreno, dispersión y pisos hondos usan semilla (`src/world/{noise,scatter,terrain}.ts`, `data/dungeon.json`). `npm run audit:density` reproduce la medición, pero solo de la parcela antigua | Extender la auditoría a las zonas de la rebanada | D-30 |
| Pipeline de Blender | Generador `scripts/blender/<modelo>.py` + `validar_<modelo>.py` + GLB en `assets/`; contrato en [GUIA_BLENDER_MCP](GUIA_BLENDER_MCP.md). Un modelo entregado no es un asset aprobado: entra en `data/` solo tras revisión del creador | Revisar las entregas pendientes de OMP antes de pedir más | D-17, P05 |
| Métricas de render y streaming | FPS medidos por escenario en `scripts/qaElectron.mjs`; `src/world/stream.ts` calcula sectores y páginas, pero no se mide carga ni liberación de regiones | Medir llamadas de dibujo y memoria por página cuando se construya la rebanada | M01 |
| Simulación de balance | `scripts/balance/`: la medición fiel es `fiel.ts` (`npm run balance:fiel`, World real a igualdad de nivel, varias semillas). `balM3.ts`, `auditBuilds.ts` y `auditCombat.ts` son exploratorios, no fieles | Informar bruto y efecto por separado; varias semillas | BAL-01, T01 |
| Servidor autoritativo futuro | `server/` corre el `World` real con varios jugadores, en loopback; el juego no tiene red | Nada hasta que el creador decida el online. La simulación determinista a paso fijo es la base para que un servidor la ejecute | T10 |

## Audio (2026-11-20)

Motor Web Audio puro; sin dependencias externas. Los assets y sus límites de distribución están en [PROCEDENCIA](../PROCEDENCIA.md).

| Archivo | Responsabilidad |
|---|---|
| `src/audio/engine.ts` | `AudioEngine`: buses (master, música, efectos, ambiente, interfaz) con limitador; voces sintetizadas a partir de recetas de `data/audio/sfx.json` (osciladores, ruido, filtro, envolvente, paneo); ruido blanco reutilizado (7 s) |
| `src/audio/contextMusic.ts` | `ContextMusicPlayer`: 5 contextos (`title`, `town`, `town_fight`, `crypt`, `guardian`) con pista WAV/OGG por contexto; crossfade exponencial de 2 s (`CROSSFADE_TC = 0.4`) entre contextos (AUD-J2); `DungeonPlaylist` rota pistas sin repetir consecutivas; música generativa (`overridden`) se atenúa cuando entra una pista empaquetada |
| `src/audio/director.ts` | Orquesta los cambios de contexto: lee pantalla, piso, guardián y combate, y llama a `ContextMusicPlayer.update()` |
| `src/audio/localMusic.ts` | Partitura generativa regional (sin pistas empaquetadas); se atenúa cuando entra un contexto empaquetado |
| `src/audio/data.ts` | `MixDef`, `Bus`, `SoundDef`: definición de buses, volúmenes y recetas de SFX |
| `src/audio/score.ts` | `variation()`: variación aleatoria de pitch y tempo para evitar la monotonía en SFX repetidos |
| `src/audio/cues.ts` | Cues de interfaz y eventos del juego |
| `src/audio/samples.ts` | Muestras WAV generadas por código (`playBuffer`); la receta queda de respaldo si el WAV no carga |
| `src/audio/analysis/` | VIBRIX-VFX-01, **solo visual y experimental**: `signals.ts` (bandas, RMS, golpes de graves y envolvente adaptativa, sin asignar memoria) y `reactiveAudio.ts` (`ReactiveAudio`: una FFT por fuente, `ambiente` = música + ambiente y `efectos` = SFX, a 30 Hz; apagado desconecta los analizadores y devuelve ceros). `src/sim/` y `src/rpg/` no pueden importarlo (`tests/sim/audioReactiveIsolation.test.ts`). Los efectos están en `src/render/fx/reactive/` y solo los monta el laboratorio `vibrixlab.html` |
| `src/audio/players.ts` | Reproductores auxiliares |
| `src/audio/musicCheck.ts` | Verificación de que los archivos de música existen y son válidos |

Los OGG de `assets/dev_dungeon/` son de otro juego (no aptos para publicación). Desde 2026-12-13 ningún código los pide: la mazmorra sortea por piso sus seis canciones propias (`DUNGEON_TRACKS`, `DungeonPlaylist`). Nunca entran en `dist/` (lo vigila `scripts/checkPublishable.mjs`).

## Pruebas (2026-11-20)

Vitest como motor. La suite no sustituye a `npm run typecheck`, `npm run build` ni a la prueba visual en Electron.

| Archivo | Responsabilidad |
|---|---|
| `tests/fixtures/overworld.ts` | Fixture compartido (QA-03): cachea `overworld`, `worldData` y `gameData` en `globalThis` para evitar reconstruir el mundo en cada archivo de prueba. `buildOverworld()` tarda ~680 ms; con ~27 llamadas dispersas, los tests ahorraban ~18 s |
| `tests/fixtures/save_v*.json` | Guardados de versiones antiguas para pruebas de migración |
| `scripts/balance/` | Balance: `fiel.ts` (fiel, BAL-P0-FIEL), V3 y bots; `balM3.ts`, `auditBuilds.ts`, `auditCombat.ts` exploratorios (no fieles) |
