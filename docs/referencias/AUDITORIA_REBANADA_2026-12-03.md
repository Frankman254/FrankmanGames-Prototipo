# FrankmanGames — Auditoría de dirección y plan de rescate de la rebanada 1–10

**Fecha:** 2026-12-03  
**Repositorio:** https://github.com/Frankman254/FrankmanGames-Prototipo  
**HEAD examinado:** `b081c6c2b162b6aa302e65fb40dae29a41f75bc2` (`master`)  
**Estado:** revisión de código y documentación; no se ejecutó Electron ni Blender desde esta auditoría. Los resultados de Electron citados pertenecen a los agentes y deben volver a comprobarse antes de cerrar tareas.

## 1. Cambio de dirección — decisión del creador

El objetivo operativo es una **aventura cerrada, atractiva, comprensible y con profundidad de los niveles 1–10**: crear y personalizar un personaje; despertar en Iguanera (1–3); aprender movimiento, combate y exploración; interactuar con PNJ; encontrar pistas; completar misiones; ganarse el pasaje en lancha a Pedasol (3–6); descubrir duendes y su dinámica; ir a las Sabanas (5–10), pelear contra familias con mecánicas propias y cerrar un conflicto local con recompensa y expectativa por el Acto I.

El hito mayor (Los Santicos 1–40) sigue vigente **después** de esta rebanada. Contenido de nivel alto, nuevas provincias, eventos y otros desarrollos no urgentes quedan pausados, no eliminados. No confundir número de commits, cantidad de modelos o pruebas verdes con calidad de juego.

**Regla de propósito:** todo elemento visible o interactivo debe aportar al menos uno de estos valores: orientar, contar una historia, crear una decisión jugable, premiar curiosidad, mejorar legibilidad o dar identidad atmosférica; no es necesario asignar una misión a cada planta.

## 2. Hallazgos contrastados

### P0-A: La primera misión todavía no pasa el recorrido de una partida nueva

- El commit `f8e621e0c52d` documenta `J-R4`: la prueba `rebanadaRecorrido` avanzó por Iguanera sin presets ni teletransporte, pero murió a nivel 1 antes de lograr los dos enemigos de `a1_despertar` (0/2). Por eso no llegó a Pedasol ni Sabanas. Es **un bloqueo de validación del recorrido**, no una prueba concluyente de que un humano no puede ganar.
- Reproducir manualmente y con bot de nivel 1; inspeccionar distancia de aparición, agro simultáneo, recuperación y telegráficos, pociones iniciales y aprendizaje de ataque. No bajar vida ni cambiar DPS antes de aislar la causa.
- Archivo base: `data/rpg/quests.json`; pruebas actuales `scripts/qaElectron.mjs`, `tests/rpg/reb04_misiones.test.ts`.

### P0-B: Clic derecho sostenido, configuración y cámara

- `src/ui/input.ts` **ya cancela el `contextmenu` sobre el canvas**; por tanto la hipótesis de que solo falta `preventDefault()` es insuficiente.
- `src/main.ts` selecciona `moveClick` y `cameraDrag` mediante funciones diferentes; `Input` acumula órbita si el botón `orbitButton` está presionado. Al reasignar movimiento a `MouseRight`, revisar conflicto con `cameraDrag` también en `MouseRight` y prioridad de gestos, pérdida de `e.buttons`, captura de puntero, `pointercancel`, `blur`, menús, apuntado y restauración tras pausa. El clic derecho cancela apuntado por diseño; documentar excepción cuando está configurado como acción principal.
- Reproducir en Electron real; pruebas automáticas: mantener durante 3–5 s mientras el cursor recorre el canvas; soltar dentro y fuera; menús; cambio de botones y vuelo; ningún menú del navegador, ningún giro involuntario y sin órdenes bloqueadas.
- Mínimo cambio, sin rehacer `Input` ni `World`.

### P0-C: Creación de personaje y modelos masculino/femenino

