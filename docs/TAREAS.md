# Tareas de desarrollo

Tablero único, rehecho el 2026-12-20 con el [rumbo del creador](diseno/00_DECISIONES.md#actualización-del-creador-2026-12-20-rumbo-de-la-rebanada-1-10). Aquí **solo hay una meta**: que una persona nueva juegue del nivel 1 al 10, entienda el mundo, disfrute del combate, recuerde a sus personajes y quiera seguir.

Lo anterior, con su texto y su evidencia, sigue íntegro en [historico/TAREAS_HASTA_2026-12-20](historico/TAREAS_HASTA_2026-12-20.md). Ninguna tarea se borró: las que no sirven a la meta están en pausa al final.

**Para dar algo por hecho**:
- Compilar o pasar pruebas no basta. Lo visual o jugable lleva evidencia en Electron.
- Al cerrar cada bloque se informa:
  - qué cambió;
  - qué experimenta ahora el jugador;
  - qué pruebas pasaron;
  - qué se vio en Electron;
  - qué falta y qué necesita al creador.
- No se duplica trabajo de Junie ni de Codex.
- Un escritor por archivo.
- No se tocan sistemas grandes por aprovechar inferencia.

Escritores por archivo (desde el 2026-12-16):

| Sesión | Archivos |
|---|---|
| «Misiones» | `quests.json`, `npcs.json`, `i18n/**`, `src/rpg/quests*`, diálogo, chat, iconos de PNJ |
| «Inicio y hada» | Partida nueva, amuleto, mascota, hada |
| «REB-14» | `terrain.json`, `zones.json`, `navpaint.json`, `src/world/**`, lancha, mazmorras |
| «Mapa e interfaz» | `src/ui/map/**`, editor de interfaz, seguimiento |
| «Oficios» | `professions.json`, `fishing.json`, oficios, medidor de la rebanada (`rebanada:medir`) |
| Codex | Solo Blender, entrega en `work/` |

# P0 · Experiencia inicial

| ID | Quién | Estado | Qué hay que hacer | Aceptación |
|---|---|---|---|---|
| RUMBO-01 | «Inicio y hada» | Autorizada (creador, 2026-12-20, preguntas 1–3). **Rumbo cambiado (creador, 2026-12-21):** se descarta el compañero de travesía, por parecido a Genshin; ahora toca proponer alternativas de historia de Panamá con fantasía, pensadas para un MMORPG (ver `00_DECISIONES.md`). Paso 1 entregado (2026-12-21): propuesta en `work/claude-pn1-inicio/rumbo01/COMPANERO.md`, espera revisión del creador. Paso 2 entregado (2026-12-21): naufragio de cinco tarjetas al empezar partida nueva, marca de la orilla con la firma «su socio», pregunta a Eligio y línea «Rumbo» en el seguimiento; textos de «Misiones» y posición de la marca `PROPUESTA`, a revisión del creador | **Historia desde el nivel 1, dirección A.** Primero una propuesta breve del compañero o compañera de travesía perdido en el naufragio: quién es, su relación con el protagonista y cómo pesa en la historia sin quitar libertad. Sin selector nuevo. Luego: escena breve del naufragio al empezar, primera pista del Socio y una línea de «Rumbo» dentro del seguimiento de objetivos que ya existe. Respeta el Pulso, las Piedras Pintadas, la Compañía del Atajo y las seis regiones | Propuesta en `work/claude-pn1-inicio/rumbo01/COMPANERO.md` revisada por el creador. Partida nueva en Electron: escena, pista y línea de rumbo, sin elementos nuevos en el HUD |
| EQUIPO-AVISO | «Inicio y hada» | Hecha (2026-12-21; código en `45d9d64d`, singular en el commit de cierre; texto de la tarjeta `PROPUESTA`) | **Aviso para equiparse.** Al recibir arma o ropa, indicación muy clara de equiparlas; se va al hacerlo | Prueba de la lógica; Electron: sale al recibir la espada, se va al equiparla |
| CARACTER-01 | «REB-14» | Hecha (2026-12-21); la propuesta para los arquetipos base espera al creador | **Carácter de los monstruos.** Algunos monstruos no atacan a quien los supera en nivel hasta que este les pega, y otros son pacíficos hasta que se entra en combate con ellos, aunque sean de nivel alto. Es un campo nuevo en los datos de enemigos, con su lógica en `src/sim/` y sus pruebas. Cuáles tienen cada carácter y el margen de niveles son `PROPUESTA`. Hecho: `temper` en `data/enemies.json` (`respectful`, `peaceful`; sin él, agresivo), `respectLevelGap` 3 y la mascota sin provocar. Aplicado: respetan al fuerte el Duende Tirapiedras, el Duende Escondedor y el Comején Raso; es pacífico el Talingo Carterista. Propuesto sin aplicar: Sato Cimarrón, tirapiedras de los llanos y Curandero de Huesos (son base de casi todo el juego y 4 pruebas dan por hecho que atacan a un héroe de nivel alto) | Pruebas de los tres caracteres. En Electron: uno de nivel inferior no te ataca hasta que le pegas, uno pacífico de nivel alto tampoco, y uno agresivo sí. Capturas en `work/claude-reb14/caracter/` |
| REB-19 | «Inicio y hada», después de RUMBO-01 | Autorizada (creador, 2026-12-04 y 2026-12-20, pregunta 4) | **Tutorial opcional sin bloqueos.** Saltarlo nunca quita equipo esencial ni bloquea: lo fundamental llega por misión o se recupera. Se aprende a equiparse antes del primer combate peligroso | Electron: partida con tutorial y partida saltándolo; las dos llegan al primer combate equipadas. **Entregado (2026-12-21):** tras el naufragio se pregunta si se hace el tutorial; cinco pasos en orden fijo, guardados como banderas (arma, prenda, encargo de Eligio, primera pelea, oficio). Saltarlo no quita nada y Eligio lo ofrece después. Visto en Electron: las dos partidas llegan equipadas a las tijeretas de `a1_despertar` (`work/claude-reb19/`). Pasos, textos y recompensas `PROPUESTA`; el set de inicio, pendiente del creador |
| HECHIZO-AVISO | «Inicio y hada», después de REB-19 | Hecha (2026-12-21). Autorizada (creador, 2026-12-21: «Sí, enseñarlo») | **Enseñar el primer hechizo antes de la primera pelea.** PELEAS-01 midió que con solo golpes básicos se muere contra las tijeretas de `a1_despertar`. Con tutorial, un paso nuevo, el 4 de 6: «Lanza el primer hechizo de tu barra». Sin tutorial, una tarjeta como la de EQUIPO-AVISO con la tecla y el hechizo de la clase, que sale cuando ya no queda equipo por ponerse y se va al lanzarlo. Textos y recompensa del paso `PROPUESTA`; sin tocar cifras | Electron: partida nueva con tutorial y sin él; las dos lanzan el hechizo con la tecla de la tarjeta y ganan a las tijeretas (`work/claude-hechizo-aviso/`) |
| PRIN-NIVEL | «Misiones», después de PN1-26c | Hecha (2026-12-21; autorizada por el creador, 2026-12-20, preguntas 35 y 36). En el diario, arriba de «En curso», la principal que espera nivel con «La historia sigue con … cuando llegues a nivel N» y tres secundarias abiertas, de la más cercana a su PNJ a la más lejana (`QuestLog.storyGate`). «Medidas ajenas» manda a Aurelio en la fonda. Capturas en `work/claude-pn1-misiones/prin-nivel/` | **Paso entre misiones.** La principal que pide nivel 5 u 8 sigue en el diario con su requisito y señala secundarias cercanas. Aurelio se queda en la Fonda, con diálogos y marcadores corregidos | Electron: personaje de nivel 4 en Pedasol y de nivel 6 al final ven la principal con su requisito |
| XP-TOPE | «Oficios» | **Medido** (2026-12-21); espera que el creador elija. Autorizada para medir (creador, 2026-12-20, pregunta 37). Tres alternativas en `src/rpg/xpCap.ts`, sin conectar al juego: A, techo de un cuarto de nivel por muerte; B, nivel efectivo jugador +3; C, saturación suave hacia medio nivel. Ninguna cambia el ritmo normal (`rebanada:medir`, semillas 1 y 2: 50–58 min, principales 38–39 %). A nivel 9 contra un monstruo de nivel 45 (hoy 237 % de un nivel), A da 25 %, B 10 % y C 50 %. Recomendación: A + B. Tabla en `work/claude-pn1-oficios/xp-tope/TABLA.md` | **Tope de XP por monstruo muy superior.** Dos o tres alternativas con la XP real del jugador y del enemigo, comparadas con el medidor de la rebanada; conservan el incentivo del reto; nadie salta varios niveles en un combate. No se activa sin el creador | Tabla comparada en `work/claude-pn1-oficios/xp-tope/` |

# P1 · Rebanada jugable

Iguanera → lancha → Pedasol → Sabanas → Comejenal Mayor, más las misiones de nivel 8–10.

| ID | Quién | Estado | Qué hay que hacer | Aceptación |
|---|---|---|---|---|
| REB-9A10 | «Misiones», después de PRIN-NIVEL | Autorizada (creador, 2026-12-20, pregunta 10) | **Del 9 al 10.** Dos o tres misiones con contexto, personajes, recompensas y consecuencias. No se sube la XP de los enemigos | `rebanada:medir`: las tres clases llegan a 10 sin cazar de relleno; Electron de cada misión |
| REB-18 | «Oficios» | **Medido** (2026-12-21); espera al creador para la vida y para encender la guarida. Autorizada (creador, 2026-12-04 y 2026-12-20, pregunta 12). Al romperse una boca el nido se cierra: los rasos vuelven, salen 2 y luego 3 comejenes soldado del nivel del jefe, y el jefe no recibe daño hasta que caen (como mucho 20 y 25 s). Vida `PROPUESTA` 630 (antes 420). Bien jugado: Brasa 54–59 s, Tormentas 72–94 s, Manglar 21–35 s, por el daño de su clase. La guarida sigue apagada. Evidencia en `work/claude-reb18/NOTAS.md` (parte 2) y `capturas2/` | **Comejenal Mayor.** 60–90 s de combate bien jugado, por fases, invocaciones, avisos y mecánicas, no solo vida. Medición de las tres clases al creador antes de activarlo en el juego normal | Tabla de duraciones y muertes por clase; vídeo o capturas de cada fase |
| PN1-26 | «REB-14», «Misiones», «Mapa» | En curso | **La Cocuyera y su Cueva.** Hecho: zona, motor de varias mazmorras, cadena de misiones y frasco del hada (detalle en el histórico). Abierto:<br>• PN1-26b (motor), de «REB-14»: **hecha** (2026-12-21). La bajada usa la misma escalera alta que la subida del piso de abajo, y al vencer al guardián aparece un hilo de retorno a su lado que saca a la boca de la cueva. El aviso de WebGL («Program object expected») no viene de 8e9b4a54 ni de una llamada del juego, y no tiene efecto visible: queda anotado, sin arreglo (`work/claude-reb14/cocuyos/`).<br>• PN1-26c, de «Misiones»: **hecha** (2026-12-21). Unos 6 bichos fuera, guardián en la boca, llave que se gasta al entrar, la primera por `q_coc_cerro`, 0,2 por bicho y segura tras 9 sin ella (PROPUESTA; medida en `work/claude-pn1-misiones/pn1-26c/llave-medida.txt`).<br>• MAPA-MAZ-01, de «Mapa»: icono de cada mazmorra en el mapa y el minimapa.<br>• Ficha del guardián original de nivel ~7, para el creador (pregunta 39): **entregada** al coordinador en `work/claude-reb14/cocuyos/GUARDIAN.md`, sin activar. | Recorrido en Electron: bicho de fuera, llave, guardián de la entrada, tres pisos, jefe y salida |
| DUENDES-01 | «REB-14» | Hecha (2026-12-21) | **Duendes en dos grupos de tres**, con distancias de agresión razonables. `q_coc_luces` pone 3 y 3 a 27 m (`spawn.groups`, con tope de nivel 6 que nunca pasa del jugador); los duendes ven a 8 m (tirapiedras a 10) | Medición: un nivel 4–6 de cada clase gana; Electron. Hecho: 0 muertes en 20 semillas por clase y nivel en el peor perfil; Electron, un grupo no despierta al otro (`work/claude-reb14/duendes/`) |
| LOBO-01 | «REB-14» | Hecha (2026-12-21) | **Caminos seguros.** Ningún monstruo de zona nace a menos de 15 m de un camino (`pathClearance`), y el lobo alfa, a menos de 40 m. Recorrido de 66 puntos en Electron sin aggro ni monstruos a menos de 16 m. La señalización extra de peligros opcionales (más allá del color de nivel) queda para el creador | Recorrido por los caminos de la rebanada sin aggro no buscado |
| PN1-17 | «Oficios» | **Comparado** (2026-12-21); espera al creador antes de cambiar `spells.json`. Autorizada para comparar (creador, 2026-12-20, pregunta 5) | **Siete hechizos hasta nivel 10** (desbloqueos en 3, 5, 7, 9 y 10). La subida del 1 al 10 casi no cambia (51–73 min hoy, 53–70 con la propuesta). Entre los niveles 2 y 7 las peleas son algo más lentas, sobre todo para la Vanguardia sin Embestida; al 9–10 las tres clases quedan como hoy. Para conservar los hechizos de las partidas existentes hay que cambiar la carga (`character.ts` descarta los propios de nivel mayor) | `work/claude-pn1-17/NOTAS.md` |
| PESCA-RITMO | «Oficios» | **Hecho** (2026-12-21). Autorizada (creador, 2026-12-20, pregunta 8) | **Pescador al ritmo de los demás oficios, sin cambiar cómo se pesca.** `fishingXp` pasa de 10 a 25 por captura (`PROPUESTA`). Del 1 al 10 ahora tarda 83–85 min, frente a 203–206 min; leñador 76, campesino 85 y minero 89. En Electron, la primera captura sube al Pescador a nivel 2 | `work/claude-pesca-ritmo/NOTAS.md` |
| PN1-06 (piezas) | «REB-14» | Hecha con sustitutas (2026-12-20) | Piedra de los cangrejos, piedra plana y estacas; se cambian cuando llegue CDX-PN1-01 | — |
| MAPA-MAZ-01 | «Mapa e interfaz» | Hecha (2026-12-20, `3d2c26b2`; fallo de la rebanada, coordinador) | **Bocas de mazmorra en el mapa.** El creador no encontraba la Cueva de los Cocuyos: un icono en la entrada de cada mazmorra del registro (`loadDungeons`), en el mapa grande y el minimapa, visible sin explorar, con su nombre en español o inglés al pasar el ratón | Hecho: `tests/ui/mapaMaz01_bocas.test.ts`; Electron en `work/claude-mapa-principales/mazmorras-*.jpg` |
| PN1-20 | «Oficios» | Hecha (2026-12-22, con CDX-PN1-02) | Estanque con su kit | Ver la fila de CDX-PN1-02 (integración) |
| CDX-PN1-01…04 | Codex | Autorizada (creador, 2026-12-15 y 2026-12-16) | Marcadores de misión, kit del estanque y piezas de la isla; detalle en el histórico | Integra la sesión de la fila |
| CDX-PN1-01 (integración) | Claude «PN1 · Misiones» | Hecha (2026-12-22) | Los signos «!», «?» dorado y «?» apagado de Codex flotan sobre los PNJ como mallas 3D de cara a la cámara, con el vaivén de sus clips. Mapa y minimapa siguen con el dibujo de `questMarkerArt` (no usan los PNG de Codex) | Revisión visual del creador |
| CDX-PN1-01 (integración) | Claude «PN1 · Misiones» | Hecha (2026-12-22) | Los signos «!», «?» dorado y «?» apagado de Codex flotan sobre los PNJ como mallas 3D de cara a la cámara, con el vaivén de sus clips. Mapa y minimapa siguen con el dibujo de `questMarkerArt` (no usan los PNG de Codex) | Revisión visual del creador |
| CDX-PN1-02 (integración) | Claude «PN1 · Oficios y pesca» | Hecha (2026-12-22) | El kit de Codex (`work/codex-cdxpn1-02/`) viste el estanque irregular de Iguanera: orillas de barro, piedras, juncos, flores y nenúfares colocados por reglas en `data/art/estanque_kit.json` (`src/render/pondKit.ts`, una malla con copias por pieza; las orillas se saltan donde dos lóbulos se juntan) y los seis peces de Codex nadan, pican y huyen con la IA de PN1-20 (`src/render/pondFish.ts`; especie por peso y por nivel). `estanque.glb` se arma con `scripts/integrar_estanque.py`. Coste: 14 piezas, 99 copias, unos 251 000 triángulos y 74–100 FPS en el Mac | `tests/render/cdx_pn1_02_estanque.test.ts`; Electron de día, de noche y una captura de perca en `work/claude-cdx-pn1-02/` |
| CDX-PN1-03 (integración, = PN1-23) | Claude «PN1 · Oficios y pesca» | Hecha (2026-12-22) | El taller de pescadores de Codex (`work/codex-cdxpn1-03/`) está al norte del estanque de Iguanera con la puerta al agua (hito en `data/vegetation.json`), tiene icono propio en el mapa (`fishery`) y un interior como los demás (sala `pescadores` en `houseScene.ts`). Sus tres mesas se resaltan y abren el oficio de Pescador: aún no hay recetas de pesca (ACCIONES). Coste: Codex entregó 67 000 y 57 000 triángulos, por encima del tope de estructuras (50 000); `scripts/blender/aligerar_taller_pescadores.py` los deja en 46 800 (exterior, una sola copia) y 43 900 (interior) sin cambio visible a cámara de juego | `tests/render/cdx_pn1_03_taller.test.ts`; Electron: exterior, entrada, interior, mesa, salida y mapa en `work/claude-cdx-pn1-03/` |
| CDX-PN1-04 | Codex | Integrada para revisión visual (2026-12-20) | Set Iguanera: seis piezas ajustadas a los seis héroes VRoid, iconos propios y seis partidas de desarrollo. Balance y adquisición normales pendientes de aprobación | `work/codex-cdxpn1-04/`: láminas 4K, validación de rig y capturas en Electron |

# P2 · Calidad visual y jugabilidad

| ID | Quién | Estado | Qué hay que hacer | Aceptación |
|---|---|---|---|---|
| PERS-PUL-01 | Sesión «Héroes: pelo, ojos y agarre» | Hecha, provisional (2026-12-22; autorizada por el creador ese día: «esas deberian ser las prioridades principales»). Falta que Codex modele el pelo aplastado bajo capucha y que el creador decida sobre el yelmo | **Prioridad principal.** (a) Con el sombrero del set Iguanera, u otro sombrero, el héroe queda calvo: el pelo tiene que asomar bajo el sombrero, y solo capucha y yelmo lo tapan (`coversHair`). (b) Los ojos siguen viéndose todos negros en el juego: iris y pupila visibles con su color HEX, de día y de noche. (c) Agarre de mano por tipo de arma (creador: «deberian tener posicones predeterminadas para cada tipo de arma»): una pose de dedos y muñeca predeterminada por tipo (espada, escudo, arco, bastón, etc.) para los seis héroes, sin cambiar las animaciones de cuerpo. **Hecho:** (a) los sombreros ya no quitaban el pelo; los seis héroes lo conservan con `palm_cap` e `iguanera_head`. La calvicie salía con las capuchas (`explorer_hood`, `apprentice_cowl`). El creador la llama sombrero y no quiere ninguna pieza que deje calvo al héroe. Ahora la capucha deja el pelo en los seis héroes VRoid (`headHair.ts`), sin tocar el tipo `hood` del objeto. De frente se ven flequillo y lados. Por detrás, por los lados y en el pico del Centinela, el pelo atraviesa la tela. El código ya usa `Pelo_<corte>_capucha` (pelo aplastado) si el GLB lo trae: **falta que Codex lo modele** en los seis héroes. El yelmo sigue tapando el pelo. (b) La textura del iris VRoid es casi negra (mediana 91/98 sRGB): ganancia ×8,86 sobre el color HEX, iris con luz y metálico 0, y luz propia de 0,35 que el destello de golpe ya no borra (`src/render/characters/eyeTint.ts`). (c) Tabla pura `src/render/characters/gripPose.ts` con 11 poses para 14 tipos de arma y mano secundaria. `handGrip.ts` la aplica sobre la animación, en los dedos del rig de 68 huesos, sin tocar los clips del cuerpo | En Electron: los seis héroes con sombrero sin quedar calvos, ojos de cerca de día y de noche, y cada tipo de arma con su agarre, de cerca. Capturas en `work/claude-pers-pul-01/` |
| CDX-PUL-01 | Codex (Blender) + integra «Inicio y hada» | Autorizada (creador, 2026-12-22: «esas deberian ser las prioridades principales»); (a) integrada en MASC-SKINS (2026-12-22), (b) pendiente | **Prioridad principal.** (a) Búho de skins (`buho_skins.glb`): al aletear se mueve también la cabeza; solo deben moverse las alas, con pesos de cabeza y cuerpo separados de los huesos del ala. Revisar igual la tortuga. (b) Detalles de la ropa de los seis héroes VRoid por pulir: costuras, bordes, ajuste y holgura en movimiento | Antes y después del aleteo, de frente y de perfil; hoja de la ropa de los seis héroes a cámara de juego y de cerca |
| MASC-SKINS | Claude «Inicio y hada» | Hecha (2026-12-22; creador: «Sí, intégralas») | Búho y tortuga de Codex con seis aspectos cada uno (`KHR_materials_variants`) para `pet.archivist_owl` y `pet.moss_turtle`, con los pesos de CDX-PUL-01a. El aspecto se guarda en el `look` del amuleto, se elige en el menú del amuleto («Cambiar apariencia») y es solo estético. Lógica en `src/rpg/petSkins.ts`; variante por instancia en `gltfCharacter.ts`. Nombres y aspecto por defecto PROPUESTA (ACCIONES). Pendiente: versión ligera de Codex (unos 84 MB de texturas de vídeo por modelo) | `tests/rpg/masc_skins.test.ts`; Electron: los doce aspectos junto al jugador, cambio desde el menú, persistencia tras recargar, pelea y medida en `work/claude-pn1-inicio/masc-skins/` |
| CDX-PJ-V2 | Coord (revisión) + Codex (modelo) | En prueba (creador, 2026-12-18 y 2026-12-20, pregunta 18) | **Los seis VRoid son base de prueba, no aprobación.** Revisión en Electron de hombre y mujer de cada clase: ropa básica, colores, cuatro caras, cuatro peinados, ojos, cejas, complexión, movimiento y equipo. La clase se reconoce sin arma. Ningún color fijo en los materiales. No se generan personajes nuevos sin una mejora clara demostrada | Lámina de capturas en Electron para el creador |
| FALCOPAMA-CMP | Coord | Autorizada (creador, 2026-12-20, pregunta 19) | Comparar Falcopama con la actual dentro del juego, sin sustituir | Capturas lado a lado |
| AUD-COCUYERA | Coord | Autorizada (creador, 2026-12-20, pregunta 14) | Ambiente de la Cocuyera con lo que ya existe; si no encaja, muestra original de 30 s | Muestra para escuchar |
| AUD-PUL-01 | — | Autorizada (creador, 2026-12-03) | Pulir el sonido del personaje | — |
| SAL-DESPEJE-01 | Coord | Hecha (2026-12-21; creador, 2026-12-21, «Despejar la salida») | **Salida de interiores despejada.** Desde MUN-PERSIST-01, al salir de la Cripta se reanudaba el mundo con un grupo de Azuero a 10 m de la boca, que atacaba al instante (por eso fallaba `audioMazmorra` con `field_fight`). Ahora los grupos quietos a menos de 24 m de la salida se retiran y renacen lejos (`ZonePopulation.clearAround`) | `tests/sim/salDespeje01.test.ts`; Electron `audioMazmorra` 15/15 sin tocar la prueba (`work/claude-audpul01/salida/`) |
| UI-PUL-01 (2.ª vuelta) | «Mapa e interfaz» | Hecha (2026-12-21; creador, 2026-12-20; el código entró en `45d9d64d` con archivos de otras sesiones) | **Pulido del menú y la barra.** «Más» se despliega a la izquierda, en fila con Opciones y Menú. En el mapa grande (y cualquier ventana a pantalla completa) la X se aparta del hueco del menú del sistema (`--sys-corner-w` desde `setReservedCorner`). El icono de Oficios ya no se amplía ×1,45. Los botones de menú no pintan su tecla (queda en la ayuda) y el teclado numérico se lee «Num 3», no «N3». Además, las Piedras Pintadas salen traducidas en el mapa (`mapStones`) | `tests/ui/uiPul01_menuYBotones.test.ts`, `tests/ui/uiPul01_piedrasIngles.test.ts`; Electron a 1920×1080 y 1100×650 en `work/claude-mapa-principales/ui-pul01-*.jpg` |
| CDX-VIEJO-07…12 | Codex (lámina y modelo) + sesión PN1 dueña de la zona (integración) | Autorizada (creador, 2026-12-22: «revisa los modelos viejos dle juego para que el codex los rehaga ya que esta haciendo buen trabajo») | **Modelos viejos que el jugador ve del nivel 1 al 10.** Hoy los monstruos de Iguanera y Sabanas usan cuerpos genéricos teñidos (`bestia`, `arquero`, `chaman`, `diablillo`, `personaje`) o modelos de noviembre. En orden: **07** satos (Sato Cimarrón, Aullador de Medianoche y Jefe de la Jauría) con un rig y tres variantes, en lugar de `bestia`; **08** gente del monte (Trampero del Matorral y Curandero de Huesos), en lugar de `arquero` y `chaman`; **09** Diablico Sucio (`diablillo.glb`, 2026-11-07); **10** aves de basurero (Gallote Pelón, Talingo Carterista y Gallote Rey), que hoy comparten `ave_gallote.glb`; **11** la Cripta (Matón de la Tulivieja, Sacristán Sin Cabeza, y ratas, guardianes y brutos de 2026-11-13 y 2026-11-20); **12** zorro y lobo espiritual con seis skins cada uno, como el búho y la tortuga. Lámina primero y modelo después; nombres, jerarquía y clips de combate que ya usa el juego. Presupuesto por monstruo pensado para Windows: menos de 10 000 triángulos y texturas de 1024 px (`PROPUESTA` de arte, no de balance) | Lámina, GLB, editable y validador en `work/codex-cdxviejo<NN>/`; antes y después a cámara de juego junto a un héroe |
| REB-06 | Coord | En curso | Fallos que salgan al jugar la rebanada | — |

# P3 · Balance y pruebas

| ID | Quién | Estado | Qué hay que hacer | Aceptación |
|---|---|---|---|---|
| REB-05 | «Oficios» | Hecho el medidor (2026-12-20) | Base de todo P3: `npm run rebanada:medir` | — |
| PELEAS-01 | «Oficios», después de REB-18 | **Medido** (2026-12-21); espera al creador. Autorizada (creador, 2026-12-20, pregunta 26) | **Medir peleas** contra normales, élites y jefes de la rebanada: ni comunes que mueren sin hacer nada ni esponjas de vida. Con hechizos, los normales caen en 1–3 s sin llegar a golpear y las élites en 2–6 s, como un normal (tienen el doble de vida). No hay esponjas. Con solo golpes básicos, la Tejedora es la más floja. En `a1_despertar`, con el kit puesto, solo básicos y sin esquivar, se muere a los 10–15 s; con hechizos se gana siempre en 4–12 s | `work/claude-peleas-01/NOTAS.md` |
| FLECHA-MED | «Oficios», con PELEAS-01 | **Medido** (2026-12-21); espera al creador. Autorizada para medir (creador, 2026-12-20, pregunta 38) | **Flecha de caza**: medir rotaciones, recuperación de Puntería, ataques básicos y XP entre los niveles 1–10 antes de proponer coste. No se sube a 14. Propuesta: mantener 8. En una pelea normal la Puntería no se acaba con ningún coste, y desde el nivel 5 la Flecha hace solo un cuarto o un tercio del daño. En oleadas seguidas ya se vacía a los 17–27 s. Subir el coste solo limpia menos (−8–17 % con 12) y no cambia la subida del 1 al 10 | `work/claude-flecha-med/NOTAS.md` |
| REB-PARTIDA | Coord, al cerrar P0 y P1 | Autorizada (creador, 2026-12-20) | **Las tres clases desde nivel 1** sin trucos, equipo de desarrollo ni teletransportes: XP, muertes, duración de combate, uso de hechizos y bloqueos | Informe con Electron |

# En pausa

Siguen autorizadas o documentadas en el [histórico](historico/TAREAS_HASTA_2026-12-20.md), pero **no compiten por prioridad** hasta cerrar la rebanada. Se retoma una solo si bloquea algo de P0–P3:
- Arquitectura ARQ-07…14 (pregunta 21).
- Nivel 200, Vida de equipo y Reforja (28–30).
- Clima avanzado (32), y la casa del creador JL-174 (20).
- Recursos nuevos de 3, 7 y 9 (9), y PAL-ATLAS hasta tener una medición verificable (24).
- Bases y herramientas de rigging o IA 3D (22 y 23).
- Pisos temáticos y pulido de la Cripta (DUN-*, CDX-MAZ-*).
- Colas de Codex de personajes, monturas y vegetación. El arte viejo de la franja 1–10 se reactivó como CDX-VIEJO-07…12 (creador, 2026-12-22).
- Vestíbulo (UI-VEST-01, variante de botones 02 «Mola geométrica» elegida por el creador el 2026-12-20; Jugar centrado y Crear personaje sin adornos sobre el rótulo, verificación UHD 10/10 en `work/codex-botones-tematicos/electron-centrado/`), mapa de Panamá (MUN-01), RD-05.
- Rendimiento en Windows (WIN-01 y PERF-01): se mira solo si molesta al jugar la rebanada.
- Todo lo de «Sin autorizar».

El arte descartado se archiva sin borrar originales ni procedencia (33).


# Lotes y reglas

## Lotes autorizados para Junie (vigentes)

Junie puede ejecutar sin preguntar cualquier tarea de estos lotes. Que una tarea no tenga fila propia no la deja sin autorizar (AGENTS.md):

- **JL-354…JL-383**: creador, 2026-11-26.
- **JL-384…JL-423**: creador, 2026-11-26. Confirmado el 2026-11-27 («Sí, autorizo ambas»).
- **JL-424…JL-453**: creador, 2026-11-27 («Sí, autorizo ambas»).
- **JL-454…JL-492**: creador, 2026-11-27 («autorizo todo mi rey»).
- **JL-493…JL-592**: creador, 2026-12-10 («bien agrega unas 100 tareas leves para junie XD normal mi rey haha para que haga algo»). Lote leve; detalle en la fila del lote.
- **JL-514**: Hecho (2026-12-18; commit «JL-514: probar rueda y límites del zoom»). Prueba dedicada de `wheelNotches` y `zoomDistance` (5/5), typecheck y `docs:check` en verde; suite: 6.081 aprobadas y un timeout preexistente de `tests/junie/jl42_compPreview.test.ts`. Evidencia: `work/junie-jl514/RESULTADO.md`.
- **RJ-01…RJ-40**: reserva, por encargo del creador el 2026-11-26. Terminada; desde el 2026-12-01 no hay reserva: con la cola vacía, Junie para.
- **REB-02a…e, REB-07**: rebanada 1–10, autorizada por el creador el 2026-11-18 (Q14).
- **CDX-REB-01…03** (Codex): creador, 2026-12-04, mismos bloques.
- **REB-10…REB-18, AUD-AMB-01**: creador, 2026-12-04, cuatro bloques de la [auditoría de la rebanada](referencias/AUDITORIA_REBANADA_2026-12-03.md) (recorrido y controles, personaje, isla y lancha, fauna, misiones y cierre). Orden: REB-10 primero.
- **RD-01…RD-06**: creador, 2026-12-04 (respuestas a RESPONDER_AHORA en el chat). RD-05 espera a que termine la rebanada.
- **J-R1…J-R6**: creador, 2026-12-03 («autorizo la tanda de Junie, cárgala en su cola»). Detalle en `work/prompts-noche/COLA_JUNIE.md`.

## Reglas del tablero

- **Estados**:
  - **Autorizada**: el creador la encargó y se puede ejecutar.
  - **En curso**.
  - **Parcial**: hay entrega, pero falta parte de la aceptación.
  - **Espera al creador**.
  - **Sin autorizar**.
  - **Bloqueada**.
  - **Hecho**.
- Un agente solo ejecuta filas **Autorizada**. Cada encargo cumple el contrato de 11 puntos de [AGENTS.md](../AGENTS.md#contrato-mínimo-de-una-tarea); lo que falte en la fila lo completa la cola del agente (`work/prompts-noche/COLA_<AGENTE>.md`).
- **Normas comunes**:
  - no se cambian cifras productivas;
  - la lógica va en `src/sim/` o `src/rpg/`, con pruebas;
  - no se relaja ninguna prueba;
  - los nombres son originales y provisionales;
  - la evidencia va en `work/<agente>-<tarea>/`.
- **Quién**: J = Junie, O = OMP, C = Codex, Coord = Claude coordinador, «—» = sin asignar.
- **Al cerrar una fila**: se marca Hecho con su commit y su prueba. En la siguiente limpieza pasa al histórico.