- `src/ui/menus/screens/creation.ts`: selector por muestras de color, sin entrada HEX/color libre. `src/rpg/appearance.ts` **ya admite colores HEX de seis dígitos**, y `src/render/characters/playerLook.ts` los convierte en paletas. Reutilizarlo.
- `data/appearance.json`: `modelSupport.brows=false`, `modelSupport.eyes=false`. Mostrar correctamente en la vista 3D implica resolver malla/material y sus variantes, no simular que el usuario vio un cambio inexistente.
- `src/render/characterPreview.ts` ya llama a `refresh()`, pero elimina y recrea el modelo completo por cambio de clave. Medir latencia, evitar destellos y cargas repetidas, compartir textura/material solo si no contamina otros personajes.
- `data/assets.json` contiene seis entradas de modelo por clase y sexo. **El hecho de que tengan archivos diferentes no demuestra rostros visualmente diferentes.** El creador reporta que los masculinos se ven femeninos y los peinados tienen huecos; reproducir frontal, 3/4, perfil, espalda y durante animaciones. Corregir en Blender con rig y topología consistentes, malla de cuero cabelludo que no asome indebidamente, límites del peinado y cejas/ojos sobre las superficies correctas.
- No sustituir por muñecos de cubos/low-poly sin acabado; mantener una dirección estilizada original coherente, de alta legibilidad, texturas/materiales cuidados y animación expresiva.
- QA: crear todas las clases y ambos sexos, probar cada peinado, todos los tonos y color libre, guardar/cargar, equipar tocado, montar, correr; el aspecto debe coincidir en creación y en juego. Evidencia mediante capturas/video real, no solo tests de presencia de archivo.

### P1-D: Viaje en lancha

- `data/stones.json` contiene `iguanera_pedasol` y regreso, con bloqueo por misión `a1_cruce`.
- En `src/main.ts` se camina hasta el muelle y, al entrar en radio, se ejecuta `teleport(boatTarget.to)`; `src/world/boats.ts` contiene lógica de proximidad, no animación del trayecto.
- Proponer transición **corta, legible, opcionalmente saltable**: subir a la lancha, cámara que presenta la costa, avance aparente sobre el agua, espuma/sonido ambiental y llegada a otro muelle. Sin reconstruir el streaming del mundo ni hacer una cinemática larga; conservar quest gate, retorno, persistencia, control y guardado. Medir que no se atraviese agua nadando ni se duplique la lancha.

### P1-E: Geografía, senderos y legibilidad de la isla

- `docs/diseno/05_VERSION_ESTABLE.md` define fichas de zona y nuevos hitos y senderos de REB-03; los puntos de combate y las familias todavía están propuestos/inactivos. También documenta una zanja por aplanado de camino en la loma de Pedasol.
- Ordenar Iguanera como una ruta con elecciones: llegada y caseta/PNJ → poza y pesca → playa de encuentro → faro y pista → roca/cueva secreta → muelle, con pequeños atajos y retorno legible. No asfaltarla ni llenarla de edificios artificiales: **senderos costeros y forestales, no planificación urbana de ciudad**.
- Construir primero **grafo de navegación** y puntos de decisión, luego terreno, claros jugables, vegetación y detalles. Debe existir al menos una conexión visual entre cada bifurcación y un hito, rutas alternativas cortas, y áreas de combate sin árboles ni vegetación que tapen personajes.
- Isla Iguana real es un refugio de bosque tropical seco, playas coralinas y arrecifes: usarlo como referencia de ambientes e identidad; **Iguanera es ficción, no copia literal ni simulación de turismo**. Referencias: https://miambiente.gob.pa/isla-iguana-paraiso-natural-en-azuero/ y https://miambiente.gob.pa/realizan-mejoras-y-establecen-plan-de-accion-inmediato-para-impulsar-el-turismo-sostenible-en-isla-iguana-pedasi/ . No copiar mapas ni assets licenciados sin revisar condiciones.
- Cada bifurcación debe conducir a misión, recurso, vista, secreto o regreso más corto. Guardar coordenadas y persistencia de misiones/partidas.

### P1-F: Monstruos y sentido del hábitat

- En `data/assets.json` los comejenes `comejen_raso/soldado/nido/comejenal_mayor` utilizan actualmente la plantilla `cangrejo`. Ese placeholder sirve para mecánica, **no para aprobar arte** de la primera rebanada.
- Gallotes y tijeretas tienen plantillas aviares; los duendes siguen usando arquero/personaje genérico a menor escala. El código ya posee sus mecánicas REB-02b/c/d, pero faltan varias activaciones de población y aprobación estética.
- `data/rpg/quests.json` conserva referencias de arquetipos antiguos en la ruta principal: `a1_piedra` manda combatir satos en la playa denominada de los cangrejos; `a1_duendes` usa `ranged/goblin_veteran` en lugar de los nuevos IDs de duendes; `a1_estacas` usa `alpha_wolf/melee`. Alinear objetivos con los enemigos y hábitats **sin reemplazar IDs sin verificar recompensas, guardados, spawns y pruebas**.
- Roles propuestos para la primera rebanada: Iguanera = criatura costera de introducción + ave ladrona; Pedasol = duendes que esconden y negocian; Sabanas = gallotes que priorizan al herido + comejenes de nido y jefe telegráfico. Mantener animales reales como inspiración, no clones exactos.
- Modelos candidatos deben aprobar silueta, proporción, identidad y animaciones (idle, locomoción, ataque, golpeado, muerte); texturas, anclaje al suelo, sombras y contraste visual en combate a cámara normal.

### P1-G: Lore, conversaciones, recompensas y final de la rebanada

- `data/rpg/quests.json` ya incluye **cinco principales** (`a1_despertar`, `a1_piedra`, `a1_cruce`, `a1_duendes`, `a1_estacas`), **tres encargos de clase** y varias secundarias; `data/rpg/npcs.json` presenta Don Eligio, Nena, Chabela, Tito, Cuca y Aurelio con voces propias. No volver a escribir todo desde cero.
- Unir causalmente lo ya escrito: el mar devuelve al protagonista → las marcas se repiten en la Piedra → la lanchera tiene motivos para exigir un favor → el pueblo pierde algo por culpa de los duendes → topógrafos miden tierras y Piedras → cierre de Sabanas y promesa del siguiente arco.
- La última principal actualmente llega a las estacas, pero no exige resolver el conflicto del `comejenal_mayor`. Proponer **un cierre jugable** con él solo si se justifica narrativamente y tras validar su dificultad. No convertir el final en simple saco de HP.
- Cada PNJ debe tener voz, función, un conocimiento exclusivo y diálogo que cambie con hitos de misión; humor natural, no frases genéricas ni exposición infinita.
- Recompensas: dar un uso inmediato a cada objeto; que la primera arma, compra, pieza de equipo y mejora de hechizo se aprendan mientras se juegan. Medir XP real a nivel 10, evitar grinding obligatorio, penalizaciones inútiles y misiones repetitivas. El informe REB-02e documentó derrotas severas ante grupos con Nido y exige nueva medición antes de activar el jefe.

### P2-H: Audio e ideas Vibrix

- Concentrar pulido auditivo en 1–10: respiración del mar, aves y viento en Iguanera, roce de vegetación, pasos según superficie, motor/agua de lancha, ambiente de Pedasol y Sabanas, voces gestuales cortas y señales claras de ataques.
- Reutilizar la música original del repo: `assets/audio/music/iguanera/`, `assets/audio/music/pueblo/pedasol.ogg`, `assets/audio/music/pueblo/fonda_sabanas.ogg`, y el sistema de música por contexto.
- **Vibrix se mantiene como experimento aislado:** localizar presets/slots y parámetros reales que determinan espectros reactivos; hacer un prototipo con un solo hechizo en escena de laboratorio. No enganchar reproducción, audio-reactividad, VFX de todos los hechizos ni rehacer la pila gráfica antes de aprobar la rebanada.

## 3. Orden de implementación y entrega de los agentes

1. **Bloque cero — recorrido desbloqueado:** reproducir `J-R4`, fijar por qué falló el primer encuentro y hacer que las primeras cinco misiones puedan completarse en una partida nueva sin herramientas de desarrollo.
2. **Controles sólidos:** clic derecho/izquierdo mantenidos, prioridad de cámara, apuntado y menús; regresión en Electron y atajos persistentes.
3. **Identidad del personaje:** rostro masculino/femenino, cabello ajustado, colores libres y vista en vivo; prueba visual de 6 combinaciones base con variantes.
4. **Isla navegable:** validar grafo de senderos, hitos, escondites, claridad del combate y rutas sin callejones vacíos.
5. **Fauna y encuentros:** modelos correctos y enemigos activados; pruebas 1–10 por clase/seed; arreglar encuentros imposibles pero no retocar balance de niveles 50–200.
6. **Viaje en lancha y misiones:** conservar quest gate; transición navegable y recompensas; diálogos ramificados con consecuencia pequeña.
7. **Pulido integrado:** audio, VFX y test humano de comienzo a fin; ciclo de observaciones que conduce a cambios pequeños verificables.

**Regla de propiedad para no pisarse:** Junie = lógica input, QA, integración; agente de arte/OMP = Blender y exportación de modelos; agente narrativo = guiones/diálogos/recompensas con aprobación antes de modificar JSON; agente de mundo = grafos y geometría/escenografía; coordinador = validar merges, aceptar o rechazar cambios visuales. Si dos tareas requieren `src/main.ts` o un JSON común, secuenciarlas, nunca editarlas simultáneamente sin coordinación.

## 4. Definición de terminada

- Una partida nueva de cada una de las **tres clases** termina el arco 1–10 sin teletransportes de desarrollo, softlocks ni quests que pidan enemigos inexistentes.
- Clic de movimiento configurable funciona **mantenido** con ambos botones en Electron; nunca abre menú contextual ni mueve la cámara accidentalmente.
- Personalización: color HEX libre y vista en vivo, peinados sin huecos ni penetraciones evidentes, género facial diferenciable y apariencia idéntica tras guardar/cargar.
- Todos los enemigos del recorrido tienen modelo aprobado, se ven correctamente y sus ataques se entienden sin depender de depuración.
- Recorrido lógico en Iguanera → Pedasol → Sabanas; sendas conducen a objetivos y el viaje por lancha se siente como transporte, no teletransporte inexplicado.
- Misiones, pistas y recompensas forman un arco: cada objetivo tiene motivación, instrucción visible y resultado en el mundo.
- Tres pruebas manuales completas (una por clase), con tiempos, frustraciones, diversión, FPS y bugs registrados. Se considera aprobada solo tras veredicto del creador.

## 5. Restricciones quirúrgicas para agentes

- No producir nuevas regiones, sistema de grupos en red, expansiones a nivel 200/400, mounts nuevos o cientos de objetos como trabajo prioritario.
- No modificar fórmulas de daño, XP o economía a gran escala por intuición. Usar `npm run balance:fiel` configurado para 1–10, pruebas humanas y varias semillas; diferenciar bots perfectos, jugadores novatos y equipo obtenible.
- No suprimir el bloqueo de la lancha: resolver la misión de forma jugable y conservar posibilidad de retorno.
- No sustituir modelos buenos por cubos o genéricos para marcar casillas como hechas; documentar explícitamente `provisional` hasta aprobar arte.
- No reescribir documentos enteros ni crear una segunda fuente de verdad; actualizar las tareas `REB-*` existentes y añadir nuevos tickets pequeños con pruebas y rutas de código.
- No merges masivos sin informe de antes/después, evidencia visual, pruebas `npm test`, `npm run typecheck`, `npm run build` y QA de Electron relevantes.

## 6. Fuentes del repositorio

- `docs/diseno/05_VERSION_ESTABLE.md`, `docs/diseno/06_PLAN_IMPLEMENTACION.md`, `docs/historico/RESPONDER_AHORA_2026-12-01.md`, `docs/TAREAS.md`.
- `src/ui/input.ts`, `src/main.ts`, `src/ui/menus/screens/creation.ts`, `src/rpg/appearance.ts`, `src/render/characterPreview.ts`, `src/render/characters/playerLook.ts`, `src/render/characters/gltfCharacter.ts`.
- `data/appearance.json`, `data/assets.json`, `data/stones.json`, `data/rpg/quests.json`, `data/rpg/npcs.json`, `data/zones.json`.
- Commits de referencia: `f8e621e0c52d` (J-R4 bloqueada), `1ee7d6bd457a` (diálogos), `3b8824fd16a3` (misiones REB-04), `58dea91bbdda` (zonas), `b081c6c2b162` (HEAD).
