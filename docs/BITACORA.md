# Bitácora

Entradas desde el 2026-12-13. Las anteriores están en [historico/BITACORA_HASTA_2026-12-12](historico/BITACORA_HASTA_2026-12-12.md).

## 2027-01-02 · La música vieja del gran salón (sesión de audio)

El creador avisó de que en el gran salón del castillo sonaba música vieja. Los interiores no tienen zona y caían en la partitura generativa; ahora toman la canción del sitio de su puerta (19c9bdea). Comprobado en Electron en salón, iglesia, casa, patio y banco con `work/claude-aud-integrar/qa/salon.js`.

## 2027-01-01 · Cifras, ensayo de peleas, recurso como los PA y trazos (Claude coordinador)

- **Cifras (CIFRAS-01):** vida en números en todas las barras; al pasar el puntero por un enemigo o un efecto sale su ficha completa.
- **Ensayo (ENSAYO-01):** del menú de pausa a cualquier jefe, con vida y recurso llenos, y de vuelta al mismo sitio sin ganar ni perder nada.
- **Recurso (RECURSO-FIJO-01):** el coste de un hechizo ya no cambia con el nivel y el máximo casi tampoco. El informe de 1 a 200 traduce un turno a unos 15 s y enseña que el Espíritu se sale de la regla.
- **Trazos (TRAZOS-01):** mejora de características ganada a los jefes. Encadenar jefes distintos da más, pero lo que no se fija en una Piedra Pintada se pierde al caer.

Evidencia: `work/claude-lote29/qa/shots/cif_*.jpg`, `ens_*.jpg`, `rec_hechizo.jpg`, `tra_*.jpg` y `work/claude-lote29/qa/recurso_por_tramos.html`.

## 2027-01-01 · Cinco sonidos básicos nuevos (sesión de audio)

AUD-AVISOS-02: «te vieron», «te van a pegar», «te van a lanzar un hechizo», golpe que acierta y monedas, elegidos por el creador. Cuatro tomas de cada uno que se alternan, en `src/audio/sfx/avisos/` y registradas en PROCEDENCIA. Evidencia en `work/claude-aud-avisos2/`.

## 2027-01-01 · CDX-TULI-01: la Tulivieja y el cascabel del río (Codex)

Modelo anime de terror fluvial con ojo velado, mechones húmedos, sayo y colador roto. La Tulivieja conserva los 16 huesos y los siete clips del chamán e incorpora 14 articulaciones de pelo y tela. El cascabel se exporta por separado. Se validaron 427 poses y se fotografiaron ambos GLB en Electron. Editables, comparación y pruebas en `work/codex-cdx-tulivieja/`. El encuentro de la Cripta y la secuencia del río quedan en la cola de Claude.

## 2027-01-01 · Cuánto te faltó y a qué le teme cada monstruo (Claude coordinador)

- **Al caer ante un jefe (BIBLIA-02)** se ve su nombre, la vida que le quedaba y una raya en tu mejor intento. Un jefe dormido al lado no cuenta, y vencerlo borra la marca.
- **En la pelea**, cada enemigo dice el elemento que teme y el golpe de ese elemento sale entre exclamaciones y algo mayor. El daño es el mismo de antes.
- **Sonidos (AUD-AVISOS-02):** el creador rechazó las doce primeras opciones y la sesión de audio las rehízo. La segunda pasada espera su escucha en `work/claude-aud-avisos2/sonidos_basicos.html`.

Evidencia: `work/claude-lote29/qa/shots/bib_aire.jpg`, `bib_cae1.jpg`, `bib_cae2.jpg` y `bib_num.jpg`.

## 2027-01-01 · CDX-ARENA-01, cinco piezas de la Cripta y revisión cultural (Codex)

Roca costera de Chame, peña del Saíno, retablo de la Diablica Espejo, relieve de jaguar para Barú y nido de harpía para Darién. Cinco modelos entre 3.252 y 5.740 triángulos. Se probaron las plantas y los encuadres de los pisos 10, 30, 40 y 50. La peña queda sin colocar porque el Saíno no es guardián en los pisos generados actualmente. Capturas, cajas, editables y exportaciones en `work/codex-cdx-arena-01/guardianes-cripta/`.

La revisión de los jefes distingue fauna y geografía, tradiciones vivas y espantos inventados para el juego. La Tulivieja Mayor usa la plantilla del chamán en Ancón. Su encuentro de historia en la Cripta, los Chivatos y la Silampa quedan pendientes. Fuentes y cruce con los datos en `work/codex-cdx-arena-01/NOTAS.md`.

## 2027-01-01 · Editor de salas y vecinos parados (Claude coordinador)

- **Editor de salas (EDITOR-INT-02).** Duplicar, Girar y Tamaño funcionan dentro del castillo y la iglesia. Al salir sin guardar, la sala vuelve a lo guardado: antes quedaba dibujada una pieza que se atravesaba.
- **Rendimiento (WIN-07).** El modelo de un vecino lejano terminaba de cargar después de la orden de pausa y se quedaba animado para siempre. Ahora se para y revive al llegar: probado en la Fonda del camino y el Muelle de Iguanera.
- **Audio.** Encargados los avisos de combate nuevos (AUD-AVISOS-02).
- **Salas de jefe (CDX-ARENA-01).** Integradas las piezas de Codex para los pisos 10, 30, 40 y 50. El altar de Barú cruzaba la escalera de bajada en la ubicación entregada: pasa a la pared de detrás del jefe, y `cdxarena01_piezas.test.ts` comprueba ahora que ninguna pieza cruce otro obstáculo. La peña del Saíno se queda en `work/`: ese jefe no guarda ningún piso.
- Evidencia en `work/claude-lote29/qa/shots/` (`e4_hoja.jpg`, `e5_hoja.jpg`, `vn_hoja.jpg`, `ar_hoja.jpg`).

## 2027-01-01 · Castillo, puertas, neblina, pasto y modelos de Codex (Claude coordinador)

- **Castillo y editor (CASTILLO-01, EDITOR-INT-01).** Entradas despejadas y huellas ajustadas. El editor abierto dentro del castillo tocaba el mundo de fuera; ahora edita la sala.
- **Puertas (PUERTA-01).** Con el botón pulsado más de 0,1 s, la orden de salir se cambiaba por la de caminar. Probado con clic sostenido en castillo, iglesia, casa y Cripta.
- **Neblina (NIEBLA-INT-01)** en interiores, banco y mazmorras, y cantos de muro legibles.
- **Pasto (WIN-05).** 43 % menos de triángulos en Villa Raspadura. Encargo para Windows en [OPTIMIZAR_WINDOWS](OPTIMIZAR_WINDOWS.md) (WIN-06).
- **Codex.** Integrados cinco jefes, cinco criaturas, seis piezas de sala y las mangas del Compás. Las piezas cambian de pared respecto a la ubicación de Codex: salían de espaldas a la cámara. Calipso, Capataz y Chofer entran en su segunda versión, la de monstruos, aligerados a menos de 10.000 triángulos (`scripts/blender/aligerar_glb.py`).
- Evidencia en `work/claude-lote29/qa/shots/`.

## 2027-01-01 · CDX-JEFE-01: revisión de Calipso, Capataz y Chofer (Codex)

Nuevas siluetas de monstruo en Blender. Calipso combina el cráneo de una morena con una tenaza, el Capataz está hecho de raíces de cafeto y el Chofer integra radiador, carrocería y garras. Cada jefe conserva sus 16 clips y queda por debajo de los 14.000 triángulos. Se evaluaron 366 poses por jefe en Blender. Comparativa y editables en `work/codex-cdx-jefe-01/monstruos-v2/`. Entrega actualizada para integración por Claude.

## 2027-01-01 · CDX-JEFE-01 y CDX-ARENA-01 · Bocas, Boquete, Ancón y agua de Perlas (Codex)

- Capitan Calipso, Capataz y Chofer listos en Blender, con la jerarquía y clips de los cuerpos vigentes, cadenas de tela y corrección de altura. Con Perlas y Fortuna se cierran los cinco modelos de CDX-JEFE-01.
- Proa hundida, beneficio de café y frente de diablo rojo verificados en los pisos 60, 20 y 90. El agua decorativa de Perlas cubre la planta transitable del piso 70 y deja una señal de área de referencia por encima.
- Evidencia, archivos y ubicaciones en `work/codex-cdx-jefe-01/` y `work/codex-cdx-arena-01/`. Pendiente la prueba de las mecánicas tras la integración.

## 2027-01-01 · CDX-JEFE-01 y CDX-ARENA-01 · Perlas y Fortuna (Codex)

- Tiburón Martillo Patrón con cicatrices, percebes y dorsal mellada. Nuevo clip de avance rápido sobre el rig acuático. Coloso con compuerta en el pecho y vetas de agua, sobre la jerarquía y las animaciones del cuerpo anterior, con apoyo corregido.
- Costillar de ballena para el piso 70 y compuerta con vertedero para el 80. Geometría dentro de los presupuestos y ubicaciones de perímetro verificadas sobre la planta generada de cada piso. Quedan libres las baldosas de paso externas a las huellas.
- Evidencia en `work/codex-cdx-jefe-01/` y `work/codex-cdx-arena-01/`. Queda probar las mecánicas con los modelos en el juego tras integración.

## 2027-01-01 · CDX-ENE-02 · Remodelado del cangrejo y segunda tanda (Codex)

- Cangrejo completo con caparazón, cara, patas y pinzas nuevas. 3.258 triángulos, 24 huesos y los cinco clips originales. Se revisó la unión de las pinzas durante la caminata y el ataque. La versión de `work/codex-cdxene02/cangrejo-v2/` sustituye la reparación anterior.
- Cuatro modelos originales con cinco clips propios cada uno. Tiburón martillo con avance de cola a ras del suelo, calamar con brazos alternos, ostra con valvas articuladas, y tití con cuerpo continuo y cola anillada. Cada GLB se reabrió en Blender y se revisó en el visor.
- Entregas y comparativas en `work/codex-cdxene02/`. Falta la prueba en los mapas que integra Claude.

## 2027-01-01 · CDX-ENE-02 · Pinzas del cangrejo (Codex)

- Los dos brazos son continuos hasta la palma. El dedo móvil nace dentro de la palma y gira sobre el pivote original. Se preservan caparazón, 24 huesos, cuatro materiales y cinco clips. El resultado tiene 1.494 triángulos.
- En Blender se verificaron 121 fases de cada clip de caminata y ataque y 31 de cada clip restante. Se reabrió el GLB y se compararon los clips en Electron. Evidencia en `work/codex-cdxene02/cangrejo/`.
- Queda en la cola de Claude la prueba en el mapa con el Machetero y el Abuelo.

## 2026-12-31 · WIN-04: la interfaz en Windows (Claude coordinador)

Medida del creador en su PC (RTX 3080, 3440×1369): normal 22,1 ms; sin interfaz 11,3; sin dibujar el mundo 16,5; sombras, faroles, animaciones, partículas y resolución ahorran entre 0,2 y 1,4.

En el Mac el cálculo del mundo ocupa 0,07–0,09 ms de unos 10: no es falta de servidor. Ocultar la interfaz allí no ahorra nada medible, y Chromium no la repinta estando quieto. El coste de Windows apunta a juntar las capas de la interfaz con el lienzo del juego; es una hipótesis sin comprobar.

Cambios: seis piezas se reescribían en cada fotograma sin cambiar (pociones, punto de características, barra de jefe, barra de preparación, guía espectral y modo de cámara). Ahora solo se escribe lo que cambia: los repasos de estilo bajan de 2,34 a 0,46 por fotograma. El medidor apaga la interfaz pieza a pieza y añade cómo usa Chromium la tarjeta y los hercios de la pantalla. Evidencia: `work/claude-lote29/qa/ui2.js`, `ui3.js`, `ui5.js`, `ui7.js` y `shots/win4_m.jpg`.

## 2026-12-31 · MAPA-SITIOS-02: el corotú solo y el árbol madre (Claude coordinador)

Dos lugares más con el sistema de MAPA-SITIOS-01, en la zona de los primeros niveles: por eso la guardia es de tres y no de cuatro. El corotú cae en la Sabana de los Gallotes, así que lo cuidan gallotes; su cofre escondido queda en la zona vecina y se declara en el dato.

Comprobado en Electron en los dos: cofre cerrado con la guardia viva, guardia vencida con hechizos, cofre abierto con un clic, botín, pista y cofre escondido. Capturas en `work/claude-lote29/qa/shots/p_*.jpg`. La prueba de guardia, niveles y apertura cubre ahora los siete lugares.

## 2026-12-31 · MAPA-SITIOS-01: lugares con cofre en cinco zonas (Claude coordinador)

Cada lugar tiene hito, camino, cofre con guardia (un élite y tres más) y cofre escondido con pista. Ficha de diversión:

1. **Qué decide:** si se desvía del camino, si pelea con la guardia y si busca el escondido.
2. **Qué ve antes:** el hito, la fogata, el cofre y el aviso de que tiene guardia.
3. **Quien lo hace muy bien:** lee la pista y saca el segundo cofre; los retos de combate le dan más botín.
4. **Con qué se toca:** jefes protegidos y retos de combate; familias y botín de cada zona.
5. **Cuándo se descansa:** el camino y el hito quedan fuera de la vista de la guardia.
6. **Si pierde:** la guardia sigue ahí y puede volver enseguida.
7. **Qué se elegiría siempre:** no sé; hay que mirar si sale a cuenta repetir solo el trapiche cada 30 minutos.
8. **En grupo:** no para el mundo, pero falta llevarlo al mapa compartido.
9. **Cómo se probó:** pruebas de `mapaSitios01` y Electron: recorrido completo con clics en el trapiche; los otros cuatro cofres con guardia solo se vieron, no se jugaron. Los cinco escondidos se abrieron por orden directa.

En Electron salieron dos fallos, ya corregidos: el cofre quedaba enterrado si aparecías a su lado, y la guardia seguía «peleando» en pantalla al irte lejos. Evidencia: `work/claude-lote29/qa/shots/{sit_m,cof_m,sec_m}.jpg`.

## 2026-12-31 · JEFE-SELLO-02 y BOTIN-ZONAS-01: jefes y botín de las zonas viejas (Claude coordinador)

| Jefe | Cómo se abre |
|---|---|
| El Sacristán Sin Cabeza | encender tres cirios (deja pasar 40 % del daño) |
| Sato Aullador de Medianoche | llevarlo a la luz de un farol (deja pasar 40 %) |
| Rey de Barro | que rompa una tinaja de agua (deja pasar 25 %) |
| Cangrejo Abuelo | llevarlo hasta una nasa (deja pasar 25 %) |
| Diablo Mayor de la Pascua | recoger los cuatro regalos robados |
| Capataz del Cafetal | tumbar a sus dos peones |
| Saíno Mayor de la Fría | que se estrelle contra una roca; queda aturdido |
| La Diablica Espejo | que rompa dos espejos |
| Gran Jaguar del Barú | tapar cuatro fumarolas en orden |
| Águila Harpía Real | sacudir sus tres nidos; queda aturdida |
| Capitán Calipso | que reviente dos barriles; queda aturdido |
| Tiburón Martillo Patrón | llevarlo hasta un ancla |
| Coloso del Embalse | abrir tres compuertas en orden |
| El Chofer Sin Frenos | que choque contra un poste (queda aturdido) o bajar a sus dos pasajeros |

- Quedan abiertos de 15 a 18 s. Si no lo logras en 30–40 s, se abren solos la mitad.
- **Botín.** Cada zona suelta conjuntos de su decena de nivel: 10 % más por muerte en los comunes y 35 % en los jefes. Boquete recibe menos porque solo hay una pieza nueva de nivel 20 a 29. Los conjuntos de 132 a 192 que no caían van a la isla de Navidad.
- **Medidas de balance.** Los jugadores simulados de `zones.ts` y `scenarios.ts` pelean contra jefes sin protección, porque no saben abrirla: miden daño, no la duración real del jefe.
- **Pruebas.** Cada jefe se abre en la prueba haciendo lo que pide su texto. En Electron se vieron los catorce y se abrieron Saíno, Rey de Barro y Sacristán. Capturas en `work/claude-lote29/qa/shots/` (`hoja_z*.jpg`, `hoja_r.jpg`, `bestiario_viejo.jpg`).
- **Hallazgo.** Remolino de agua pide unos 12,6 s de enfriamiento y tiene 7; está en `ACCIONES_CREADOR.md`.
- **Corrección.** La entrega anterior llamó «Alguacil» al Sacristán Sin Cabeza.

## 2026-12-31 · JEFE-SELLO-01, RETO-01, BOTIN-NAV-01 y EQ-FULL-02: jefes que se abren, retos y botín (Claude coordinador)

- **Jefes.** Mientras están protegidos llevan una burbuja, la barra de vida se pone azul y el texto dice qué hacer.

| Jefe | Cómo se abre | Queda abierto |
|---|---|---|
| Guardián Congelado | llevarlo hasta un fogón | 20 s |
| Don Cascabelón | que su propio ataque toque una campana | 16 s |
| El Gran Pino Prendido | apagar cuatro bombillos según se encienden | 15 s |
| La Espeja de Nochebuena | romper sus tres reflejos | 14 s |
| Papá Nico | faroles, luego campana, luego sus parranderos | 14 s |

- Si pasan 40 s (45 con Papá Nico) sin lograrlo, se abren solos la mitad del tiempo. Un golpe que ya venía en camino al salir la campana no cuenta.
- **Retos.** Piel entera, Pies ligeros, De un tirón, En cadena, Repertorio y A palo seco. Tienen dado propio, así que no cambian los golpes ni el botín de siempre. En 400 peleas simuladas el botín de más quedó dentro de ±25 % de lo prometido. Si uno de los enemigos escapa o caes, no hay premio, pero no se pierde nada.
- **Botín.** Un duende suelta pieza de los conjuntos nuevos un 14 % de las veces, su cargador un 25 %, y Don Cascabelón casi siempre. Siguen sin caer en ningún sitio unos 15 conjuntos (`route_04`, `route_10`, `learning_04` y `07` a `10`, `spec_04`, `05`, `07` y `09`, `bi_mangle_rojo`, `bi_bocas`, `bi_nube_baru` y `pot_065*`), y sin piezas de conjunto las criaturas de Chame, Cerro Punta, Barú, Darién, Bocas, Las Perlas, Fortuna y Ancón.
- **Conjuntos de 8.** A ritmo de persona y nivel 200, el conjunto completo pasa a pegar un 76 % de lo que pega la mejor mezcla en Vanguardia (antes 51), un 72 % en Cazador (antes 44) y un 63 % en Tejedora (antes 39).
- **Visto en Electron.** Los cuatro jefes de objetos con su burbuja; Papá Nico abierto al encender los faroles, cerrado otra vez con campanas y vencido, con un reto ganado en la ventana de botín; el botín nuevo en el compendio. No se ha jugado una pelea entera a mano: los pasos se hicieron moviendo al personaje con un guion y el golpe final también. La Espeja solo está probada en la simulación.
- Evidencia: `work/claude-lote29/qa/shots/{sellos4,p3,bestiario2}.jpg`.

## 2026-12-31 · EQ-FULL-01: medir a ritmo de persona y conjuntos completos con su recurso (Claude coordinador)

- **Corrección.** Las medidas de HZ-RITMO-01 usaban un robot que lanza entre 1,6 y 3,4 hechizos por segundo. Una persona no puede. Ahora se mide a un hechizo cada 0,9 s, sin tónicos. A ese ritmo, pasar de 0,5 a 0,1 s entre hechizos sube el daño un 20 % en Cazador y Tejedora y nada en la Vanguardia (media de los tres niveles, tres peleas por caso: margen ancho). El +40–90 % de la entrada de abajo no vale para una persona.
- **Tejedora.** Los 19 hechizos que se habían subido bajan: se queda una cuarta parte de aquella subida.
- **Conjuntos completos.** Dan recurso, regeneración (2 por segundo cada 100 de recurso) y, los de 5 y 8 piezas, velocidad. El de 8 al nivel 185–200 da 450–500 de recurso, +9 o +10 de regeneración y +25 % de velocidad. Tabla en [07](diseno/07_EQUIPO_Y_CONJUNTOS.md).

| Segundos hasta secarse, nivel 100 / 150 / 200 | Sin conjunto | Conjunto de 8 |
|---|---|---|
| Vanguardia | 21 / 21 / 8 | no se seca / no se seca / 39 |
| Cazador | 27 / 27 / 19 | no se seca / no se seca / 52 |
| Tejedora | 19 / 20 / 11 | 43 / 46 / 45 |

- «No se seca» es en peleas de 60 s.
- **Electron.** Tejedora 200 con conjunto completo en el Patio de los Sacos: 38 hechizos en 40 s, de 1207 a 294 de maná.
- **Partidas de prueba.** Las nueve se recalcularon a ritmo de persona y hay tres nuevas de nivel 200 «· conjunto completo».
- **Queda visto:** el conjunto de gala completo pega cerca de la mitad, o menos, que la mezcla que más pega (133–315 contra 342–617 por segundo en el robot). No se tocó.
- **Pruebas que cambian de cifra** porque el creador cambió la regla: premios de `conj02_tamanos` y de Ánimo en `equipmentRoutes`. Dos pruebas nuevas vigilan que todo conjunto completo dé recurso y que el de 8 añada entre la mitad y el 85 % de la reserva.
- Evidencia: `work/claude-lote29/qa/{h_*,hg_*}.txt`, `qa/shots/comp_*.jpg`.

## 2026-12-31 · HZ-RITMO-01: reacciones que multiplican, maná que se gasta y hechizos en cola (Claude coordinador)

- **Reacciones** (solo en la partida de prueba). Cada una multiplica el golpe que la provoca, de ×1,25 (Chubasco) a ×1,9 (Choque térmico), y su nombre sale con la cifra. En Electron, Brasa del mediodía pegó 350 a un saco mojado y 206–211 a los secos. Vaho ya no apaga la quemadura. A nivel 200, con reacciones, contra uno y contra seis: Vanguardia +6 % y +24 %, Cazador +16 % y +24 %, Tejedora +31 % y +66 %.
- **Maná.** 19 hechizos de la Tejedora cuestan más. Lanzando todo sin parar se queda seca a los 4,3 / 6,3 / 6,1 s (niveles 100 / 150 / 200); antes, a los 19,6 / 14,7 / 14,5 s. En Electron, de 507 a 29 en 2,8 s.
- **0,1 s entre hechizos y cola de tres**, en orden y con borde dorado en la barra.
- **Efecto secundario.** Al lanzar más rápido sube el daño por segundo a nivel 100 / 150 / 200: Tejedora de 633 / 567 / 706 a 1184 / 1086 / 1229; Cazador de 869 / 1052 / 1019 a 1554 / 1591 / 1629; Vanguardia de 1089 / 1356 / 1770 a 1727 / 2103 / 2446. No se compensó: lo decide el creador.
- **Estrella de vendaval** atrae al centro. En Electron, cuatro sacos a 2,8 m quedaron entre 0,66 y 1,05 m. Se paran a un cuerpo del centro para quedar apiñados y no en fila.
- **Fallo corregido.** La pestaña Reacciones del libro salía sin ninguna reacción por una ruta mal escrita. Ahora enseña las 15 con su multiplicador.
- **Pruebas que cambian de cifra** porque el creador cambió la regla: el bloqueo de 0,1 s, la cola de tres y los multiplicadores. Los enfriamientos y duelos que no cumplen quedan nombrados en `hzBal_hechizos` y `hz04c_medida`. En `grp01_companions` los enemigos pasan de nivel 8 a 20 para que duren lo bastante.
- Evidencia: `work/claude-lote29/qa/{mana_*,reac_*}.txt`, `qa/shots/{hoja1,hoja2}.png`.

## 2026-12-30 · HZ-REAC-01: reacciones entre elementos en una partida de prueba (Claude coordinador)

- **Qué hay.** «Partidas de prueba» → «Tejedora 100 · reacciones encendidas». Es la única con reacciones; la opción viaja con su guardado (`testReactions`). El resto del juego no cambia: 83 medidas de daño por hechizo y clase dan la misma cifra que la versión anterior.
- **Corrección.** La entrada de la Biblia decía que las 15 tenían motor y solo faltaba encenderlas. Unas once estaban a medias. Se completaron: el aire reacciona, el +40 % se suma, Calambre y Tormenta pegan a los de al lado, los charcos existen y las marcas se ven.
- **Daño medido** (robot, 24 peleas de 30 s, los equipos que más pegan, monstruos que no mueren; margen entre 2 y 8 puntos):

| Clase | Un monstruo, niv. 100 / 150 / 200 | Seis monstruos, niv. 100 / 150 / 200 |
|---|---|---|
| Vanguardia | −4 % / −8 % / −8 % | +5 % / −2 % / −2 % |
| Cazadora | +9 % / +9 % / 0 % | +8 % / +8 % / **+22 %** |
| Tejedora | +7 % / +7 % / −6 % | +1 % / −3 % / **+76 %** |

- **Por qué baja la Vanguardia.** Vaho (fuego y agua) apaga la quemadura que ella misma puso.
- **Por qué sube tanto la Tejedora 200.** Calambre: un hechizo de rayo que da a seis mojados salta seis veces, cada una a los otros cinco.
- **Provisional, sin cifra del creador:** los charcos hacen efecto cada 1 s; solo reaccionan los golpes del jugador a los monstruos; las quemaduras no reaccionan. Vaho no reduce el alcance y Estallido solo empuja, porque sus datos no dan cifra.
- **Regla de enfriamientos.** Dos hechizos no la cumplen y quedan como fallo conocido en `tests/balance/hzBal_hechizos.test.ts`: Surco helado con reacciones (pide 9,8 s, tiene 9,5) y Tiro perforante sin ellas (pide 9, tiene 8). El segundo ya pasaba: la media con y sin reacciones lo tapaba.
- Evidencia: `tests/sim/hzReac01_efectos.test.ts`, `work/claude-lote29/qa/reac2_*.out`, `qa/shots/hoja_r.jpg`.

## 2026-12-30 · Biblia de diversión (Claude coordinador)

- Guía nueva, `docs/diseno/09_BIBLIA_DE_DIVERSION.md`: los 20 principios que trajo el creador, comparados con lo que ya hay en el juego. Todo lo propuesto es `PROPUESTA`; no cambia el juego.
- **Hallazgo:** las 15 reacciones entre elementos tienen motor, pruebas y pestaña en el libro de hechizos, pero nada las enciende al jugar. La opción `devReactions` se guarda y no llega a `World`.
- **Hallazgo:** ninguna de las 107 fichas de `data/rpg/enemies.json` es débil al rayo ni al hielo (aire 39, fuego 35, tierra 18, agua 14).

## 2026-12-30 · HZ-COSTE-01: hechizos a mitad de coste, preparación de los fuertes y partidas con los mejores equipos (Claude coordinador)

- Todos los hechizos cuestan la mitad, con una sola palanca: `spellCostScale` en `data/rpg/progression.json`.
- 30 hechizos fuertes se preparan entre 0,4 y 1,2 s, y se puede andar mientras tanto. Barrita con el nombre, luz en la mano y piernas que corren (antes resbalaban). El recurso se paga al salir. Los baratos hacen el gesto hasta un 50 % más rápido.
- Nueve partidas de prueba nuevas, las primeras del menú: la combinación que más pega de cada clase a nivel 100, 150 y 200 (`scripts/balance/mejoresEquipos.ts` → `data/dev/mejores.json`).
- Helada del surco sube de 9 a 9,5 s por la regla de enfriamientos: con más recurso se lanza en grupos más grandes.
- **Fallo conocido, sin resolver:** con el coste a la mitad, dos de los seis duelos espejo de nivel 200 bajan de 10 s (8,4 y 8,6). El mínimo no se ha tocado; esas dos pruebas quedan marcadas con `it.fails`.
- Los mínimos de coste de `resourceBalance.test.ts` van multiplicados por la misma palanca.
- Visto en Electron: menú, partidas de Tejedora 200 y Cazador 150, carga parado y andando, y cura de Vendaje de luz.
- Evidencia: `work/claude-lote29/qa/mejbot-*.txt`, `qa/espejo.txt`, `qa/shots/{mp1,carga,carga2,andar2,andar3}.jpg`.

## 2026-12-30 · HZ-BASE-01: daño base con tope, dos elementos, Vendaje de luz y robo de vida (Claude coordinador)

- 36 hechizos bajan su daño base: a nivel 200 y rango 6 ninguno pasa de unos 200 (Cadena de brasa, de 435 a 118). Parte de lo que pierden pasa a depender del equipo.
- 27 hechizos pegan con dos elementos. La ficha dice siempre el elemento, también en la Mina de brasa.
- Vendaje de luz cura 20 s y sus dos acumulaciones se mantienen. La cura continua sube con nivel, rango, Inteligencia y Curas, igual que en Puntada de lluvia. «Regeneración», de 6 s, queda igual para mascotas y objetos.
- «Curas fijas» nueva, en 37 premios de conjunto.
- 18 hechizos que ya existían curan la mitad de lo que pegan: uno por elemento y clase.
- Las curas que entran a la vez se suman en una cifra. Antes dos «+36» se pisaban y se leía «+3636».
- Visto en Electron: libro de hechizos, dos acumulaciones y robo de vida en combate.
- Evidencia: `work/claude-lote29/qa/hzaplica.py`, `qa/hzduelo.ts`, `qa/bs*.js`, `qa/shots/bs-*.jpg`.

## 2026-12-30 · CDX-ENE-02: Jaguar Anciano (Codex)

- Cuerpo y patas en una superficie continua, manto canoso con rosetas, cicatriz y collar corto. El GLB tiene 5.900 triángulos. Conserva los 16 huesos, los nombres de materiales para los tintes y los datos de los cinco clips.
- Se reabrió en Blender y se evaluaron 55 poses. Veinte vistas en Electron, también a escala junto al caballo. Evidencia en `work/codex-cdxene02/jaguar_anciano/`. Pendientes de integración, color bajo luz del mapa y contacto con el terreno durante la caída.
- Pedido del creador en la cola de Claude. El catálogo tiene 110 capas y 26 mochilas, además de un capote y un lazo. Cuatro capas toman prestado el modelo de una mochila. Queda comprobar las siluetas que se ven en el juego.

## 2026-12-30 · CDX-ICO-12: mangas del Compás y dos prendas de torso (Codex)

- Las mangas del Compás ganaron holgura en codos y brazales. El antes y después usa las mismas poses de carrera y disparo, con 432 vistas de prueba total. `work/codex-iconos/cdx-ico-12/ajuste-compas-mangas/`.
- Se ajustaron la coraza de las Esclusas y la casaca de la Nube del Barú en los seis héroes con 540 vistas de reposo, caminata y carrera. `work/codex-iconos/cdx-ico-12/ajuste-esclusas-baru/`.
- Las dos entregas están en la cola de Claude para comprobarlas con accesorios en los mapas.

## 2026-12-30 · CDX-ICO-12: el Compás puesto en los héroes (Claude coordinador)

- Sombrero, casaca y mochila de las tres variantes del Compás, modelados por Codex, se ven puestos en los seis héroes. Guantes y botas siguen sin modelo propio.
- El cinto del héroe asomaba a trozos por la casaca. Ahora la casaca lo quita, igual que la ropa del torso y las mangas.
- Queda un defecto pequeño: al doblar el brazo, el codo asoma un poco por la manga. El retoque del modelo está en la cola de Codex.
- Visto en Electron, quietos y corriendo por el mapa, con arco, espada y escudo, lanza, bastón, y varita y rodela.
- Evidencia: `work/claude-lote29/qa/evidencia-compas/`, `qa/cmp1.js`.

## 2026-12-30 · EQ-CONJ-02: conjuntos por tramos, anillos, nubes y Dominio de arma (Claude coordinador)

- Conjuntos de 2 a 8 piezas con premio por tramo. Reglas y medidas en `diseno/07_EQUIPO_Y_CONJUNTOS.md`.
- No se pueden llevar dos anillos iguales: sale «Ya lo llevas equipado: elige otro anillo».
- Quien está dentro de una nube queda oculto a más de medio metro; si ataca, se delata segundo y medio.
- Dominio de arma prometía un 20 % y a nivel 200 daba un 4 %, porque solo contaba la tirada del arma. Ahora da Potencia solo para el arma: 350 al rango 6 y 400 si sale crítico. En Electron, los tiros pasaron de 376 a 507 de media.
- Por la regla de enfriamiento subieron Estuario helado (15,5 → 16 s) y Flecha de niebla (7 → 7,5 s).
- Evidencia: `work/claude-lote29/qa/sets-*.txt`, `qa/cj*.js`, `qa/shots/cj*.jpg`.

## 2026-12-30 · CDX-ICO-12: revisión de equipables (Codex)

- Las 132 piezas con icono Esmalte tienen malla editable en Blender. En el juego, 13 se ajustan al rig, 45 se montan por anclaje y 74 carecen de una apariencia específica verificada.
- Nueve candidatas del Compás para los seis héroes, con sombrero, casaca y mochila por variante. Se probaron al caminar y correr en 648 vistas de Electron. Tres casacas cubren piezas sin apariencia verificada. Quedan 71 sin apariencia verificada ni candidato.
- Evidencia en `work/codex-iconos/cdx-ico-12/ajuste-compas/`. La integración y la prueba con otros equipables en los mapas están en la cola de Claude.

## 2026-12-30 · EQ-HUECOS-01: los conjuntos que faltaban (Claude coordinador)

- 355 piezas en 41 conjuntos: Potencia, cuatro y cinco elementos, cinco bloques intermedios, y faja y capa con recurso. Ninguna pieza anterior cambia.
- Las vende el herrero; las de nivel 105 o más también caen en la isla de Navidad, con la misma probabilidad de equipo.
- Se midió con las tres clases y se bajaron la potencia y el crítico del primer borrador. Cifras en `diseno/07_EQUIPO_Y_CONJUNTOS.md`.
- Iconos prestados hasta CDX-ICO-17. El modelo 3D que se ve puesto también es prestado (`models` en `itemArt.json`): sin él, 141 armas, sombreros y capas salían sin su figura.
- Evidencia: `work/claude-lote29/qa/sets_*.txt`, `qa/antes/`, `qa/shots/hu*.jpg`.

## 2026-12-30 · LOTE-1230: entregas de Codex, conjuntos en la barra y mínimos redondos (Claude coordinador)

- **Codex, integrado:** las seis pantallas de carga aprobadas, al azar en el arranque y los viajes; los 52 iconos que faltaban (132 de 132) y dos retoques; y seis prendas ajustadas a los héroes: velo, sayo y bastón de la Tulivieja, boina y mochila de Coiba y tambor de Azuero.
- **Mis conjuntos** se arrastran a la barra de objetos y se cambian con clic o con su tecla, fuera de combate.
- **Mínimos redondos:** 1.351 mínimos de `data/rpg/items.json`, como ya lo estaban los máximos. Revisión de huecos del catálogo en `diseno/07_EQUIPO_Y_CONJUNTOS.md`.
- **Bloqueo entre hechizos, medido con 0,5 y 0,1 s:** sin cambios. Con 0,1 la bolsa se vacía antes, la Vanguardia pega un 20–33 % más y el Cazador un 11–13 % menos.
- Evidencia: `work/claude-lote29/qa/shots/cg-*.jpg`, `cg3-fijados.jpg`, `cg7-sombrero.jpg`, `ge1-mochila.jpg`, `ge3-*.jpg`.

## 2026-12-30 · CDX-ICO-12: cierre del arte de conjuntos en Esmalte (Codex)

- Completados los 52 iconos restantes. Total de la entrega: 132 de 132. Se revisaron también la blusa y el collar de la Diablica Espeja.
- Validación de los 52 nuevos en el visor de Electron a 32, 48 y 96 px. La tanda final está en cola de integración.
- Evidencia: `work/codex-iconos/cdx-ico-12/cierre-conjuntos/validar.log` y `work/codex-iconos/cdx-ico-12/muestra-132.json`.

## 2026-12-30 · AUD-VOZ-01: Cazadora y 12 enemigos con voz (Claude)

- Entran las 13 voces que el creador eligió entre las opciones A y B. Ya suenan 107 enemigos y cinco de los seis héroes.
- La Tejedora mujer sigue sin voz: el creador la oyó tapada y poco femenina. Se rehízo con tomas agudas y claras, en dos versiones por elegir.
- Isla de Navidad: página con las siete canciones para que el creador diga cuál va en cada zona. En el juego no cambia nada todavía.
- Evidencia: `work/claude-aud-voces/canciones_por_zona.html`, `work/claude-aud-integrar/qa/voz3.js`.

## 2026-12-30 · AUD-VOZ-01: voces en el juego (Claude)

- Entran las voces que el creador aprobó: Vanguardia hombre y mujer, Tejedor, Cazador y 95 enemigos. Suenan al pegar, al recibir daño y al caer. Los golpes básicos llevan voz seis de cada diez veces.
- En una pelea en Electron sonaron ataque, queja y caída, y un comejen sin voz conservó el sonido anterior.
- Las 14 voces por ajustar tienen dos opciones cada una en `work/claude-aud-voces/voces_ab.html`.
- Evidencia: `work/claude-aud-integrar/qa/voz2.js`.

## 2026-12-29 · EQ-PUNTOS-01, paso 1: recurso escaso a prueba (Claude coordinador)

- El Espíritu deja de dar recurso máximo. Lo dan tres piezas y algunos conjuntos. La bolsa base sube un poco para que sigan cabiendo cinco hechizos medios al nivel 200. Dos esperas del Cazador suben por la regla de daño ÷ 60.
- En combate contra enemigos de nivel 25 a 90, mismas victorias y duraciones parecidas.
- Evidencia: `work/claude-lote29/qa/recurso-despues.txt` y `work/claude-lote29/qa/fiel-despues/FIEL.md`.

## 2026-12-29 · Tres cargas cinematográficas adicionales (Codex)

- Segunda tanda para arranque y viajes: activación de la Piedra Pintada con su modelo del juego, carta con recorrido animado y haz del Faro de Iguanera. El visor original enlaza a la segunda tanda y mantiene sus tres propuestas.
- Probadas a 720p, ultrapanorámico y 4K, con reproducción, pausa y modo de movimiento reducido. El progreso es de demostración.
- Evidencia: `work/codex-identidad-carga/cinematicas/comparativa-cinematica.jpg`, `cargas-cinematograficas.mp4` y `capturas/validacion.json`.

## 2026-12-29 · Propuestas de identidad y carga (Codex)

- Tres nombres candidatos, tres iconos Esmalte de aplicación, tres pantallas para arranque y viaje, y tres animaciones combinables. Comparación con ilustraciones originales del juego.
- Verificado el visor en 720p, ultrapanorámico y 4K, y modo de movimiento reducido. ICO multirresolución y editable de Blender guardados. Pendiente la elección del creador.
- Evidencia: `work/codex-identidad-carga/comparativa-carga.jpg`, `nombres-e-iconos.png`, `animaciones-carga.mp4` y `capturas/validacion.json`.

## 2026-12-29 · CDX-ICO-16: Mis conjuntos y hechizos generales (Codex)

- Entrega de 18 emblemas Esmalte para elegir, ocho hechizos y sus ocho pergaminos con el mismo motivo estampado. Se conservaron los ID.
- Validado el selector con 108 selecciones sobre tres fondos, a 20 y 24 px. Integración pedida al coordinador. Evidencia en `work/codex-iconos/cdx-ico-16/validar.log` y `selector-24px.png`.

## 2026-12-29 · CDX-ICO-16 y CDX-ICO-12: 44 iconos de Codex en el juego (Claude coordinador)

- Entran los 18 emblemas de «Mis conjuntos», ocho hechizos generales con sus pergaminos, y diez piezas de Guardián de las Esclusas y Nube del Barú. Los emblemas pasan de 20 a 24 px. Los conjuntos guardados conservan su icono.
- Evidencia: `work/claude-lote29/qa/shots/w9-conj.jpg`.

## 2026-12-29 · WIN-03 y EQ-REDONDO-01: camino gráfico de Windows, medidor y cifras redondas (Claude coordinador)

- Babylon apaga los bloques de uniformes en Chrome de Mac y los deja encendidos en Windows: el PC del creador dibujaba por un camino que aquí nunca se probó. Ahora los dos usan el mismo. Es una sospecha razonable, no una causa demostrada: en el Mac los dos caminos dan 120 fps en el Salón de los espejos.
- Las texturas de huesos se reescriben en vez de volver a crearse en cada fotograma.
- Medidor en Opciones › Gráficos: quita una cosa cada vez y dice cuánto ahorra. Los avisos de ResizeObserver salían de seis ajustes de la interfaz; ahora esperan al fotograma siguiente.
- 1.634 tiradas de objetos pasan a cifras redondas. Propuesta EQ-PUNTOS-01 rehecha con la idea del creador, sin implementar.
- Evidencia: `work/claude-lote29/qa/win5.js`, `win6.js`, `win8.js` y `work/claude-lote29/qa/shots/w7-boton.jpg`, `w8-fin.jpg`.

## 2026-12-29 · PULIDO-0129: victoria, esperas, coste, fichas, iconos de conjunto y hechizos generales (Claude coordinador)

- La ventana de victoria sale arriba a la izquierda, con la lista de enemigos y el total de monedas y objetos. La espera entre hechizos baja de 1 a 0,5 s; Flecha de caza va de 4 a 1 s; el coste sube con el rango. Ocho hechizos generales nuevos.
- Visto en Electron: victoria, tabla de rangos de Flecha de caza, selector de iconos, cabecera lisa, Abran paso, Ruedo de fogón y las tres invocaciones. También Tizón, Pilón de viento y Totuma tramposa contra un enemigo de nivel 60. No se compraron los pergaminos en la botica.
- WebGL «Program object expected»: se provoca borrando un sombreador que aún se está compilando (cuatro tandas de 12 borrados dieron más de 100 avisos cada una; dos tandas que comprobaban antes que había terminado, ninguno). `src/render/deferProgramDelete.ts` hace esperar el borrado. En partidas normales no saltó ni con ni sin el arreglo, así que falta confirmar que era la causa del aviso del creador.
- Suite completa: un solo fallo, por tiempo de espera, en `jl42_compPreview`; suelta pasa (10 de 10).
- Evidencia: `work/claude-lote29/qa/shots/v2-victoria.jpg`, `v3-flecha.jpg`, `v4-m.jpg`, `v5-m.jpg`, `v6-m.jpg` y `work/claude-lote29/qa/gl1.js`, `gl2.js`.

## 2026-12-29 · MARCHA-02: caminar y correr por franjas de velocidad (Claude coordinador)

- El creador aprobó todas las variantes y pidió repartirlas según la velocidad del juego. Los seis héroes traen siete clips de marcha y el juego elige por velocidad real, con margen entre franjas.
- Palmas hacia el cuerpo también en Reposo.
- Medido en Electron con el Cazador: el arco pasaba a 2–6 cm del centro de la cabeza al correr y ahora queda a 27–33 cm; la punta del bastón entraba 27–49 cm en el suelo y ahora va por encima. Los otros cinco héroes se revisaron en láminas, no corriendo en Electron.
- Evidencia: `work/claude-marcha/hojas/`, `work/claude-lote29/qa/shots/ma2.jpg` y `work/claude-lote29/qa/shots/ar.jpg`.

## 2026-12-29 · CDX-ICO-12: equipables visibles y dos conjuntos nuevos (Codex)

- Ajustadas las seis piezas de Tulivieja, Coiba y Azuero. Los GLB preservan el rig y la mano usa el agarre del juego. Verificación en Electron en las siete franjas de marcha con los seis héroes. Pendiente prueba en partida, ya anotada para el coordinador.
- Diez iconos en Esmalte para Guardián de las Esclusas y Nube del Barú. 80 de 132 listos, 70 integrados al registrar la entrega.
- Evidencia: `work/codex-iconos/cdx-ico-12/tulivieja-coiba-azuero/ajuste/validar.log` y `work/codex-iconos/cdx-ico-12/esclusas-baru/validar.log`.

## 2026-12-29 · CDX-ICO-12: Tulivieja, Perla de Coiba y Tambor de Azuero (Codex)

- Modelados y renderizados 20 equipables en Esmalte. Comprobados en el visor de Electron a 32, 48 y 96 px. Corte acumulado de 70/132, con 62 pendientes.
- Se guardaron las 20 escenas editables y una selección de seis piezas con indicaciones para el ajuste sobre los héroes. La integración y la prueba con rig siguen pendientes.
- Evidencia: `work/codex-iconos/cdx-ico-12/tulivieja-coiba-azuero/validar.log`, `editar-verificado.log` y `piezas-visibles.blend`.
- Integrados en el juego el mismo día (Claude coordinador): van 70 de 132.

## 2026-12-29 · CDX-ICO-12: Mangle Rojo, Campanas de Portobelo y Camino de Cruces (Codex)

- Quince iconos nuevos en Esmalte. Se llega a 50 de 132, con 82 pendientes. Cada familia se comprobó en el visor de Electron a 32, 48 y 96 px.
- Se verificaron las 13 escenas editables de Diablica Espeja y Cazador del Darién y se anotaron las piezas que definen sus siluetas como candidatas para vestir a los héroes.
- Evidencia: `work/codex-iconos/cdx-ico-12/mangle-portobelo-cruces/validar.log`, `work/codex-iconos/cdx-ico-12/darien-espeja/editar-verificado.log` y `work/codex-iconos/cdx-ico-12/NOTAS.md`.
- Integrados en el juego el mismo día (Claude coordinador): van 50 de 132.

## 2026-12-29 · CDX-ICO-12: Diablica Espeja y Cazador del Darién (Codex)

- Se añadieron 13 iconos al borrador de Esmalte. La Diablica conserva el ajuar del juego y toma como referencia el Corpus Christi de Antón. En el Cazador se trabajaron la chunga, el cocobolo y las hojas de bijao.
- Verificados 13 PNG transparentes a 32, 48 y 96 px en el visor de Electron. Avance de 35/132, pendiente de integración.
- Evidencia: `work/codex-iconos/cdx-ico-12/darien-espeja/validar.log` y `antes-despues.png`.
- Integrados en el juego el mismo día (Claude coordinador): van 35 de 132. Para retocar en Blender: la blusa se lee como un maniquí y el collar no cierra como collar a 48 px.

## 2026-12-29 · CDX-ICO-10 y CDX-ICO-12: 99 iconos nuevos y fondo por rareza (Claude coordinador)

- **En el juego.** Los 77 objetos sueltos de CDX-ICO-10 y las 22 primeras piezas de conjuntos de CDX-ICO-12, con el acabado Esmalte. Quedan 110 piezas de conjuntos por dibujar.
- **Fondo por rareza.** Las casillas llenas de la mochila, el equipo, el banco, la tienda y el botín se tiñen con el color de rareza que ya usaba el juego. La Poción de vida suprema se queda con el morado de épica, que es su rareza; Codex proponía dorado.
- **Marcha de los héroes.** El creador descartó las dos carreras. Se abre MARCHA-02 para probar inclinaciones con referencias.
- Evidencia: `work/claude-lote29/qa/shots/ic-1.jpg`, `ic-2.jpg`, `ic-3.jpg`.

## 2026-12-29 · ESTUDIO-01: dos canciones para pasear por la isla de Navidad (Claude coordinador)

- Pedido del creador: «Turnarla en la isla». Al llegar se sortea «Nochebuena en el portal» o la parecida a su mp3, todavía sin nombre. Una pelea no cambia la que tocó; tras más de dos minutos fuera se sortea otra vez.
- El sorteo de Cerro Ancón y el de la isla comparten código en `src/audio/contextMusic.ts`.
- Evidencia: `tests/audio/estudio01_ancon.test.ts`, `work/claude-aud-integrar/exportar7.py`.

## 2026-12-29 · ESTUDIO-01: «Nochebuena en el portal» corregida, en el juego (Claude coordinador)

- El creador pidió el cambio («Sí, cámbiala»). Misma canción, duración y volumen; cambian el tiempo de entrada y la afinación de los instrumentos.
- Evidencia: `work/claude-aud-integrar/exportar6.py`; el archivo anterior se guarda en `work/claude-aud-integrar/anterior/`.

## 2026-12-29 · ESTUDIO-01: ambiente de la plaza con grabaciones reales, para escuchar (Claude coordinador)

- El creador aprobó «Nochebuena en el portal» corregida y la tercera versión de la parecida al mp3 («ambas ya me gustan»). Siguen fuera del juego hasta que diga dónde van.
- Autorizó bajar 14 sonidos CC0 de Freesound. Se usan siete: 729396 y 588401 (fogata), 344966, 474342 y 411911 (pájaros), 751473 (hojas) y 437337 (campanitas). Los otros siete se descartan por chillones, por ruido de fondo o por no hacer falta.
- Bucle de 120 s a −29 LUFS, 3 dB más bajo que el de hoy. Sin el zumbido grave de la fogata, y con el viento solo en ráfagas, para que no parezca mar. Fuera del juego.
- Evidencia: `work/claude-aud-estudio/plaza_ambiente.html`, `ambiente_real.py`.

## 2026-12-29 · ESTUDIO-01: canción nueva en las peleas de la isla de Navidad (Claude coordinador)

- **En el juego.** La canción navideña nueva, todavía sin nombre, suena al pelear en la isla («si en las peleas»). Al acabar la pelea, «Nochebuena en el portal» sigue donde iba. En los pisos de mazmorra no cambia nada.
- **«Nochebuena en el portal», segunda corrección, fuera del juego.** El creador seguía oyendo notas desfasadas: los instrumentos de arco y viento tardaban entre 40 y 300 ms en oírse, y el contrabajo estaba hasta 35 centésimas bajo. Cada nota se adelanta lo que tarda (máximo 140 ms) y se corrige la afinación.
- **Parecida al mp3, tercera versión, fuera del juego.** Sigue las fases de volumen y densidad de la referencia, sin el limitador que distorsionaba. Melodía, acordes y figuras propios: la coincidencia de acordes compás a compás es 0,07 sobre 1.
- **Ambiente de la plaza.** Los sonidos sintéticos no gustaron («muy roboticos»). Hay lista de grabaciones reales CC0 de Freesound; no se ha bajado ninguna.
- Evidencia: `work/claude-aud-estudio/navidad_ajustes2.html`, `work/claude-aud-integrar/qa/musica5.js`.

## 2026-12-29 · ESTUDIO-01: ajustes de la isla de Navidad, para escuchar (Claude coordinador)

- Al creador le gusta la canción navideña nueva; falta que diga dónde va. Pidió tres ajustes, hechos y todavía fuera del juego.
- **«Nochebuena en el portal».** La corrección de afinación de la campanita alargaba su pista un 0,8 % y la atrasaba hasta casi un segundo al final. La campana grande sonaba unas 17 centésimas de semitono alta. Ahora la campanita queda a menos de 1 ms de la rejilla y la campana a 1,2 ms; las demás voces no cambian.
- **Ambiente de la plaza.** Rehecho sin el ruido que sonaba a mar: fogata, pájaros, hojas y campanitas, todo sintetizado, 90 s en bucle y 3 dB más bajo.
- **Parecida al mp3.** Rehecha con un análisis por capas: textura del punteo, registros, densidad, volumen por tramos y entradas. Acordes y notas propios: la coincidencia de acordes compás a compás con la referencia es 0,06 sobre 1.
- Evidencia: `work/claude-aud-estudio/navidad_ajustes.html`.

## 2026-12-29 · ESTUDIO-01: versión parecida al mp3 navideño del creador (Claude coordinador)

- Hecha a petición suya, 2:56 en bucle. De la referencia se midieron tono menor, velocidad, duración, entrada de cada familia de instrumentos y curva de volumen; melodía, acordes y tonalidad son propios. Fuera del juego.
- La isla de Navidad tiene una sola canción, «Nochebuena en el portal», que suena también al pelear, más el ambiente de la plaza. El creador decidirá dónde va la nueva. La canción aparte queda guardada.
- Evidencia: `work/claude-aud-estudio/isla_de_navidad.html`.

## 2026-12-29 · ESTUDIO-01: paleta navideña aprobada y canción nueva completa (Claude coordinador)

- El creador aprobó la versión navideña de la portada, la canción aparte, la muestra navideña y los 16 instrumentos de la paleta.
- La portada no cambia: se sortea entre «El Istmo despierta» y «Tambores del recuerdo», como dijo.
- La canción navideña nueva está completa (2:01, en bucle), con las notas de la muestra y una parte nueva. Fuera del juego hasta que la escuche y diga su sitio. Evidencia: `work/claude-aud-estudio/navidad_nueva_completa.html`.

## 2026-12-29 · ESTUDIO-01: cuatro canciones aprobadas en el juego y paleta navideña (Claude coordinador)

- **En el juego.** El creador marcó «Ponla» en «El Istmo despierta» (portada), «Redes al sol» (Muelle de Iguanera), «Polvo y sombrero» (Los Santos) y «Café y neblina» (Tierras Altas). Sustituyen a las anteriores con el mismo nombre y volumen. Tierras Altas aún no tiene áreas en el mapa. «Café y neblina» ya no lleva coro.
- **Paleta navideña.** De la canción que mandó se midió qué instrumentos suenan y cuándo entran, sin copiar notas ni audio. Hay 16 equivalentes propios, sueltos para que elija, y una canción nueva en muestra hecha con ellos, a 126 por minuto.
- **Completas sin sitio.** La versión navideña de la portada y la canción aparte están completas y en bucle, fuera del juego: falta que el creador diga dónde suenan y cómo se llama la segunda.
- **Regla nueva del creador.** Variar la velocidad y buscar canciones que inviten a bailar o a tararear.
- Medido y probado en Electron; sin comprobar en Windows. Evidencia: `work/claude-aud-estudio/paleta_navidad_y_completas.html`, `work/claude-aud-integrar/qa/`.

## 2026-12-29 · CDX-ENE-02: jaguar nuevo de Codex en el juego (Claude coordinador)

- **Modelo.** Torso y patas en una sola superficie; antes las patas flotaban. Mismo esqueleto y clips. De 1.048 a 4.750 triángulos.
- **Color.** El juego multiplica el tinte por el pelaje pintado y salía rojo oscuro. Paletas corregidas en `data/assets.json`: Jaguar Friolento del Barú, dorado; Tigrillo de Ceniza, gris con brasas.
- **Pruebas.** 7.813 en verde y tipos limpios. Visto en Electron en reposo: `work/claude-lote29/qa/shots/jag.jpg`; los cinco clips, en la hoja de Codex `work/codex-cdxene02/jaguar/jaguar-antes-despues.jpg`.

## 2026-12-29 · Aspecto de las mazmorras aprobado (creador)

- El creador aprueba el aspecto de MAZ-DISENO-01 y 02 («Sí, me gusta»). El tamaño de los jefes sigue como `PROPUESTA`. Solo cambian documentos.

## 2026-12-29 · REVISION-10: fichas y muerte en inglés (Claude coordinador)

- **Fichas de hechizos.** En inglés, 98 formas de línea seguían en español («Rango 6/6», «Escudo de 2760 durante 12 s», «Cono de 6.5 m»). La causa principal: las frases traducidas no se reconocían con mayúscula inicial ni con sangría. Corregido en `src/i18n.ts` y completado en `src/i18nPatterns.ts`.
- **Trago de pulso.** Su ficha decía «Al usar:» y nada más, también en español. Ahora: «Al usar: recupera 35 de pulso». La cifra sale de `data/rpg/energy.json`, no cambia.
- **Muerte.** El título decía «piso 13» y el aviso «Sin pulso» salía en español.
- **Botones dorados.** Con el foco del teclado, el rótulo salía blanco sobre dorado y no se leía; pasaba en toda ventana que enfoca su botón principal al abrirse. Ahora conserva la tinta oscura.
- **Ventana de muerte.** El título ya no se corta y el nombre de la piedra se traduce.
- **Chat en inglés.** Los avisos del juego se traducen también en el chat; antes, solo en el cartel. Lo que escribe el jugador ya no se traduce nunca.
- Prueba nueva: genera las fichas de todos los hechizos y objetos en inglés y falla si queda español. En Electron: `work/claude-lote29/qa/shots/t-1.jpg`, `t-3.jpg`, `mt-1.jpg`.
- **Neblina de la frontera, medida en Mac:** 8,38 ms por fotograma con ella y sin ella. En Windows no está medida.

## 2026-12-29 · MAZ-DISENO-02: rincones feos de las mazmorras (Claude coordinador)

- **Muebles.** Estaban de cara a la pared; ahora miran a la sala. La madera sale menos naranja.
- **Muros.** Bosque, pantano y otros temas tenían una ranura negra al pie: las paredes con raíces o tuberías quedaban 20 cm hundidas. Ahora todas van alineadas y lo casi negro sube a piedra en sombra.
- **Nichos de la cripta.** Eran rectángulos negros; ahora llevan una lápida con cruz.
- **Cantos de los muros.** Salían azul marino; ahora son de piedra.
- **Escaleras altas.** Se distinguen los peldaños y el arco, que antes eran casi un hueco negro.
- Los GLB de Codex no se tocan: se corrige al leerlos (`src/render/dungeonKitTouch.ts`) y al montarlos (`dungeonKit.ts`, `dungeonView.ts`). El barril bajo deja de usarse; sigue en el modelo.
- Dos pruebas nuevas en `tests/render/dungeonKit.test.ts`; la de rompibles nombra ahora dos variantes de barril en vez de tres. Fotos en Electron: `work/claude-lote29/qa/shots/es5.jpg`, `es6.jpg`, `mu.jpg`.

## 2026-12-29 · LIMITES-01: neblina en la frontera y partidas guardadas dentro de una mazmorra (Claude coordinador)

- **Frontera.** Un banco de neblina espesa tapa Costa Rica y Colombia, donde no se puede entrar (`src/world/limitFog.ts`, `render/limitFogView.ts`). Las costas quedan igual: ahí el límite es el mar.
- **Cargar dentro de un piso.** Las puertas que habías abierto volvían cerradas y no se podían abrir, los cofres vacíos parecían llenos y las vasijas rotas, enteras. Ahora vuelven como las dejaste.
- **Cofre del jefe.** Si no lo abrías antes de guardar o de cambiar de piso, se perdía. Ahora espera donde cayó el jefe.
- **Cambiar de partida** sin cerrar el juego ya no hereda los cofres y las puertas de la otra.
- **Barra del jefe.** Al Sacristán lo llamaba «Matriarca del Hilo Roto», con tres fases que eran solo un letrero, resto de un prototipo. Ahora dice su nombre y su nivel. Además tapaba el título de las ventanas; ya queda debajo.
- **Misiones.** Ocho objetivos de jefe decían solo el nombre («Papá Nico»). Ahora: «Vence a Papá Nico». La prueba del sato grande buscaba el objetivo por su texto; solo cambia esa frase.
- **Rendimiento de las mazmorras nuevas (Mac).** En la sala del jefe de los pisos 1, 10, 15 y 25: 8,4 a 8,9 ms por fotograma. La neblina y los dibujos no lo cambian. El banco de la frontera no está medido, ni nada de esto en Windows.
- Dos tareas de Blender para Codex: CDX-JEFE-01 (cinco jefes con modelo prestado) y CDX-ARENA-01 (piezas de escenario).
- Pruebas nuevas: `tests/world/limitFog.test.ts`, `tests/world/guardado01_piso.test.ts`. En Electron, guardando y cargando de verdad: `work/claude-lote29/qa/shots/bordes.jpg`, `gu.jpg`, `v3.jpg`.

## 2026-12-29 · MAZ-DISENO-01: mazmorras con diseño, jefes grandes y arena propia (Claude coordinador)

Pedido del creador del 2026-12-28.

- **Pisos.** Siete formas de sala, seis patrones de losa, dibujos embutidos gastados por el uso, cenefas y manchas (`src/world/dungeonShapes.ts`, `dungeonFloorArt.ts`).
- **Muros.** Las esquinas se curvan o van en diagonal doblando las piezas de Codex (`dungeonContour.ts`, `render/dungeonWalls.ts`). Se choca con lo que se ve. Los pilares llevan capitel.
- **Neblina.** Todo lo que no es suelo queda bajo una niebla espesa que se mueve (`render/dungeonFog.ts`).
- **Jefes.** Entre 1,4 y 2,6 veces más grandes, con arena propia por jefe: forma, dibujo y colores. La bajada va al fondo y el vecino de salida espera junto al muro. Tamaños y radios son `PROPUESTA`; vida, daño y nivel no cambian.
- **Colores.** El Cangrejo Abuelo, el Cangrejo Machetero y cinco jefes hondos dejan de ser de un solo tono.
- La prueba «todas las salas quedan unidas» mira ahora solo las baldosas de suelo: las salas ya no son rectángulos llenos. Pruebas nuevas: `tests/world/maz_diseno01.test.ts`.
- Seis tareas de iconos para Codex: CDX-ICO-10…15.
- Fotos en Electron: `work/claude-lote29/qa/shots/arte5.jpg` a `arte9.jpg`.

## 2026-12-28 · ESTUDIO-01: fuera las nueve canciones viejas (Claude coordinador)

- El creador pidió «reemplazar urgentemente las obsoletas». Cambian la portada, Villa Raspadura, el Muelle de Iguanera, Los Santos, Tierras Altas, Darién y las tres normales de la mazmorra. Todas son composiciones nuevas, completas y en bucle.
- **Portada.** Tiene dos canciones, «El Istmo despierta» y «Tambores del recuerdo»; se sortea una cada vez que se abre.
- **Aprobadas:** las cuatro de Darién y la mazmorra, completas, y las dos portadas, en muestra. **Provisionales:** «Café y neblina» (Tierras Altas), marcada «Ajustar», y las tres de melodía nueva (Villa Raspadura, Muelle y Los Santos), que el creador aún no ha escuchado.
- Tierras Altas y Darién todavía no tienen áreas en el mapa, así que aún no se oyen jugando. El coro, con crédito en Opciones › Sonido, suena también en las portadas, Tierras Altas, Darién y «Donde no llega la luz».
- Prueba nueva: el sorteo de la portada, en `estudio01_ancon`. Sin comprobar en Windows. Evidencia: `work/claude-aud-estudio/`, `work/claude-aud-integrar/qa/`.

## 2026-12-28 · REVISION-09: ovillo que se perdía, avisos en inglés y textos de objetos (Claude coordinador)

- **Ovillo de regreso.** Al aire libre se gastaba sin hacer nada. Ahora avisa «Solo sirve dentro de una mazmorra» y se queda en la mochila.
- **Inglés.** Los avisos que nacen en las reglas (58 fijos y 9 con nombres o números) salían en español: `scripts/i18nUi.mjs` no mira `src/rpg`, `src/sim` ni `src/scenes`. Tienen traducción y una prueba que lo vigila (`tests/ui/i18nAvisos.test.ts`).
- **Objetos.** Cuatro frases repetidas en 98 piezas concordaban mal («Espada… Forjado») o no pegaban («Arco… protege lo necesario»). «Verdin» lleva tilde y el Tónico de recurso ya nombra la puntería. Solo textos; el generador `generateGearMatrix.mjs` queda igual que los datos.
- Los 45 estados se compararon con sus datos: ninguno se contradice.

## 2026-12-28 · REVISION-08: textos contra datos, minimapa y bocas de Navidad (Claude coordinador)

- **Bocas de Navidad.** Entre el arco y su fondo negro quedaba un hueco: se veía el paisaje y el clic pasaba de largo. El fondo entra ahora en el arco.
- **Minimapa (MAPA-04).** Las huellas de enemigos que se pisan se dibujan como una sola con su número. Los jefes siguen aparte y la ficha al pasar el ratón sigue siendo la de cada enemigo.
- **Misiones.** Se compararon los textos de las 55 con sus datos. «Satos en el muelle» mandaba al sur y los satos están al sureste del campamento: corregido en español e inglés.
- **Hechizos.** Se compararon las 108 descripciones con sus efectos. «Helada del surco» y «Ariete de magma» decían «Carga», pero son golpes en línea que no mueven al héroe, como dice la tabla de diseño; «Costra de salitre» no decía a qué resiste. Solo cambian textos.
- Evidencia: `work/claude-lote29/qa/shots/bs.jpg` (bocas) y `mm.jpg` (minimapa). Sin comprobar en Windows.

## 2026-12-28 · CDX-NAV-03, CDX-PNJ-01 y CDX-PJ-07 en el juego (Claude)

- La isla de Navidad usa los doce bichos propios de Codex y tres bocas de mazmorra distintas. En juego se subió el tamaño del Sapito (×1,5) y del Rey de Barro (×1,3), que de lejos no se leían.
- Ocho vecinos de Villa Raspadura llevan modelo propio (`assets/models/vecinos/`).
- Los seis héroes estrenan reposo, marcha y carrera. Caminan por debajo de 2,0 m/s y corren desde 2,26; la mano de la cuerda del arco va suelta salvo al disparar.
- La prueba de locomoción fijaba que a 3 m/s se camina; ahora fija 1,7 y 2,17 andando y 3 corriendo.
- El trompo y el venado de hielo no se colocaron: serían enemigos nuevos y los decide el creador.
- Evidencia en Electron: `work/claude-lote29/qa/shots/` (`nb.jpg`, `nc.jpg`, `ne.jpg`, `nf.jpg`). Berto Candado, en la cripta, no se fotografió. Sin comprobar en Windows.

## 2026-12-28 · REVISION-07: hechizos que no hacían lo que dicen, tienda y mapa (Claude coordinador)

- **Mina de brasa.** El texto y la tabla de diseño dicen que es una trampa a 6 m, pero golpeaba a los pies del Vanguardia. Ahora se deja en el suelo, espera hasta 30 s (como las otras dos trampas) y revienta cuando un enemigo la pisa. Su daño, coste y enfriamiento no cambian. La prueba que fijaba el golpe a los pies se reescribió con la regla de la tabla.
- **Humareda y Horno de mangle.** La Humareda se podía dejar a cualquier distancia y el Horno estallaba encima de quien lo lanzaba. Los dos caen ahora donde se apunta, a 8 m y a 12 m como dice la tabla. Ninguna zona de hechizo queda más allá de su alcance (`zonePoint`, en `world.ts`).
- **Fichas.** Los conos y líneas que salen del lanzador ya no anuncian un «Alcance» que no tienen. Seis descripciones corregidas en español e inglés: Lanza glacial, Raíces del telar, Velo nulo, Flecha de anguila, Flecha de brea y Estuario helado. El daño de la mina sigue saliendo en su ficha.
- **Tienda, banco y mochila.** Elegir un filtro ya no vacía los demás. Los conjuntos van en orden alfabético y, si no queda nada, lo dice.
- **Mapa.** Los nombres ya no se montan sobre los iconos; si no caben, se quedan las zonas y las misiones.
- **Pelea.** El nivel del enemigo no se parte en dos líneas y la pista «Equípate» no sale en combate.
- Evidencia: `work/claude-lote29/qa/shots/mi.jpg` (mina, humareda y horno), `ts.jpg` (tienda), `mpg.jpg` (mapa) y `ti.jpg` (pelea). El banco solo se comprobó con pruebas. Sin comprobar en Windows.

## 2026-12-28 · REVISION-06: de dónde sale cada objeto y pelea con Papá Nico (Claude coordinador)

- **Compendio (COMPENDIO-02).** Cada objeto dice cómo se consigue: se recoge, se fabrica, se pesca, sale de un cofre o lo da una misión. Si no hay forma, dice «Todavía no se consigue en el mundo.». Las seis monturas de prueba y el «Buhonero de pruebas» ya no salen.
- **Papá Nico.** Se peleó en Electron, con el Cazador a nivel 200 sin armadura y curándolo desde la prueba. El jefe avisa sus golpes, cae, cumple la misión y da su cofre.
- **Zonas de hechizo.** En las mazmorras se dibujaban también sobre el negro de fuera de la sala. Una tapa invisible (`buildVoidMask`, en `dungeonView.ts`) las corta en el muro.
- **Experiencia.** Al nivel máximo ya no se anuncia XP que no se gana, ni en el chat ni en el resumen del botín.
- **Sin tocar:** las quemaduras de los monstruos de nivel alto hacen 3 de daño junto a golpes de 500 a 1800, porque su cifra no crece con el nivel. Va a `ACCIONES_CREADOR.md`.
- Evidencia: `work/claude-lote29/qa/shots/objs.jpg` (Compendio), `jefe.jpg` y `jefe2.jpg` (pelea), `vacio.jpg` (zonas y resumen). Sin comprobar en Windows.

## 2026-12-28 · ESTUDIO-01: las cinco canciones ajustadas (Claude coordinador)

- **Choque en la plaza**, más lenta, más grave y 2 dB más baja («va demasiado rápido, sonidos muy fuertes y chillona»). **Raíces de la cripta** y **Donde no llega la luz**, rápidas, con melodía nueva, una parte de violín y un respiro de marimba.
- **Cerro Ancón** estrena dos canciones, «Niebla en el cerro» y «La Tulivieja baila». Al llegar se sortea una; una pelea o una salida de menos de dos minutos no la cambian. La zona todavía no tiene áreas en el mapa, así que aún no se oyen jugando.
- El creador aprobó las muestras y marcó «Ponlas» en las cinco completas. El coro, con crédito en Opciones › Sonido, suena ahora también en «Donde no llega la luz» rápida y «Niebla en el cerro».
- Prueba nueva: `estudio01_ancon`. Sin comprobar en Windows. Evidencia: `work/claude-aud-estudio/canciones_completas.html`, `work/claude-aud-integrar/`.

## 2026-12-28 · REVISION-05: una misión de principio a fin, tienda e inglés (Claude coordinador)

- **Misión completa.** «La parranda que no se acaba» (isla de Navidad) se jugó en Electron hasta la entrega: cuenta las bajas, avisa al terminar y paga la recompensa. Para no tardar, a los enemigos se les bajó la vida solo en la prueba. «Entregar» sale ahora la primera del diálogo; antes iba detrás de la charla, y con más de cinco opciones quedaba escondida tras «Ver más».
- **Banco de Villa Raspadura.** Su techo tapaba al boticario y a quien se le acercaba. Ahora se abre un hueco sobre el personaje, como en las demás casas.
- **Cifras.** Monedas y experiencia llevan separador en el botín, el chat, la mochila, la tienda y la barra. «1 moneda» y «1 brizna» en singular; las pociones sin espera ya no dicen «espera 0 s»; las nubes que desorientan ya no terminan en «cada 1 s:».
- **Inglés (I18N-FRASES-01).** Unas 90 frases con cifras o nombres dentro (avisos, compras, efectos, partidas) salían en español. Están en `src/i18nPatterns.ts`, y una prueba exige que ningún efecto de hechizo se quede sin traducir.
- El aviso del tiempo ya no sale en la portada.
- Evidencia: `work/claude-lote29/qa/shots/q.jpg` (misión), `ingles.jpg` (techo del banco, opciones y tienda en inglés). Sin comprobar en Windows.

## 2026-12-28 · REVISION-04: Compendio, mochila y nombres de cerca (Claude coordinador)

- **Compendio (COMPENDIO-01).** 53 criaturas decían «no aparece en ninguna zona». Ahora la ficha nombra la mazmorra, el rincón de la isla, la misión o quien la invoca. Las filas habían perdido su estilo y no se veía cuál estaba elegida: `h()` borraba las clases de la etiqueta cuando también se le pasaba `class`. Clima en español, zonas seguras sin «0–0», nombres repetidos distinguidos por su zona, y el nivel de la lista coincide con el de la ficha.
- **Tres jefes sin sitio.** Gallote Rey, Tigrillo de Ceniza y Comejenal Mayor están hechos pero no salen en ningún lado; su ficha dice «Todavía no anda por el mundo». Ponerlos lo decide el creador.
- **Mochila.** Al abrirla por primera vez el personaje salía 1,2 s con los brazos en cruz. Ahora aparece cuando ya tiene su pose.
- **Nombres de cerca.** A menos de 11 m de la cámara los rótulos de vecinos y criaturas dejan de crecer (`nearShrink`).
- **Oficios.** El nivel ya no se parte en dos líneas.
- Misiones: todas las de matar tienen sus criaturas en el mundo o las traen ellas mismas.
- Evidencia: `work/claude-lote29/qa/shots/d.jpg`, `c4.jpg` (Compendio), `ce.jpg` (nombres, con el tope en 8 m), `l4.jpg` (Oficios y diario) y `mof.jpg` (mochila). Sin comprobar en Windows.

## 2026-12-28 · REVISION-03: oficios con herramienta y color de la imagen (Claude coordinador)

- **Oficios (CDX-ANIM-OFI-01).** Los cinco bucles de Codex están en los seis héroes (`assets/models/heroes_vroid/`) y las cuatro herramientas en `herramientas_oficio.glb`. Al trabajar, el héroe guarda el arma y toma pico, hacha, hoz o caña; al parar, moverse, lanzar o caer, el arma vuelve. El clip va en bucle sin asomar el reposo entre golpes, y el sedal sale de la punta de la caña (antes, de un punto sobre la cabeza).
- **Color (REVELADO-01).** Con el estilo «pintura», que es el de serie, el revelado de color se aplica dos veces: en los materiales y en el pase de pintura. Por eso la tierra sale naranja y las noches tan oscuras. Ese aspecto lo aprobó el creador, así que sigue de serie. En Opciones › Desarrollo hay un selector para probar «Limpio», que lo aplica una vez.
- **Criaturas.** Las patas del jaguar y la pinza del cangrejo están separadas en el propio modelo, y tiburón, calamar, ostra y tití son un perro teñido: encargo CDX-ENE-02.
- **Rótulos (ROTULOS-03).** El nombre de un vecino cercano tapaba el de otro más lejano, porque el reparto comparaba metros sin contar la distancia a la cámara. Ahora se compara lo que ocupan en pantalla. Tampoco quedan bajo la barra de arriba: si uno no cabe encima, baja el de abajo.
- **Hechizos.** Se cruzaron las 108 descripciones con sus efectos. Se completan tres textos: Furia volcánica no decía que quema, las púas de mangle no decían que apartan y el golpe de escarcha en cono hablaba de un solo objetivo. Las cifras no cambian.
- Las herramientas de oficio tienen generador y validador (`scripts/blender/herramientas_oficio.py`, `validar_herramientas_oficio.py`).
- Misiones: se cruzaron cantidades, textos y niveles de todas; no hubo que cambiar nada.
- Evidencia: `work/claude-lote29/qa/shots/ofi.jpg`, `oz.jpg` y `pe.jpg` (oficios, con el Cazador), `rev.jpg` (color: izquierda Intenso, derecha Limpio) y `cri.jpg` (criaturas). Los seis héroes se miraron en Electron minando o talando (`fe.jpg` y `fef.jpg`); cosechar y pescar, solo con el Cazador. Rótulos: `rb-antes.jpg` y `rb.jpg`, con vecinos, y `re.jpg` con criaturas. Sin comprobar en Windows.

## 2026-12-28 · REVISION-02: mapa sin cuadrado negro y textos de objetos (Claude coordinador)

Segunda pasada del mismo encargo.

- **Mapa y minimapa (MAPA-NIEBLA-01).** Lo no explorado de Villa Raspadura salía como un cuadrado negro, mientras el resto del mundo se veía claro. Ahora es un velo que deja ver caminos y relieve y se apaga en los bordes (`fogAlpha`), y el terreno del pueblo se funde con el de alrededor. En el mapa grande los nombres van por encima de los iconos.
- **Objetos.** 86 piezas mostraban al jugador notas de diseño («Pieza trielemental de cierre de la progresión 1-200»), y en inglés salían medio en español. Tienen texto propio, provisional, en `scripts/balance/setFlavor.mjs`; los generadores lo usan. Las cifras no cambian. Dos piezas que se llamaban igual que otras son ahora «Guanteletes de Bocas del Vendaval» y «Botas blindadas de Mareas Altas».
- **Reacciones.** «Atonido» pasa a «Aturdido», y Helada dura ya no dice «Placado», que es otro estado.
- Pruebas nuevas: `revision01_textosObjetos` y un caso en `mapLogic`. Evidencia: `work/claude-lote29/qa/shots/mapaz.jpg` (antes: `mapa-1.jpg`). Los textos de objetos solo tienen prueba automática. Sin comprobar en Windows.

## 2026-12-28 · REVISION-01: hechizos, interfaz y misiones (Claude coordinador)

Encargo del creador: «revisa como vamos detecta bugs en incongruencias en hechizos interfaz y misiones».

- **Hechizos (HZ-NOM-01).** Cada criatura nombra sus propios hechizos: un duende tira piedras y ya no «flechas», y los secuaces que no son de fuego enfrían, mojan, dan estática o cansan en vez de quemar. Eso último cambia el efecto, no el daño, la forma ni los tiempos. Nombres provisionales.
- **Misiones.** Leídas las 55 contra sus coordenadas. Rumbos al revés en Villa Raspadura (el Charco de la Garza está al noroeste y los satos al suroeste), en la isla y en la cueva de hielo; Nena hablaba de sí misma como si fuera otra; Estrella decía entregar algo que no daba; y frases de España pasadas a español de aquí.
- **Respuestas (MIS-RESPUESTAS-01).** Un vecino al que te mandan a preguntar contesta sobre la misión (`reply` del objetivo «talk»): Nieves y Odila hablan de la vela, y el recado de Tito se cumple hablando con él, no pasando cerca. Seis frases nuevas, `PROPUESTA`.
- **Rótulos (ROTULOS-02).** Los nombres de vecinos y criaturas que se pisaban ahora se apartan, y el fondo del cartel mide lo que el texto (`src/render/labelStack.ts`).
- **Ropa (ROPA-VECINOS-01).** Camisa y pantalón de colores distintos por vecino; la guardia lleva uniforme y el cura va de negro. Antes parecían monos de un solo color.
- **Codex integrado.** 24 iconos del mapa (CDX-MAPA-ICONOS-01) y caimán, garza, pecarí y jabalí (CDX-ENE-01).
- **Descripciones de hechizos.** Cruzadas las 108 con sus efectos y corregidas nueve: Golpe aturdidor no aturde, deja embotado; las tres nubes no ocultan, desorientan; Paso de relámpago hablaba de «casillas»; y a cuatro les faltaba decir que queman o frenan. Los efectos no cambian.
- **Interfaz.** En el chat, el nivel ya no sale pegado al nombre; la hierba y las palmas no tapan el nombre de las criaturas; la moneda del mercader tiene relieve; y el aguacero ya no oscurece más la noche. La noche en campo abierto sigue muy oscura: decide el creador.
- **Pruebas ajustadas por los textos nuevos:** `enemySpells`, `mun01_npcDialogueI18n`, `mundoClima` y `reb02d_duendes`; las dos últimas siguen exigiendo las mismas cifras, forma y tiempos heredados, sin comparar nombre, elemento ni estado.
- Evidencia: `work/claude-lote29/qa/shots/` (`ic.jpg`, `ro.jpg`, `mr.jpg`, `nl34.jpg`). Las respuestas nuevas de los vecinos solo tienen prueba automática. Sin comprobar en Windows.

## 2026-12-28 · ISLA-NAV-01: isla de Navidad con cuatro zonas (Claude coordinador)

- **Isla.** Pasa a 500 × 400 m. El pueblo de antes sigue igual y a su alrededor hay cuatro zonas: Pueblo de los duendes (50), Bosque de los adornos (100), Salón de los espejos helados (150) y Cumbre de la parranda (200). El suelo va pintado en una sola imagen, con caminos de borde roto.
- **Mazmorras.** Cuatro de 10 pisos, con familia propia y jefe al fondo. En el último piso un vecino ofrece volver a la entrada (la idea es del creador; textos propios).
- **Criaturas.** Diecisiete modelos hechos con `scripts/blender/navidad_familias.py`. Los niveles de enemigo llegan ahora hasta 200.
- **Mapa.** La isla no aparece en el mapa de Panamá hasta pisarla.
- **De paso.** El minimapa de interiores se ve más cerca y descubre 9 m; el vacío tras los muros ya no se enciende con las antorchas; «niv. 50» en vez de «niv. 50–50»; miles separados en las recompensas.
- **Pruebas ajustadas por la isla nueva:** recuentos de criaturas y piezas, y la lista de tiradores con golpe de cerca. En `jl409` quedan como excepción los niveles 145–200, porque no existe equipo de ese nivel. En `v2Product` el tope de 5.600 de vida sigue para todos salvo cinco criaturas de la isla, y ahora además se mide la vida por nivel en todas.
- **Visto en Electron:** las cuatro zonas, piso 1 y piso 10 de las cuatro mazmorras, entrar hablando con un guía, aceptar su misión y salir con el vecino del taller. Sin comprobar: vencer a un jefe peleando, completar una misión entera y Windows. Evidencia: `work/claude-lote29/qa/shots/` (`maz2.jpg`, `sal4.jpg`, `gui.jpg`, `bic.jpg`).

## 2026-12-28 · HZ-ENE-01: hechizos enemigos por criatura (Claude coordinador)

Los cuatro estilos que aprobó el creador, repartidos entre las 97 criaturas; sello y emisor son los más usados. Visto en Electron con ocho criaturas y con círculo, cono, línea y estrella (`work/claude-lote29/qa/shots/hz2.jpg`, `hz3.jpg`). Las misiones de la iglesia y el castillo dan muy poca XP (8–20) porque las secundarias ya rozaban el tope del 25 % hasta el nivel 10; el premio está en monedas y pociones.

## 2026-12-28 · INTERIORES-01: iglesia y castillo por dentro (Claude coordinador)

- **Iglesia.** Se entra por la puerta que da al camino: nave con bancos, retablo con tres santos de barro, púlpito, confesionario, vidrieras y velas de ofrenda. Dentro, el cura, la sacristana y una vecina.
- **Castillo.** El salón crece y gana cocina, cuartel, biblioteca y sala del consejo, con sus puertas, muebles y cinco personas.
- **Siete misiones**, en dos cadenas: «La puerta que no se cierra» y «Las llaves del castillo». Nombres, textos y recompensas son `PROPUESTA`. Desde la calle, el mapa señala la puerta del edificio donde vive cada quien.
- **Luz de interior** más cálida en todas las casas y el banco: los rincones salían morados.
- **Pruebas ajustadas:** la del estrado usa las medidas de la sala nueva y la de vecinos en la calle deja fuera a los que viven dentro.
- Sin comprobar en Windows. Evidencia: `work/claude-lote29/qa/shots/int4.jpg`, `tests/world/interiores01_villa.test.ts`.

## 2026-12-28 · PASTO-BLOQUES-02, MARCOS-04, VENTANAS-01, AJUSTES-01 y DANO-02: pasto, ventanas, ajustes y daños (Claude coordinador)

- **Pasto.** Villa Raspadura usa los bloques de césped de Codex en vez de las matas sueltas.
- **Ventanas.** Los marcos quedan pegados a su ventana (antes dejaban un hueco). Cuatro marcos nuevos (barro, coral, orquídea, espejos), once texturas para las zonas lisas, texturas propias para la cabecera y cuatro acabados de botón. La textura solo aclara y oscurece: el color sigue siendo el del tema. Por defecto, lino en la ventana y mola en la cabecera; todo se cambia o se quita en Opciones › Desarrollo.
- **Ajustes.** Pestañas de lo más usado a lo menos usado (Juego, Gráficos, Sonido, Controles, Interfaz, Desarrollo), botón para callar cada canal con un clic sin perder su nivel, y un índice en Desarrollo.
- **Daños.** Siete acabados 3D, con fondo, inclinación, giro y tumbado a elegir; cinco avisos de crítico nuevos, seis formas de entrar, chispas y seis sonidos. Lo anterior sigue estando y sigue siendo lo que viene por defecto; lo único nuevo encendido son las chispas. La muestra enseña ahora criaturas y héroes del juego.
- **Prueba actualizada:** `audio.test.ts` cuenta 37 sonidos propios en vez de 31, por los seis nuevos.
- Sin comprobar en Windows. Los sonidos nuevos no los ha oído nadie todavía. Evidencia: `work/claude-lote29/qa/shots/` (`d2`, `d3`, `z`, `aj_*`), `tests/ui/ajustes01_texturas_sonido.test.ts`.

## 2026-12-28 · ESTUDIO-01: catorce canciones con sonido de estudio (Claude coordinador)

- **Mismas canciones, mejor sonido.** Pedasol, Punta Venada, Cambutal, Fonda del camino, Herrera, Iguanera, Chame, islas, pelea en el camino, guardián, «Oro de los hondos» rápida y los avisos de victoria, derrota y peligro: mismas notas, tocadas con instrumentos grabados y mezcla nueva. El creador las comparó con las anteriores y las marcó una por una.
- Conservan nombre de archivo y volumen. El guardián dura 3 s más y los avisos 0,7 s más, para que se apaguen solos.
- **Crédito obligatorio** del coro de «Oro de los hondos» rápida, en Opciones › Sonido. Bancos y licencias en `PROCEDENCIA.md`.
- Pendiente: ajustar cuatro (Choque en la plaza, Ancón, Raíces de la cripta y Donde no llega la luz, rápidas). Las nueve que el creador quiere cambiar siguen como estaban.
- Sin comprobar en Windows. Evidencia: `work/claude-aud-estudio/musica_antes_y_despues.html`, `work/claude-aud-integrar/`.

## 2026-12-28 · CDX-INTEGRA-01: manos, carrera, armas, Diablica y once enemigos de Codex (Claude coordinador)

- **Manos.** Muñeca y palma soldadas en los seis héroes; dedos medidos para cada tipo de arma, relajados al andar sin arma y con postura propia al lanzar. Viven en `data/art/poses_manos.json`.
- **Correr y andar.** Animaciones nuevas y ritmo ajustado: en Electron el pie apoyado se desplaza a 0,47 m/s corriendo a 6, y a 0,09 m/s andando a 0,92.
- **Armas y Diablica Espeja.** 66 armas con el mismo punto de agarre, blusa y banda nuevas, y dos bastones a la vez (antes, una sola pieza para las dos manos).
- **Enemigos.** Cuatro comejenes, tres duendes, tres ranas y el sapo. Solo una rana tiene enemigo hoy (Sapito de cuerda); las otras tres piezas esperan uno.
- **Prueba corregida, `jl259_glbValidator`.** El contador de triángulos se saltaba las piezas guardadas en la posición 0 y por eso el Comejenal Mayor viejo (16.624) pasaba. Arreglado el contador, se añaden dos familias con tope propio, `jefes` (15.000) y `aspectos` (30.000), para tres modelos que ya estaban en el juego. El Comejenal Mayor nuevo tiene menos triángulos que el viejo.
- Pruebas nuevas: `cdxManos01_perfiles`. Sin comprobar en Windows; en Electron solo se ha visto con el Cazador. Evidencia: `work/claude-lote29/qa/shots/` (`cx`, `cz`, `mu`, `en`, `ed`, `co`).

## 2026-12-28 · WIN-02, MAPA-02 y MARCOS-03: pueblos más ligeros, mapa con información y marco solo donde toca (Claude coordinador)

- **Rendimiento.** Villa Raspadura, mismo encuadre, 1920 × 1080, en el Mac y en desarrollo: de 31–35 a 49–50 fps; CPU por cuadro de 28–30 a 19,5 ms; piezas dibujadas de 1.621 a 788. El gasto no era el mundo abierto en sí, sino las plantas y el pasto de alrededor repartidos en demasiadas piezas. También se ahorra en vecinos y peces lejanos y en el repaso de la barra de hechizos. **Sin medir en Windows.**
- **Mapa y minimapa.** Iconos más grandes con base oscura; zoom más amplio con botones en los dos, también en el mapa de Panamá, la Barriada, Navidad y los pisos de mazmorra. Al pasar el ratón sale una ficha: qué es, oficio o misión, distancia y rumbo. Los iconos simples están encargados a Codex (CDX-MAPA-ICONOS-01).
- **Marcos.** «Huaca» por defecto; quien ya eligió estilo lo conserva. El adorno queda en ventanas, conversación, barra de hechizos y avisos grandes, más fino y por fuera del contenido; minimapa, chat, misiones, fichas y pistas llevan un canto liso.
- **Arreglado:** el botón de la barra de objetos desaparecía al esconderla; la pista «Equípate» tapaba esa barra y el mapa grande; las ventanas que se estiran recortaban el marco y sacaban barras de desplazamiento falsas; entrar en la Barriada fallaba porque pedía un cocotero que ya no existe suelto.
- Evidencia: `work/claude-lote29/qa/shots/` (`h5`…`h8`, `map_*`).

## 2026-12-27 · MARCOS-02: seis estilos con relieve (Claude coordinador)

- **Seis estilos nuevos** que enmarcan por los cuatro lados ventanas, barra, minimapa, chat, tarjetas y avisos: filigrana, huaca, caoba, forja, nácar y nubes labradas. Se suman a los siete estilos y seis marcos que había; ninguno se quita y el valor por defecto sigue siendo «Nubes».
- **Avisos:** las alas se descubren desde el centro, el copete cae y un brillo recorre el marco; al cerrar se recogen.
- **Dibujos propios:** 24 imágenes (unos 0,8 MB) que hace `scripts/art/render_marcos.py` calculando volumen y luz. Registradas en `PROCEDENCIA.md`.
- La ventana de Opciones recortaba el marco por fuera; con estos estilos ya no.
- Sin comprobar en Windows. Evidencia: `work/claude-lote29/qa/shots/` (`M_hoja2`, `M_a`, `v2_ventanas`).

## 2026-12-27 · MARCOS-01 y CHAT-02: estilos para toda la interfaz y chat rehecho (Claude coordinador)

- **Siete estilos** (nubes, oro, mola, pollera, tembleque, sobria y lisa) que cambian a la vez ventanas, barra, minimapa, chat, misiones, tarjetas y pantalla de carga. Por defecto, «Nubes».
- **Seis marcos de aviso** (placa, nubes en espiral animadas, cinta, mola, tembleque y líneas), con muestra en vivo. Por defecto siguen al estilo de la interfaz.
- Los dos se eligen en Opciones › Desarrollo. El selector «Decoración» de Opciones › Interfaz desaparece y lo que tuviera guardado no se traslada.
- **Chat:** una fila de pestañas con dibujo y color por canal, canales nuevos Botín y Misiones, embudo para elegir qué sale en «Todo», aviso de mensajes sin leer y líneas iguales seguidas juntas («×3»). Arreglado: las líneas del registro perdían su canal al llegar al chat.
- Pruebas cambiadas porque cambió la regla, no para tapar fallos: filtros del chat (`ui12`, `chatLogic`), `chat01_gestosFuera` y `pn1_10_chatRegistro`. Nueva: `marcos01_estilos`.
- Dibujos hechos en código, sin archivos de asset. Sin comprobar en Windows. Evidencia: `work/claude-lote29/qa/shots/` (`S_estilos`, `S_marcos`, `S_fin`).

## 2026-12-27 · ROTULOS-01 y HZ-EFECTOS-01: avisos con marco y efectos que duran (Claude coordinador)

- **Avisos grandes** con placa oscura, canto de oro que se abre y brilla, emblema según el tipo y gema con el color de la zona. Sustituyen a la franja de patrones. La Plaza de la Navidad también se anuncia.
- **Barra del jefe** con el mismo canto, para el guardián de cualquier mazmorra y el jefe de campo; antes solo salía con la Matriarca. Arreglado: la ficha de combate la tapaba, porque la cola de arriba no la veía.
- **Repaso de los 108 hechizos:** Tajo sísmico nunca acumulaba (6 s de Carga con 6 s de enfriamiento) y la carga estática tampoco. Cifras en `docs/diseno/08_AJUSTES_RECURSO_Y_ENFRIAMIENTOS.md`; tres pruebas nuevas guardan la regla.
- La prueba que fijaba en 10 s la Carga de Flecha de caza pasa a 30 s, y `jl316` busca el marco en vez de la franja, por los cambios del creador.
- Sin comprobar en Windows. Evidencia: `work/claude-lote29/qa/shots/` (`rot*`, `hz-carga`).

## 2026-12-27 · NAV-VIDA-01: la isla de Navidad con familias, vecinos, misiones y mazmorras (Claude coordinador)

- **Tres rincones**, uno por familia, elegidas por el creador: juguetes del nacimiento al sur (niveles 5–6), diablicos de la pascua al oeste (10–12) y espíritus del frío al este (16–18). 22 bichos reaparecen cada 60 s.
- **Cuatro vecinos:** Melchora cuida el árbol; Gaspar, Baltasar y Estrella guardan cada rincón y abren su mazmorra.
- **Tres mazmorras de dos pisos**, con jefe: el nacimiento por dentro, la cueva de los regalos robados y la cueva de hielo. Al salir se vuelve a la isla, también si se guardó y cargó dentro.
- **Cadena de ocho misiones**, del árbol sin luces a la estrella que faltaba. Quien hace el resto del juego hasta el nivel 10 no sube más rápido por ellas: van aparte en la prueba de ritmo (REB-04), con menos del 5 % de la experiencia.
- El minimapa de la isla enseña caminos, casas, bocas, bichos y la misión. El rótulo ya no dice «zona segura».
- Arreglado al probar: un clic cualquiera en la isla podía atravesar las casas y mandar al personaje a una mazmorra a 140 m. Ahora la boca solo responde a menos de 30 m y la Piedra tiene prioridad.
- Pruebas ajustadas por el contenido nuevo (recuentos de textos, bichos, misiones, mazmorras y recompensas); ninguna se relajó.
- Límite: los bichos llevan cuerpos ya aprobados con otros colores. Los propios, más el trompo y el venado de hielo, están encargados a Codex (CDX-NAV-03). Sin comprobar en Windows.
- Evidencia: `work/claude-lote29/qa/shots/` (`nv-*`, `nq-*`, `nm-*`, `ng-*`).

## 2026-12-26 · ED-MAPAS: el editor (F12) rehecho para crear mapas desde cero (Claude coordinador)

- **Interfaz nueva** con iconos propios, fichas con miniatura de las piezas, lista de lo que hay en el mapa y guía de uso con F1.
- **Orientar piezas con teclas, como en Blender:** G mueve, R gira, S cambia el tamaño; X o Z fijan el eje y un número da el valor exacto. Mayús+D duplica y Supr borra.
- **Mapas propios:** se crean con nombre, medida y suelo; se pintan pasto, tierra, arena, nieve, losa y agua; se ponen casas, árboles, pasto, utilería, criaturas y personajes; P los prueba y Ctrl+S los guarda en `data/maps/propios/`. Los abiertos salen en la Piedra de Villa Raspadura.
- El mismo editor retoca el mundo exterior y las mazmorras, que ahora se ven con luz pareja mientras se editan.
- Los recorridos `editorWorldBuilder` (10/10) y `editorMazmorra` (16/16) de `scripts/qaElectron.mjs` cambian sus botones por los de la interfaz nueva; comprueban lo mismo. Sacaron dos fallos, ya corregidos: borrar con una copia a medias y duplicar en la mazmorra.
- Límites: suelo llano, personajes ya existentes, sin minimapa dentro. Sin comprobar en Windows.
- Evidencia: `work/claude-lote29/qa/shots/` (`n2-*` a `n5-*`), `qa/ew/` y `qa/em/`.

## 2026-12-26 · DANO-01: números de daño y aviso de crítico (Claude coordinador)

- Números nuevos con cinco letras libres (Lilita, Titan, Changa, Philosopher y Bangers, licencia OFL), cinco acabados y tres movimientos. De serie: Lilita, contorno fino, saltan a un lado.
- El aviso de crítico tiene cinco diseños y sigue saliendo solo sobre quien golpea. El número del crítico es la misma cifra, algo más grande y dorada.
- Opciones › Desarrollo enseña una muestra animada mientras se eligen letra, acabado, movimiento, tamaños, duración, contorno y ondas.
- `data/fx.json` no cambia. Quien tenía guardado el aspecto de serie anterior pasa al nuevo.
- La carpeta principal del repo iba seis entregas por detrás de GitHub: se puso al día y se conservaron las notas de Codex que tenía sin guardar. Desde hoy cada publicación la actualiza.
- Evidencia: `work/claude-lote29/qa/shots/dano/`. Sin comprobar en Windows.

## 2026-12-26 · PASTO-BLOQUES-01 y una sola Piedra en Villa Raspadura (Claude coordinador)

- Los bloques de pasto de 4 × 4 m de Codex cubren Villa Raspadura e Iguanera en lugar del pasto suelto. Cada mata se apoya en el terreno y se saltan senderos, casas, Piedras, charcas y arena. Se dibujan hasta 60 m del jugador y se sueltan al alejarse.
- Coste en el Mac: cerca de 1 ms por fotograma; de 84 a 107 fps. Obedece a la densidad de vegetación de Opciones. Sin comprobar en Windows.
- La Navidad ya no tiene Piedra en el pueblo: sale en la lista de la de Villa Raspadura. Ida y vuelta probadas con clics.
- Editor (F12): los tres bloques se colocan, se pisan y se guardan. El panel de abajo enseñaba en el mundo exterior piezas de mazmorra que ahí no hacían nada; ahora enseña las del mundo.
- Cambió la prueba de NAV-03 que pedía la segunda Piedra, por la regla nueva del creador.
- Evidencia: `work/claude-lote28/qa/shots/`.

## 2026-12-24 · Lo demás que entregó Codex, en el juego (Claude coordinador)

- Integrados CDX-VIEJO-06…12, CDX-MASC-03, CDX-PUL-01d, CDX-GRAMA-01, AGARRE-ARMAS-01a y CDX-NAV-02. Vistos en Electron: `work/claude-lote27/qa/shots/`.
- Al revisar los monstruos de la cripta se vio que los aspectos de los pisos hondos nunca salían: el código pedía el nombre al revés. Corregido en `src/render/enemyView.ts` con prueba; cueva desde el piso 31 y huaca desde el 71.
- Guardián y bruto agrandados en pantalla (escalas 1,5 y 1,19); su zona de golpe no cambia.
- El pasto repartido usa las matas de Codex en grupos de tres, por trozos de 32 m. La primera versión costaba 2,56 millones de triángulos; esta, 0,90. De 119 a 120 fps en el Mac.
- Los pinos de la plaza de Navidad son los de Codex, con el sencillo para las lomas. 0,73 millones de triángulos y 120 fps.
- Prueba JL-259: el catálogo de equipo tiene tope propio (150.000 triángulos, antes 100.000) porque los mangos nuevos lo suben a 133.857; Navidad y grama pasan a la familia de catálogos.
- Los módulos de 4 × 4 m todavía no sirven en el editor: colocaría las tres piezas encimadas y sólidas.
- Sin comprobar: Windows y los ataques de las criaturas nuevas.

## 2026-12-24 · Los diez kits de mazmorra, en el juego (Claude coordinador)

- CDX-MAZ-01…10 integrados. Los diez temas vistos en Electron junto a antorchas, adornos y muros: `work/claude-lote26/qa/shots/cripta/dp*.jpg` y `ep*.jpg`. En el Mac, entre 96 (piso 96) y 120 fps.
- Ajustes al montarlos: saturación rebajada, suelo de `losa` aclarado (su piedra venía oscura y volvía a tapar la luz), puertas y escaleras altas teñidas con la piedra del tema. La pieza `bajada` de los kits no se usa: siguen las bajadas del juego.
- Al revisarlos se vio que el recorte de oclusión borraba la pared a la espalda del personaje. Corregido en `src/render/occlusion.ts` con prueba.
- Con los adornos nuevos, Chalo y Nina cerraban el paso en el piso 96 (lo vio la prueba JL-362). Ahora eligen primero un sitio con 1,6 m libres alrededor.
- Se cambiaron tres pruebas porque los adornos ahora dependen del tema.
- El recorte se vio también en el campo, delante y detrás de un árbol: `work/claude-lote26/qa/shots/cripta/b1.jpg`…`b6.jpg`.
- Sin comprobar: Windows y memoria frente a la versión anterior.

## 2026-12-24 · Corazón, «¡trininín!» y la iglesia (Claude coordinador)

- VITAL-02: siete diseños nuevos de vida y recurso, vistos a 1920×1080 y 1366×768. El líquido solo se mueve cuando cambia la cifra. `work/claude-lote25/qa/shots/dise/`.
- CRIT-SON-01: cuatro sonidos de crítico a elegir; suenan sobre quien lanza.
- VILLA-01: la iglesia mira a la plaza. Antes y después en `work/claude-lote25/qa/shots/villa_antes/` y `villa/`.
- Observado y sin tocar: con aguacero, la luz ambiental azulada tiñe de azul intenso la piedra.

## 2026-12-24 · Cinco barras y conjuntos (Claude coordinador)

- BAR-02: 50 huecos en cinco filas, acceso con la mano izquierda y botón para colocar lo que falta. Visto en Electron, también a 1366×768: `work/claude-lote25/qa/shots/mano/`.
- CONJ-01: cinco conjuntos de equipo y hechizos por personaje, con Mayús+1–5.
- Al caber todos los hechizos, la prueba de enfriamientos midió cuatro del Cazador que incumplían la regla del creador. Se sube su espera; mediciones en `work/claude-lote25/qa/cd/`.

## 2026-12-24 · Crítico, empujes, hechizos de enemigos y recurso a nivel 200 (Claude coordinador)

- CRIT-PUL-02: «!» dorado con ondas solo sobre quien lanza; quien recibe solo enseña el número dorado y más grande. Fuera la estrella, la palabra y el estallido. `work/claude-lote25/qa/shots/crit/hoja.jpg`.
- EMPUJE-01: los empujes y atracciones se dibujan deslizando unos 0,33 s para 4 m. La simulación no cambia. Medido cuadro a cuadro con `work/claude-lote25/qa/empuje.js`.
- HZ-FX-ENEMIGOS: los hechizos de los enemigos tienen firma por elemento, más empuje y atracción, con la forma real de su área. `work/claude-lote25/qa/shots/enem/hoja.jpg`; vistos rayo, tierra y fuego. Aire, hueso y el golpe del bruto de tumba no se han visto en Electron.
- BAL-RECURSO-200: Espíritu da +0,05 % de regeneración por punto (antes 0,25 %). A nivel 200, de 47–52/s a 27–31/s; lanzando un hechizo medio por segundo la barra dura 27–34 s (antes 44–64 s). El coste que enseña la barra ya incluye el nivel.

## 2026-12-24 · CDX-VIEJO-06 (Codex)

- Biblioteca de interiores renovada en `work/codex-cdxviejo06/`. Conserva 39 piezas estáticas, una primitiva por nodo y pivotes originales. Los suelos, paredes, muebles, tejidos y fachada tienen relieve nuevo. Comparativas con héroe en cinco montajes de Electron usando el lector estático del juego. Claude integra.

## 2026-12-24 · CDX-NAV-02 (Codex)

- Kit de Navidad en `work/codex-cdxnav02/`: 14 piezas, 31.981 triángulos, GLB de 3,48 MB y atlas de 2048. Pinos de 624 y 112 triángulos. Se verificaron dimensiones, pivotes, materiales reservados y aspecto de día y noche en Blender y Electron; capturas en `laminas/` y `comparativas/`. Claude integra los modelos y los pinos por distancia.

## 2026-12-24 · Kits temáticos de mazmorra (Codex)

- **CDX-MAZ-05** (Bosque viejo enterrado): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz05/`. Albedo 0,494–0,517, suelo cercano 97,0 → 217,9/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-08** (Ciénaga subterránea): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz08/`. Albedo 0,517–0,587, suelo cercano 98,9 → 221,5/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-09** (Huaca de oro): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz09/`. Albedo 0,529–0,536, suelo cercano 98,5 → 220,8/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-06** (Mina de oro abandonada): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz06/`. Albedo 0,477–0,544, suelo cercano 76,8 → 162,4/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-07** (Túnel abandonado): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz07/`. Albedo 0,468–0,526, suelo cercano 97,9 → 219,3/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-03** (Casona encantada): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz03/`. Albedo 0,544–0,600, suelo cercano 99,0 → 218,0/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-04** (Bodega del trapiche): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz04/`. Albedo 0,584–0,598, suelo cercano 100,9 → 217,7/255; validación y tres capturas en Electron. Integra Claude.
- **CDX-MAZ-02** (Osario): lámina anime, Blender, GLB de 19 piezas y anclajes en `work/codex-cdxmaz02/`. Albedo 0,549–0,550, suelo cercano 96,5 → 217,4/255; validación y tres capturas en Electron. Integra Claude.

## 2026-12-24 · CDX-MAZ-10 (Codex)

- Fragua volcánica en `work/codex-cdxmaz10/`: 19 piezas con basalto, utilería y antorcha clara. Validación de albedo, normales y caída de luz en `validacion.log`; tres capturas de la misma cámara en Electron. Claude integra, reutilizando el fuego de MAZ-LUZ-01 con los anclajes del kit.

## 2026-12-24 · Luz de la mazmorra, mapa del piso y daño final (Claude coordinador)

- MAZ-LUZ-01: el suelo de la cripta se aclara con las antorchas y con la luz del personaje; llamas amarillo claro. Pisos 1, 3, 7 y 40, antes y después, en `work/claude-lote25/qa/shots/cripta/`.
- MAPA-PISO-01: el mapa del piso dibujaba el suelo con el norte al revés que los iconos y dejaba la flecha fija al arrastrar. `work/claude-lote25/qa/shots/mapa/`.
- HZ-FICHA-FINAL: la ficha dice daño base y daño final. Carcaj final, 166–194, es base.
- CDX-MAZ-02…10 encargadas a Codex. Se suben también las notas de Codex del 23 y el 24 que estaban sin guardar en la carpeta principal.

## 2026-12-24 · CDX-GRAMA-01, grama modular (Codex)

- `work/codex-cdxgrama01/`: tres módulos de 4 × 4 m con la grama baja, densa y de borde de camino. Seis matas con briznas curvas, nervadura y color por vértice. `grama_modular.blend`, dos GLB y `geometria.json` con los anclajes para proyectar las matas sobre el terreno.
- `validacion.log`: la biblioteca reconstruye los tres módulos y pasan 64 combinaciones de juntas rotadas. `renders/electron-plano.jpg` y `renders/electron-relieve.jpg`: 16 cuadras, 3.000 matas sobre relieve mediante seis grupos de instancias. Integración en mapa y editor pendiente de Claude.


## 2026-12-23 · CDX-PUL-01d, mascotas con texturas ligeras (Codex)

- Dos GLB y editables en `work/codex-cdxpul01/mascotas-ligeras/`. Normal compartida de 1024² y seis albedos de 864² para mantener mipmaps sin superar 30 MB por mascota. Babylon/Electron carga siete texturas únicas, de 88,08 a 29,48 MB estimados RGBA8 con mipmaps (−66,53 %). Seis aspectos, cinco clips, geometría, UV y pesos idénticos; las 48 capturas antes/después muestran una suavización de detalles de cerca. `validacion.log`, `memoria-electron.json` y cuatro comparativas visuales; integra Claude.

## 2026-12-23 · CDX-PUL-01e, caras y peinados (Codex)

- Seis GLB y editables en `work/codex-cdxpul01/caras-peinados/`: pecas y jagua masculinas pintadas sobre los atlas propios y cicatrices de ambos géneros reforzadas; seis moños de mechones modelados, nucas ajustadas al cuero cabelludo y pelo masculino largo y corto diferenciados. Variantes aplastadas rehechas. Conserva cuerpo, ojos, cejas, ropa, 68 huesos y 18 clips; cuatro imágenes faciales distintas por héroe, aumento de tamaño 1,14–1,35 %. Cero intersecciones del moño con palm_cap y 486 poses femeninas sin cruces entre pelo y las dos capuchas. `validacion.log`, `medicion.log`, 426 capturas y láminas de caras, pelo, sombrero y capucha en Electron. Integra «Héroes».

## 2026-12-23 · AGARRE-ARMAS-01a, empuñaduras de equipo (Codex)

- Entrega `work/codex-agarre-armas-01/equipo.glb` y editable con 148 armas y escudos genéricos, cada uno con `Grip_<id>` y contacto de 3,48–3,66 cm; 19 asas posteriores nuevas. Los 280 nodos restantes, materiales y texturas se conservan. Validación `validacion.log`, 364 capturas y comparativas `agarres_1.jpg`, `agarres_2.jpg`. Bastón a medida de la Diablica queda para CDX-PJ-05. Integración Claude: el nombre clonado contiene `.Grip_`, y el ancla real de escudo/orbe requiere actualizar las compensaciones antiguas; el visor ya probó ambas posiciones.

## 2026-12-24 · PRESETS-REV y UI-LOTE-24, partidas de prueba y barra de abajo (Claude)

- **Partidas de prueba:** se construyeron y cargaron todas. El Cazador no llevaba arma: el generador le ponía una espada en la otra mano y eso le quitaba el arco. Ahora cada clase usa sus armas y un arma de dos manos deja libre la otra. Las de catálogo de hechizos y la del Comejenal traen equipo y puntos.
- **El generador lo comparten los bancos de balance:** sus pruebas siguen en verde, pero los informes anteriores del Cazador y de la Tejedora se midieron con esas armas malas.
- **Barra de abajo:** sale el Pulso (sigue en Características y avisa al bajar) y entran cifras elegibles. Seis diseños propios: Tablas, Tambores, Totumas, Aros, Mola y Cifras vivas. De serie, Tablas con enfriamiento y velocidad, hasta que el creador elija.
- **Prueba cambiada por la regla nueva:** la del formato del Pulso ya no lo exige en la barra; comprueba que no esté.
- **Visto de paso, sin tocar:** la llegada a la Piedra de Villa Raspadura queda bajo la copa de un árbol que tapa al personaje.
- **Evidencia:** `work/claude-lote24/qa/shots/barra/`.

## 2026-12-24 · ANIM-CARGA, personaje al instante y animaciones calmadas (Claude)

- El modelo del personaje se carga antes que los del mundo: en la versión construida pasa de 6,5–6,8 s a 4,2–4,75 s, y ya está puesto cuando se quita el velo de carga (4,5–5,0 s). El velo lo espera 2,5 s como mucho.
- La creación deja de lanzar golpes sola. Una columna de botones enseña Reposo, Caminar, Correr, Saludar, Atacar y Hechizo; el golpe y el hechizo van a menos de la mitad de velocidad y los cambios se funden.
- Quieto, el personaje hace cuatro gestos (mirar, estirarse, llevarse la mano a la barbilla, soltar los hombros), también en el mundo, y los deja al andar. Son curvas propias que se suman al reposo; los GLB de los héroes no cambian.
- Los clips sueltos (los emotes) entran y salen fundidos en vez de a golpe.
- Pruebas: `tests/render/animCarga.test.ts`. Evidencia: `work/claude-lote24/qa/shots/mover/`.

## 2026-12-24 · SACO-01, saco de práctica y Patio de los Sacos (Claude)

- Chelo Yute, en el centro de Villa Raspadura, lleva al Patio de los Sacos. Dentro, Tomasa Cabuya pone 1, 3, 5, 8 o ningún saco, del nivel del jugador. Se sale por la puerta o hablando con ella.
- El saco no ataca, no muere (se rellena), no da experiencia ni pone en combate, y no tiene resistencias. Si lo empujan se queda donde cae y a los 4 s vuelve entero a su sitio. La mascota solo le pega si es el blanco de su dueño.
- La arena tiene aros cada 2 m para medir alcances. Con 3 y 5 sacos alcanza hasta el salto más corto (Flecha de tuna, 2 m).
- Nueve pruebas que contaban o recorrían criaturas y PNJ saben ya que el saco no es una criatura y que la maestra vive dentro; ningún tope ni regla cambia para el resto.
- Electron: empujar 2 m y volver, atraer, saltar por los tres, área, cambiar los sacos y salir por las dos vías. Evidencia: `work/claude-lote24/qa/shots/saco/`.

## 2026-12-24 · POCIMAS-ASPECTO y UI-LOTE-24, cambiar o eliminar el personaje (Claude)

- Tres pócimas en la botica (`rename_draught`, `dye_draught`, `body_draught`): nombre, colores, y sexo con cara, cejas, peinado y figura. Abren una ventana con el personaje en 3D y sólo se gastan al confirmar un cambio real.
- El editor de aspecto sale de la pantalla de creación a `screens/lookEditor.ts`; creación y pócimas usan el mismo.
- La portada tiene «Eliminar personaje», con confirmación que dice nombre, clase y nivel.
- La barra de experiencia mide siempre lo mismo y, con un clic, enseña el personaje o un oficio. Los puntos se reparten de 10, 100, 200 o 300.
- Electron: las tres pócimas aplicadas, cancelar y confirmar la eliminación, creación con el editor extraído, barra y puntos. Evidencia: `work/claude-lote24/qa/shots/{pocimas,eliminar,ficha}/`.

## 2026-12-24 · CRIT-TEXTO, críticos y colores del daño (Claude)

- Cada elemento tiene su tinta en pantalla (`data/fx.json`, `damageNumbers.elements`). Un golpe de varios elementos sale en morado con los sumandos debajo, cada uno de su color; en el chat, igual: «2500 (1520 + 980)».
- Crítico: estrella detrás de la cifra, letrero «¡CRÍTICO!» y campanada propia (`crit_ring`); el golpe del elemento baja a la mitad para que se oiga. El daño recibido lleva signo menos y contorno rojo.
- El suceso de daño lleva ya su elemento, así que un hechizo de dos elementos no se pinta entero del primero. El rayo no tenía color en el chat; ya lo tiene.
- Electron: seis elementos, suma, crítico propio y recibido. El sonido no se ha podido escuchar aquí. Evidencia: `work/claude-lote24/qa/shots/crit/`.

## 2026-12-24 · HZ-CONTROL, empujar, atraer y habilidades de los monstruos (Claude)

- Cazador: empujan Disparo perforante, Flecha de pólvora (desde el centro), Estrella de vendaval, Púa de mangle y Carcaj final. Pluma de garza es la que manda lejos: 2 m a rango 1 y 5 m a rango 6. Flecha de estero junta al grupo en el centro y Resaca atrae más con el rango. También Hombro de río y Remolino de agua.
- Monstruos: 69 habilidades propias (`traitSpells`) según lo que es cada uno: salta y golpea en área, embiste, jala o aparta. Las embestidas y saltos que ya existían ahora mueven el cuerpo. Todas avisan y se esquivan.
- Enfriamientos que obliga a subir la regla del 2026-12-09, porque los monstruos se juntan más: Lluvia de flechas 12 → 16 s y Baldazo de guarapo 5 → 5,5 s.
- Tres pruebas comparaban listas de hechizos con las del monstruo de origen; ahora separan las habilidades propias.
- Electron: rana 7 m de salto, coletazo 4 m, gancho 5 m, Pluma de garza 5 m. Evidencia: `work/claude-lote24/qa/shots/control/`.

## 2026-12-24 · HZ-POTENCIA, vitalidad, potencia, puntería y fichas (Claude)

- Vitalidad: 1 punto = 1 de vida. Para no restar vida a los personajes hechos, cada nivel da 5 de vida en las tres clases (`PROPUESTA`).
- Potencia: suma puntos a cada elemento. Los 13 potenciadores de % de daño pasan a potencia, enfriamiento, regeneración, movimiento o resistencia, con cifras por rango (`rankModifiers`). Disparo macabro da potencia solo si sale crítico.
- Coste: cada nivel lo sube un 2 % (`spellCostPerLevel`, `PROPUESTA`). Los 70 hechizos instantáneos que paraban al personaje ya no lo paran.
- Enfriamientos que la regla del 2026-12-09 obliga a subir en el Cazador: Estuario helado 13,5 s, Flecha de pólvora 7, Flecha de bruma 6,5, Disparo perforante 6,5 y Salto de garza 12. Ojo de halcón dura 6 s para que el duelo espejo siga por encima de 10 s de media.
- Fichas: cifras de daño reflejado, controles y críticos. Al pulsar un hechizo del libro salen todos sus rangos en columnas (`src/ui/menus/spellRanks.ts`).
- Diecisiete archivos de prueba citaban las reglas viejas y citan ahora las del creador, con la misma exigencia. Electron: 10 puntos de Vitalidad suben la vida de 1145 a 1155; tablas de cuatro hechizos revisadas. Evidencia: `work/claude-lote24/`.
- Límite: el medidor de duelos no lanza Fervor de fragua ni Potencia tejida, así que sus 350 de potencia no están medidos.

## 2026-12-24 · CREADOR-02 y HZ-FLECHA-CD, creación, inicio y Flecha de caza (Claude)

- Creación: la ropa se mueve con el cuerpo y no se corta en delgado; entran las caras y peinados de Codex (CDX-PUL-01 e); cejas con nueve formas y grosor; rubor y pecas pintados por el juego; la cámara se acerca a lo que se edita.
- Inicio: portada desde el primer fotograma (`src/ui/startupSplash.ts`) y naufragio con una escena animada por frase (`src/ui/menus/shipwreckArt.ts`), sin cambiar textos. Corregido: el cartel de un hechizo se quedaba flotando al cambiar de pantalla.
- Flecha de caza: enfriamiento 0 → 6 s, global 0,8 → 1 s, Carga 6 → 10 s (`PROPUESTA`). Gana 30 de 30 peleas a niveles 1, 5, 10, 60 y 200, como antes. Tres pruebas que citaban la excepción de la flecha citan ahora la regla nueva.
- Electron: seis héroes, las cinco escenas y el fundido al mundo revisados; tres hechizos lanzados andando siguen avanzando unos 4 m y otros tres paran al personaje. `hechizosClases` y `previa` en verde. Evidencia: `work/claude-creador/`.
- Pendiente: verlo en Windows y con el visto del creador.

## 2026-12-24 · HZ-BAL-NOCHE, daño, potenciadores y curas de los hechizos (Claude)

- 69 hechizos con cifras nuevas en `data/rpg/spells.json` (`PROPUESTA`); enfriamientos y costes no cambian. Los de elemento ajeno a la clase crecen de verdad con el nivel; Vanguardia y Tejedora pegan más al principio; Flecha de caza baja; seis que incumplían la regla de enfriamiento a nivel 200 ya la cumplen; las curas y el escudo se notan. Tabla completa: `work/claude-bal-hechizos/tabla.md`.
- Jefe a nivel 10 en el medidor, peleas ganadas antes → después con las mismas semillas (5–8): Vanguardia 4 de 32 → 14 de 32 (34 de 64 con ocho semillas); Tejedora 1 de 32 → 19 de 32; Cazadora 32 de 32 → 31 de 32. Llegar a nivel 10 sigue rondando la hora. La Cazadora pierde un 23 % de daño a nivel 10.
- Dos errores corregidos: tres hechizos sumaban 0,4–0,5 puntos contra un estado en vez de un daño apreciable, y la vista previa del daño no contaba lo que suma el nivel.
- Dos pruebas citaban las cifras viejas y ahora citan las nuevas, con la misma exigencia. Prueba nueva: `tests/balance/hzBal_hechizos.test.ts`. Electron: `hechizosClases` 28/28 y `previa` 12/12. Evidencia: `work/claude-bal-hechizos/`.
- Pendiente: Fervor de fragua sigue sin compensar en el medidor (−11 a +5 % de daño); la Cazadora sigue por delante contra el jefe.

## 2026-12-24 · ARQ-07 y ARQ-10, botín y mascotas fuera de `world.ts` (Claude)

- `rng` y `vec2` viven en `src/core/`; botín y recompensas en `src/sim/loot.ts`; mascotas en `src/sim/petKeeper.ts`. Sin cambio de comportamiento ni de cifras.
- Huella idéntica antes y después: 12 min simulados con las tres clases, los 97 hechizos de clase, 239 botines, 122 recogidas y 18 mascotas. Evidencia: `work/claude-arq-0809/h3-antes.txt` y `h3-despues.txt`.

## 2026-12-24 · HZ-PUL-FX, los 108 hechizos con efecto propio (Claude)

- Antes 72 hechizos usaban el efecto genérico de su elemento. Ahora cada uno tiene su firma en `data/spell-fx.json` (`signatures`, PROPUESTA), con piezas compartidas de 3 mallas. El área dibujada sale de la forma que hace daño; las embestidas se pintan desde donde salieron; las curaciones son verdes; cada potenciador tiene su símbolo.
- Electron: los 108 capturados antes y después. Con 10 lanzadores simulados el fotograma no empeora (11,0 y 9,8 ms de mediana, con unos 2 ms de variación entre rondas). Tras 600 lanzamientos no crecen mallas, materiales ni sistemas; antes sí. Evidencia: `work/claude-fx-hechizos/laminas/`.
- Pendiente: verlo con varios jugadores reales y en Windows.

## 2026-12-24 · UI-FICHA-01, ficha de personaje (Claude)

- Personaje vivo y nivel arriba, ocho características con icono y efecto en palabras, y lo derivado en ofensa, defensa y utilidad; lo que está a cero va plegado. Al apuntar «+» o «Todo» se ve antes → después con el cálculo real del juego. Reglas y cifras no cambian.
- Electron: en las 8 características lo prometido coincide con el personaje; sin desbordes a 1280×720 y 1920. Evidencia: `work/claude-ui-ficha/lamina-antes-despues.png` y `final/`.
- El escenario `criticoV3` buscaba la barra de hechizos y el elemento «tormenta» por sus nombres viejos; ahora usa los actuales y vuelve a pasar entero (9/9). El juego estaba bien.

## 2026-12-24 · NAV-PUL-01, AUD-PUL-02 y LUZ-04, plaza de Navidad, música y luz de noche (Claude)

- Navidad: camino, empedrado, bosque, cerca, puestos, fogatas, bombillos y luz de noche. Electron: mediana 8,3 ms igual que antes, p95 de 9,3 a 10,1 ms, triángulos de 82k a 407k. Los modelos los rehace Codex (CDX-NAV-02). Evidencia: `work/claude-navidad-musica/qa/`.
- Música: tema propio «Nochebuena en el portal» y ambiente para el mapa (PROPUESTA); bucles del guardián y del pueblo sin hueco; la canción sigue donde iba tras una pelea. Comprobado con medidas y en Electron, no de oído. Evidencia: `work/claude-navidad-musica/musica/salida/`.
- LUZ-04: de noche el héroe salía negro junto a un farol, en todo el juego. Los modelos usaban una caída de luz distinta a la del suelo; ahora es la misma. Evidencia: `work/claude-arq-0809/qa-nav/shots/hoja.jpg`.

## 2026-12-24 · SRV-01…03, servidor local con varios jugadores (Claude, coordinador)

- `npm run server -- 45 90` abre un servidor local con bots que se ven y pelean en el mapa del juego. Cada pelea es de un grupo; XP y botín se reparten por ayuda. Al llenarse un mapa se abre otra copia. Sustituye a la PoC anterior (`server/pocServer.ts`), que no tenía combate entre jugadores.
- Repaso del combate en grupo, con 16 y 24 jugadores lanzando casi todos los hechizos. Tres fallos corregidos, solo visibles con varios jugadores: los monstruos de la pelea de otro te sujetaban al pasar; las zonas de daño herían a quien las lanzaba; y el fuego amigo alcanzaba a desconocidos.
- Partida de un jugador: huella de combate igual en 49.116 líneas, salvo la etiqueta `toPlayer` de 3 golpes a compañeros, que estaba mal. Crear el mundo baja de 1,05 a 0,28 s. Evidencia: `work/claude-arq-0809/servidor-90bots.txt`.
- Pendiente: el juego no se conecta; sin cuentas ni guardado; abrir una copia detiene el servidor 0,28 s.

## 2026-12-23 · REB-06, velo de carga largo al pulsar «Jugar» pronto (Claude)

- Causa: al salir del título con su personaje a medio cargar, Babylon aborta la descarga y esa promesa no termina nunca; el contador que mira el velo se quedaba en 2 toda la partida y cada velo agotaba su tope de 15 s. Ahora `AssetCache` descuenta sus cargas abiertas al cerrarse su escena. Los topes no cambian y lo que carga el mundo se sigue esperando.
- Electron, cuatro veces cada caso: pronto, de 18,0–18,5 s a 8,7–11,3 s (lo que queda son los modelos del mundo); tarde, 5,4–6,4 s antes y 5,1–6,5 s después. Al levantarse el velo la escena está lista. Prueba: `tests/render/reb06_veloTitulo.test.ts`, falla sin el arreglo. Evidencia: `work/claude-reb14/velo-titulo/`.
- Pendiente: los avisos de WebGL «Program object expected» y «deleted object» no van con este fallo (salieron en 1 de 5 intentos con la misma descarga abortada); origen sin identificar.

## 2026-12-23 · ARQ-08, ARQ-09 y primera parte de ARQ-11 (Claude, coordinador)

- `world.ts` pasa de 4.013 a 3.034 líneas: lanzamiento, objetivos, desplazamientos y vista previa salen a `src/sim/`. `main.ts` pasa de 3.156 a 2.713: partidas de prueba y banco salen a `src/dev/`. El recorrido 1–10 medido de las tres clases y la huella de combate (95 de 97 hechizos) son idénticos antes y después.
- Dos arreglos vistos al probar en Electron: el fondo del prólogo no llegaba al borde derecho ni al inferior, y la ficha de apuntado decía «Fuera de alcance» cuando algo tapaba el tiro; ahora dice «Sin línea de visión».
- Los recorridos de `qaElectron.mjs` hacían clic sobre el prólogo; `newGame` lo salta con Esc salvo en los de la isla. Escenario nuevo: `prologo`. Pendiente: `jr2ComejenNido` busca el nombre viejo de la zona («Sabanas de Los Santos»; hoy «El Comejenal»). Evidencia: `work/claude-arq-0809/`.

## 2026-12-23 · PN1-26, salida de la Cueva tras recargar dentro (Claude, coordinador)

- Al recargar dentro de la Cueva y salir, el jugador y Tito Farol aparecían unos 16 m al oeste de la boca: `src/sim/world.ts` buscaba la celda libre más cercana cuando la página de la boca aún no estaba cargada. Ahora, sin página, se respeta el sitio pedido.
- Parche de «REB-14», aplicado por el coordinador. `tests/world/pn126_paginaSinCargar.test.ts` falla sin él. Electron: `work/claude-reb14/pn1-26-recorrido/shots/27-fuera-arreglado.jpg`.

## 2026-12-23 · Lámina CDX-PJ-V2 de opciones y manga del oráculo (Claude)

- Opciones reales del creador de personaje (`data/appearance.json`) en los seis VRoid, en Electron: caras, peinados de frente y de espaldas y ojos a busto; piel, color de pelo, ropa y ribete de cuerpo entero. Una lámina por grupo en `work/claude-pers-pul-01/lamina-pj-v2/opciones_*.jpg`, con la diferencia de píxeles de cada opción en `diferencias_opciones.json`. Lo que no cambia o se repite queda listado para el creador; no se aprueba nada.
- El puño ancho de la manga del oráculo asomaba por la cara del escudo en reposo y al correr: `SHIELD_OUT` pasa de 0,065 a 0,08 m en `holdPlacement.ts`; en los otros cinco no se nota. Antes y después, seis héroes: `work/claude-pers-pul-01/escudo/separacion_escudo.jpg` y `separacion_rodela.jpg`. `npm test` 6946 en verde (`escudo/test2.txt`), typecheck y build.

## 2026-12-23 · AGARRE-ARMAS-01 (b), escudo del lado de fuera; lámina CDX-PJ-V2 (Claude)

- Escudo: medido en Electron, la normal `palm` de `handGrip` apuntaba al dorso en las dos manos (los dedos se cierran hacia −palm, curl·palm = −0,95), así que el escudo y la rodela iban entre el brazo y el cuerpo con la cara hacia dentro. `HandGrip.measurePalm` cierra el corazón y `holdPlacement.palmToward` fija la palma real; el arco y el orbe conservan su colocación (cambio de signo sin efecto en pantalla) y el escudo pasa afuera: cara·afuera 0,98 en reposo, cara·frente 0,62 en guardia. Prueba nueva en `tests/render/agarre_armas_01_colocacion.test.ts`. Antes (9313a285) y después, seis héroes, reposo, ataque y lanzar: `work/claude-pers-pul-01/escudo/escudo_escudo.jpg` y `escudo_rodela.jpg`. El escudo del oráculo sale horizontal sobre la cabeza en su ataque porque el clip sube la mano por encima: no se toca sin tocar clips.
- Ataque de los cazadores igual al reposo en `medio2_*`: fallo de la captura (`Disparar` dura 0,57 s, la toma esperaba 0,7 s y congelaba un grupo ya parado). En el juego el cazador anima su ataque, pero con el clip `Disparar` sea cual sea el arma. Captura corregida: `work/claude-pers-pul-01/escudo/ataque_espada.jpg`, `ataque_maza.jpg`, `ataque_baston.jpg`.
- CDX-PJ-V2: lámina en Electron de los seis VRoid con los GLB de 9313a285 (frente, lado, espalda, cara, perfil, carrera, equipo y ataque): `work/claude-pers-pul-01/lamina-pj-v2/lamina_seis_9313a285.jpg`; revisión de anatomía y atuendo antes (67e8d064) y después en cazador_f, centinela, centinela_f y oraculo_f: `revision_anatomia_antes_despues.jpg`. Para decisión del creador; no se aprueba nada. `npm test` 6941 en verde (`escudo/test.txt`), typecheck y build.


## 2026-12-23 · PN1-26, recorrido completo de La Cocuyera en Electron (Claude)

- Una sola partida con clics y teclas reales: duendes de fuera, llave, Tito Farol, tres pisos, Sato Aullador de Medianoche y salida por el hilo; icono en mapa y minimapa; guardar y recargar en el piso 3. Atajos: nivel 6, equipo común, pociones y traslado a la Fonda puestos por consola.
- Dos fallos propios arreglados: el hilo del guardián solo respondía sobre un poste de 8 cm (ahora, caja de clic de 0,9 m y aro tumbado; el de la llegada no la lleva, para no salir sin querer), y al cargar con el guardián ya vencido el hilo no salía. Pruebas: `tests/render/pn126_hiloRetorno.test.ts` y `tests/world/pn126_hiloRecarga.test.ts`.
- Pendiente, de otros sistemas: tras recargar dentro de la cueva se sale unos 16 m al oeste de la boca (parche probado y sin aplicar), el velo de carga tarda unos 16 s si se pulsa «Jugar» antes de que cargue el personaje del título, y el jefe reaparece al recargar. Evidencia: `work/claude-reb14/pn1-26-recorrido/`.

## 2026-12-23 · AUD-COCUYERA, lechos A y C en el juego (Claude)

- El creador eligió «A y C» de las muestras. `assets/audio/ambience/cocuyera_noche.ogg` (A) y `cueva_cocuyos.ogg` (C), Opus 96 kb/s, con fila en PROCEDENCIA. Lógica pura en `src/audio/ambienceBeds.ts`: un lecho de zona sustituye a la receta en vivo según su peso (A de noche en `sabanas_cocuyera`, agua incluida, porque A ya la trae); en un piso de mazmorra calla la receta de fuera y suena el lecho de esa mazmorra; todo se funde en `fadeSeconds` (2,5 s). `AmbienceBedPlayer` (en `players.ts`) carga y repite los lechos. La charca entra en la distancia al agua por `ponds`. `main.ts` solo pasa el id de la mazmorra a `place()`. Cifras (ganancia 0,3, fundido, charcas) PROPUESTA.
- Cambio en otros interiores: en la Cripta ya no suenan pájaros, grillos ni viento de fuera (ahora en silencio de ambiente, con su música). Banco y casas siguen igual.
- Pruebas: `tests/audio/audCocuyera.test.ts` 11/11. Electron propio (puerto 9396): 16 muestras de capas y nivel del bus de ambiente en `work/claude-aud-cocuyera/juego/capas.json`, capturas 01–06, consola limpia. Orilla de día: agua 0,29 y bus −48,9 dBFS frente a −57,4 lejos; de noche A a 0,3 y receta y agua en vivo a 0; Cueva: C a 0,3, receta 0; Cripta: −106 dBFS.

## 2026-12-22 · CDX-PUL-01c integrado: pelo bajo capucha (Claude)

- Los seis GLB y `.blend` de Codex (`work/codex-cdxpul01/pelo-capucha/`) sustituyen a los de `assets/models/heroes_vroid/` y `arte/blender/heroes_vroid/`, con fila en PROCEDENCIA. Traen `Pelo_{short,long,bun}_capucha`; cuatro (cazador_f, centinela, centinela_f, oraculo_f) llevan además la revisión de anatomía y atuendo de CDX-PUL-01b. `headHair.hoodHairDrops` ya los toma sin cambiar código: bajo capucha queda la variante del corte elegido. En Electron, seis héroes × dos capuchas × frente, lado y espalda, antes y después (`work/claude-pers-pul-01/capucha01c/hoja_explorer_hood.jpg`, `hoja_apprentice_cowl.jpg`, `capturas.log`): el flequillo asoma y por detrás ningún mechón atraviesa la tela. `npm test` 6926 en verde (`test.txt`), typecheck y build.

## 2026-12-22 · AGARRE-ARMAS-01 (b), mango en diagonal (Claude)

- Revisión del coordinador: con el mango recto la espada se alzaba detrás del héroe en reposo y la hoja quedaba fuera del tajo. `HOLD_TILT_DEG` inclina el mango en la palma (70° armas de golpe, 80° bastón, varita y lanza) hacia los nudillos: sigue cruzando la palma y la hoja sigue al brazo y al clip. Antes/después de medio cuerpo en Electron, seis héroes, reposo y ataque, con espada, maza, hacha, bastón, varita y escudo: `work/claude-pers-pul-01/agarre-armas/medio2_<arma>.jpg`, cero errores (`medio3.log`).


## 2026-12-22 · AGARRE-ARMAS-01 (b), mango cruzando la palma (Claude)

- Nuevo módulo puro `src/render/characters/holdPlacement.ts`; `HandGrip` mide en reposo los ejes de la mano y el hueco del puño de cada postura, y `holdGear` coloca el arma con esa base (rotación pura: mismo tamaño). Espada, hacha, maza, daga, mandoble, martillo, lanza, bastón y varita cruzan la palma con la punta por el lado del pulgar; el arco cruza la mano con la cuerda hacia la palma; el escudo va por fuera del dorso, de canto junto al cuerpo en reposo y al frente en guardia; el orbe sube desde la palma abierta. La ballesta conserva la colocación anterior: cruzada quedaba de pie y no apuntaba al golpear. Medido en los seis héroes (`medicion.log`, `resumen_medida.txt`): eje del mango a 90° de la mano, origen a 24–32 mm del nudillo medio; las articulaciones quedan a 10–40 mm del eje, dentro del radio actual del mango (≈31 mm), así que el puño rodeará el mango cuando Codex lo adelgace (parte a, pendiente). `attachHeld` ya centra un vacío `Grip_*` si llega. Evidencia antes/después en Electron, seis héroes × siete armas × reposo/ataque: `work/claude-pers-pul-01/agarre-armas/` (`hoja_<arma>.jpg` primer plano, `medio_<arma>.jpg` medio cuerpo, `antes_despues_cerca.jpg`), cero errores de consola. `npm test` 6924 en verde (`test.txt`), typecheck y build.


## 2026-12-22 · CDX-PUL-01c, pelo bajo capucha (Codex)

- Entrega para integración en `work/codex-cdxpul01/pelo-capucha/`: seis GLB, seis editables y 18 variantes de los cortes corto, largo y recogido. Se conservan el binario donante, UV, materiales, índices, pesos, 68 huesos y 18 clips. Los GLB de las tres heroínas y el Centinela masculino incluyen la revisión de anatomía y atuendo de CDX-PUL-01b; los otros dos incluyen la primera entrega integrada. Las líneas de `validacion.log` identifican donantes y hashes. Intersecciones en reposo con ambas capuchas: 5650 vértices salientes pasan a cero, ningún triángulo atravesado. Las nueve variantes femeninas se midieron además en 54 poses cada una (486 muestras, cero triángulos cruzados, `animacion.log`). En Babylon/Electron, 36 combinaciones de corte/capucha, selección con `hoodHairDrops` y 156 capturas. Comparativas `explorer_hood_comparativa.jpg`, `apprentice_cowl_comparativa.jpg`, `los_18_cortes.jpg`. Los añadidos ocupan entre 0,56 y 0,71 MB por GLB. Pendiente integración por Claude.

## 2026-12-22 · CDX-PUL-01b, revisión de anatomía y Brasa (Codex)

- A petición del creador se corrige la anatomía común femenina y se reconstruyen las túnicas de las tres clases. El punto de máxima proyección del pecho pasa de 1,1966 a 1,2627 m en reposo de rig; la curva se redondea y se adaptan las prendas. El Centinela masculino recibe chaleco corto y abierto y pantalones amplios. Cuatro GLB revisados, cuatro editables y `base_femenina.blend` en `work/codex-cdxpul01/ropa/revision-anatomia/`; usar esos cuatro en lugar de sus versiones anteriores. Conserva rig y clips idénticos, apariencia y pesos de la base femenina comunes. Medición en 17 poses por personaje: 2272 a 969 muestras de penetración >2,5 mm respecto al arte de la primera entrega; quedan cruces residuales. La nueva ropa suma geometría (6–20 mil triángulos por modelo incluidos los interiores). Comparativas `perfil_heroinas.jpg`, `heroinas_cerca.jpg`, `brasa_atuendos.jpg`, `validacion.log`, `medicion-final.log` y `electron-final.log`. Integra Claude.

## 2026-12-22 · CDX-PUL-01b, ropa de los seis héroes (Codex)

- Entrega para integración en `work/codex-cdxpul01/ropa/`: seis GLB y seis editables con pesos de las prendas ajustados, ribetes, costuras y faldones del Cazador reconstruidos. Conservan los 68 huesos, 18 clips, cuerpo y rasgos originales. Validación `validacion.log`; 17 poses por héroe, con 92,2 % menos muestras de penetración de más de 2,5 mm (57 256 a 4 457). Quedan cruces residuales. Comparativas `ropa_cerca_antes_despues.jpg`, `ropa_andar_antes_despues.jpg` y `ropa_correr_antes_despues.jpg`, tomadas en Blender y el visor Babylon/Electron. Integración pendiente de Claude.

## 2026-12-22 · PERS-PUL-01, pelo con sombrero, ojos y agarre de los seis héroes (Claude, «Héroes: pelo, ojos y agarre»)

- Pelo: los sombreros (`palm_cap`, `iguanera_head`) ya conservaban el pelo; los seis héroes lo muestran sin atravesar el ala. La cabeza calva salía con las capuchas (`explorer_hood` del preset, `apprentice_cowl`), que `coversHair` trata como capucha.
- Pelo bajo capucha (segunda parte): el creador llama sombrero a la capucha y no quiere héroes calvos. Ahora la capucha deja el pelo en los seis héroes VRoid (`headHair.ts`, `dropsHair`). Los modelos viejos y el yelmo siguen como antes, y el tipo `hood` del objeto no cambia. De frente se ven el flequillo y los lados. Por detrás y por los lados algunos mechones atraviesan la tela, y en el Centinela un pico sale por arriba. Para eso el código ya cambia a `Pelo_<corte>_capucha`, un pelo aplastado, cuando el GLB lo trae (`hoodHairDrops`), y si no lo trae deja el normal. Falta que Codex lo modele. Prueba: `tests/render/pers_pul_01_capucha.test.ts`, con todas las piezas de cabeza de `items.json` en los seis héroes. Electron: `capucha_explorer_hood.jpg` y `capucha_apprentice_cowl.jpg` (antes y después, de frente, de lado y de espalda), `capucha_final_cuatro_piezas.jpg` (capucha, capucha de aprendiz, sombrero y yelmo en los seis) y `capucha_antes.log`, `capucha_final.log`.
- Ojos: la textura del iris VRoid es gris oscura (mediana 91 y 98 sRGB, ≈0,11 lineal) y oscurecía el color HEX hasta el negro. El material del iris tenía metálico 1. Ahora el color lleva una ganancia ×8,86 medida de las texturas, el iris recibe luz con metálico 0 y tiene una luz propia de 0,35 del color. Antes `setEmissive`, el destello de golpe, la ponía a cero cada fotograma; ya no (`eyeTint.ts`, `gltfCharacter.ts`).
- Agarre: tabla pura `gripPose.ts` con 11 poses de dedos y muñeca para los 14 tipos que se empuñan (espada, hacha, maza, daga, mandoble, martillo, lanza, bastón, varita, orbe, arco con mano de cuerda, ballesta con índice estirado, escudo y rodela). `handGrip.ts` mide los ejes en reposo y aplica la pose después de la animación; los clips del cuerpo no cambian. Antes todos los clips dejaban el mismo puño (267° en índice y corazón); ahora el orbe abre la mano a 143° y la ballesta deja el índice a 131° y el corazón a 251°.
- Pruebas: `tests/render/pers_pul_01_ojos.test.ts`, que mide las texturas reales de los seis GLB, y `tests/render/pers_pul_01_agarre.test.ts`, con todo tipo de `items.json` cubierto y ángulos anatómicos. `npm test` 6914 en verde, más typecheck y build (`validacion.txt`).
- Electron, en `work/claude-pers-pul-01/`: `hoja_seis_heroes.jpg` muestra los seis con los dos sombreros y los ojos de cerca de día, de noche y a distancia de juego. También están `ojos_luz_propia_0.35_0.7_1.0.jpg` y `hoja_agarre_armas.jpg` con los 14 tipos de cerca, `agarre_antes_despues.jpg` y `agarre_medicion.txt`, `barrido_seis_heroes.log` (pelo y agarre medidos en los seis) y `capturas/` (191).
- Agarre, evidencia rehecha a petición del coordinador (`work/claude-pers-pul-01/agarre2/`): seis héroes, sin guantes ni montura, siete armas, reposo y ataque, agarre quitado y puesto, mano con antebrazo y toma a cámara de juego. La medida anterior sumaba el giro de cada hueso con su orientación de reposo; la nueva mide el ángulo entre falanges en el mundo (`medicion.log`). Los dedos sí cierran hacia la palma (espada 135–145°; el clip de ataque los deja en 0°), y `centinela_ataque_sin_con.jpg` lo muestra. El «bloque marrón» es la empuñadura: las armas de `equipo.glb` miden 10–18 cm de grosor contra una palma de 6,7 cm y van a lo largo de la mano. Los dedos se cierran dentro del mango. No se tocó la colocación de las armas: es una tarea aparte.
- Ropa CDX-PUL-01b de Codex integrada: los seis GLB pasan a `assets/models/heroes_vroid/` y los seis `.blend` a `arte/blender/heroes_vroid/` (sin `.blend1`), con fila en `PROCEDENCIA.md` antes de copiarlos. Mismos nombres de malla, 68 huesos y 18 clips; aportan costuras, paños del Cazador y tres texturas propias. En Electron, los seis héroes andando y corriendo, de cerca, de cuerpo entero y de espaldas, con y sin el set Iguanera, antes y después: `work/claude-pers-pul-01/ropa/comparacion_*.jpg`. Los GLB anteriores quedan en `ropa/previos/`. `npm test` 6918 en verde, typecheck y build (`ropa/test.txt`, `ropa/validacion.txt`).

## 2026-12-22 · CDX-PN1-02 y CDX-PN1-03, estanque y taller de pescadores (Claude, «PN1 · Oficios y pesca»)

- Kit del estanque: 14 piezas de Codex en `assets/models/estanque.glb` (unidas con `scripts/integrar_estanque.py`), colocadas por reglas (`data/art/estanque_kit.json`, `src/render/pondKit.ts`). Las orillas llevan un tinte frío: con los colores de Codex el barro salía rojo bajo el sol del juego. Se saltan las orillas que caían en la unión de dos lóbulos. Resultado: 99 copias, unos 251 000 triángulos y 74–100 FPS en el Mac.
- Peces: los seis GLB de Codex (`assets/models/peces/`) siguen la IA de PN1-20 con sus clips de nadar, picar y huir (`src/render/pondFish.ts`). El hash que elige la especie tenía un sesgo (87 % en vez de 75 %) y se cambió; la prueba no se relajó.
- Taller de pescadores: exterior en Iguanera al norte del estanque, con la puerta al agua, fuera de la arboleda de cedros de PN1-21 (en el primer sitio los cedros le atravesaban la casa y su asiento hundía la orilla). Tiene icono en el mapa y una sala `pescadores` cuyas tres mesas abren el oficio de Pescador. No hay recetas de pesca, así que no se añadió ninguna cifra. Los dos GLB pasaban del tope de estructuras (67 000 y 57 000 triángulos): `scripts/blender/aligerar_taller_pescadores.py` decima la cubierta, la utilería y las mesas desde los editables de Codex y los deja en 46 800 y 43 900, con los mismos nodos; antes y después en `work/claude-cdx-pn1-03/aligerar/`.
- Registrados antes en `PROCEDENCIA.md` (FrankmanGames / Codex, licencia propia). Editables en `arte/blender/estanque/` y `arte/blender/taller_pescadores/`.
- Pruebas: `tests/render/cdx_pn1_02_estanque.test.ts`, `tests/render/cdx_pn1_03_taller.test.ts`; los tres GLB nuevos entran en las listas de modelos fijos, validadores y familias de tope (catálogo el estanque, estructura el taller), y si falta `estanque.glb` el estanque sigue sin kit. Electron: `work/claude-cdx-pn1-02/capturas/` (día, noche y una perca) y `work/claude-cdx-pn1-03/capturas/` (exterior, entrada, interior, mesa con el oficio, salida y mapa).

## 2026-12-22 · MASC-SKINS, aspectos del búho y la tortuga (Claude, «Inicio y hada»)

- Autorización del creador: «Sí, intégralas». `buho_skins.glb` y `tortuga_skins.glb` de Codex pasan a `assets/models/` y sus editables a `arte/blender/`, registrados antes en `PROCEDENCIA.md`. Se integran ya con los pesos corregidos de CDX-PUL-01a (`work/codex-cdxpul01/`); los hashes de las dos versiones están en `work/claude-pn1-inicio/masc-skins/hashes.txt`.
- Sustituyen a `buho.glb` y `tortuga.glb` solo para las mascotas (el búho enemigo sigue igual). Cada uno tiene seis aspectos (`KHR_materials_variants`): B01–B06 y T01–T06, con B04 y T05 por defecto.
- `data/rpg/pets.json` lista los aspectos con nombres provisionales. El elegido se guarda en el `look` del amuleto; sin él, o si es desconocido, sale el de por defecto. Lógica en `src/rpg/petSkins.ts` (más `setItemLook` y la carga en `character.ts`).
- `gltfCharacter.ts` clona por instancia el material de la variante, y `petView.ts` lo cambia al vuelo. En la mochila, clic derecho en el amuleto › «Cambiar apariencia» muestra los seis con el puesto marcado.
- Pruebas: `tests/rpg/masc_skins.test.ts`, con seis aspectos y su defecto, guardar y cargar, solo estético, ids ajenos rechazados y partida vieja.
- Electron (`work/claude-pn1-inicio/masc-skins/RESUMEN.md`): los doce aspectos junto al jugador, el cambio desde el menú y la persistencia tras recargar. También una pelea con el búho fuera; ninguna de las dos mascotas ataca, y el clip «Atacar» solo se vio forzándolo.
- Rendimiento: los FPS no cambian (114–119 con y sin mascota). Cada GLB se carga al invocar la mascota y suma unos 84 MB de texturas de vídeo, que siguen cargados hasta cerrar el juego; los modelos viejos no tenían texturas. Se propone una versión ligera de Codex.

## 2026-12-22 · CDX-PUL-01a, pesos de las mascotas (Codex)

- Entrega en `work/codex-cdxpul01/`: `buho_skins.glb`, `tortuga_skins.glb`, editables, `validacion.log`, comparativas de frente y perfil y capturas en Electron. Solo cambian los pesos de los vértices; se conservan seis skins y cinco clips por mascota, mallas y texturas. En una prueba de aleteo aislado ±35°, el desplazamiento máximo de la cabeza pasa de 19,2 cm a cero; el tronco pasa de 5,4 cm a cero. En la tortuga, el movimiento aislado del cuello deja de desplazar las patas delanteras y el caparazón. Verificados los dos GLB y las doce variantes con Babylon.js. Integra «Inicio y hada»; CDX-PUL-01b sigue pendiente.

## 2026-12-22 · CDX-PN1-01, signos de misión 3D sobre los PNJ (Claude, «PN1 · Misiones»)

- Los tres sellos de Codex (`work/codex-cdxpn1-01/`) pasan a `assets/models/mision/` y sus editables a `arte/blender/`, registrados antes en `PROCEDENCIA.md`.
- `src/render/npcView.ts` carga las tres mallas una vez y pone una copia por PNJ y estado (el estado sigue saliendo de `QuestLog.markerState`). El signo mira a la cámara y se inclina hacia ella para no verse aplastado desde arriba. Se mece ±24° y sube y baja unos 10 cm cada 2 s, con los números de los clips `giro` y `vaiven` del GLB animados por código y desfasados por PNJ. Mide ~1 m a escala 1,5 y va 25 cm más alto que el dibujo para no tapar el cartel. Mientras carga, sale el dibujo de antes.
- Una vuelta entera, como pedía la orden, dejaba el signo de canto (una raya) la mitad del tiempo. Por eso se queda de frente y se mece, como en los clips de Codex.
- Mapa y minimapa siguen con el dibujo de `questMarkerArt.ts`. Los PNG de 32, 64 y 128 de Codex no se usan todavía.
- Pruebas: `tests/render/cdx_pn1_01_marcadores.test.ts` (archivos y procedencia, tamaño y centro de cada GLB, vaivén, orientación hacia la cámara, uso en la vista).
- Electron: la pescadora Marina Junco y la sargento Odila Brezo con «?» apagado y «?» dorado, y con «!» las dos, de día y de noche. Odila se lee a unos 14 m del jugador con la cámara alejada al máximo. Evidencia en `work/claude-pn1-misiones/cdx-pn1-01/` (`lamina-estados.jpg` y las tomas `dia-*` y `noche-*-cerca`; las `*-lejos` quedaron tapadas por árboles).


## 2026-12-21 · CARACTER-01, carácter de los monstruos (Claude, «REB-14»)

- `data/enemies.json`: cada arquetipo puede llevar `temper`. Sin él (o con `aggressive`) ataca en cuanto te ve, como siempre; `respectful` no ataca a quien le saca `respectLevelGap` (3, PROPUESTA) niveles o más; `peaceful` no ataca nunca. No se hereda por `base`. `src/sim/enemies.ts` (`provokedBy`) lo mira solo en reposo: si le pegan, se defiende, y la cohesión de grupo de siempre suma al resto. La mascota (y el lobo invocado) no elige a un monstruo quieto que no atacaría a su dueño. El nivel llega en la referencia del jugador y de los compañeros (`src/sim/participants.ts`, `World`).
- Propuesta aplicada: respetan al fuerte el Duende Tirapiedras y el Duende Escondedor (Pedasol y Cocuyera) y el Comején Raso; es pacífico el Talingo Carterista. Sin aplicar, para el creador: Sato Cimarrón (`melee`), tirapiedras de los llanos (`ranged`) y Curandero de Huesos (`summoner`) respetando al fuerte. Son base de casi todo el juego, y al probarlo fallaron 8 pruebas de otros sistemas (Baluarte, Represalia, hechizos a nivel 50, objetivo de Gallotes) que dan por hecho que atacan a un héroe de nivel alto. El Gallote Pelón sigue agresivo, como lo pide REB-02c. Vida, daño y XP no cambian.
- Pruebas: `tests/sim/caracter01_caracter.test.ts` (agresivo, respetuoso con y sin margen, pacífico de nivel 30, cohesión de grupo, propuesta y lectura de datos).
- Electron: con un Duende Tirapiedras de nivel 2 y el jugador a nivel 8, un Talingo Carterista de nivel 30 y el jugador a nivel 4, y un Sato Jefe de la Jauría de nivel 2. Evidencia en `work/claude-reb14/caracter/` y `work/claude-reb14/cocuyos/shots/caracter-*.jpg`.

## 2026-12-21 · HECHIZO-AVISO, el primer hechizo antes de la primera pelea (Claude, «Inicio y hada»)

- Decisión del creador: «Sí, enseñarlo», anotada en `docs/diseno/00_DECISIONES.md`. PELEAS-01 midió que con solo golpes básicos se muere contra las tijeretas de `a1_despertar`.
- Al lanzar un hechizo de la barra (no el golpe básico) el mundo avisa a la sesión (`spellCast`), que pone la bandera de historia `hechizo.lanzado`.
- Con tutorial, hay un paso nuevo, el 4 de 6: «Lanza el primer hechizo de tu barra», que da un tónico. Va entre el encargo y la pelea. Si el hechizo se lanzó antes, cuenta al llegar al paso.
- Sin tutorial, `src/rpg/spellHint.ts` decide una tarjeta con el estilo de EQUIPO-AVISO: «Lanza tu primer hechizo: Embestida · Pulsa Q, apunta a un bicho con el ratón y haz clic».
  - Sale en la partida nueva cuando ya no queda arma ni prenda por ponerse. Con tutorial, solo acompaña su paso.
  - Se aparta con la mochila, un diálogo o una escena abiertos, y se va para siempre al lanzar.
- Textos en español e inglés y recompensa `PROPUESTA`. No se tocaron cifras de hechizos ni de enemigos, ni `quests.json`.
- Pruebas: `tests/rpg/hechizo_aviso.test.ts` (7; las tres clases) y `tests/rpg/reb19_tutorial.test.ts`, que pasa a seis pasos.
- Electron, partida nueva con la Vanguardia de brasa, en `work/claude-hechizo-aviso/shots/`:
  - `hech-si-*`, con tutorial: «Tutorial 4/6» y la tarjeta junto a las tijeretas. Con Q y un clic sobre la tijereta sale Embestida, la tarjeta se va y el tutorial pasa a 5/6. Gana la pelea en 8,5 s y el encargo queda en 2/2.
  - `hech-no-*`, saltándolo: la tarjeta sale nada más equiparse, antes del encargo. Con Q se va. Gana a las dos tijeretas (2/2) en 26 s, porque Embestida arrastró la pelea hasta un trampero.

## 2026-12-21 · REB-19, tutorial opcional sin bloqueos (Claude, «Inicio y hada»)

- Al cerrar el naufragio de RUMBO-01 sale una tarjeta con dos botones: «Sí, enséñame» y «Saltar el tutorial». Esc salta.
- Cinco pasos en orden fijo: ponerse el arma, ponerse una prenda, aceptar `a1_despertar`, ganar una pelea y probar un oficio.
  - Cada paso da un consumible que ya existe y sale como «Tutorial n/5» bajo la línea de rumbo.
  - Se guarda como banderas de historia y se retoma al cargar. Un paso posterior no cuenta si falta uno anterior.
  - Lógica en `src/rpg/tutorial.ts`; datos en `data/rpg/tutorial.json` (`PROPUESTA`).
- Saltarlo no quita nada: el kit de la clase sigue en la mochila y la tarjeta de EQUIPO-AVISO enseña a ponérselo. Eligio ofrece «¿Me enseñas lo básico?» a quien no lo hace.
  - Sigue la regla del 2026-12-20 (pregunta 4) y no la del 2026-12-04 («inventario vacío»), que la contradice.
- Pruebas: `tests/rpg/reb19_tutorial.test.ts` (11; las tres clases saltándolo llegan con arma). `tests/rpg/rumbo01.test.ts` contesta ahora la pregunta tras el naufragio.
- Electron, partida nueva, Vanguardia de brasa, en `work/claude-reb19/shots/`:
  - `reb19-si-*`: con tutorial;
  - `reb19-no-*`: saltándolo.
  - En las dos se pregunta, se equipa con doble clic en la pieza que brilla, se acepta el encargo y se llega a las tijeretas con Espada corta y Chaleco acolchado.
  - Con tutorial, el seguimiento marca 4/5 al llegar.
- Hallazgo para balance, sin tocar: con solo golpes básicos, la Vanguardia de nivel 1 muere en unos 12 s contra las dos tijeretas del encargo y las deja con 29 y 47 de 60 de vida. No probé con hechizos ni pociones bien usados.

## 2026-12-21 · DUENDES-01, los duendes de la Cocuyera en dos grupos de tres (Claude, «REB-14»)

- Antes: `q_coc_luces` ponía los 6 duendes en un círculo de 4 m, de nivel 4–6, sin tope por el nivel del jugador; los seis atacaban a la vez.
- Ahora: el objetivo de matar admite `spawn.groups` (`src/rpg/contracts.ts`, `content.ts`, `quests.ts`), que reparte por igual a los que faltan. `q_coc_luces` pone 3 en (228, 34), en la orilla oeste de la charca, y 3 en (252, 22), al sureste; entre los dos hay 27 m. Lleva `levelMax` 6, y como en REB-14 nunca pasan del nivel del jugador. El área de caza del mapa pasa a (240, 28) con radio 8. Los duendes ven a 8 m (tirapiedras a 10), no a los 12–14 de su arquetipo de origen (`data/enemies.json`, `PROPUESTA`).
- Medición (`work/claude-reb14/duendes/medir.ts`, bot de REB-02e, campo abierto). Se jugaron las 3 clases a nivel 4, 5 y 6, con 10 semillas. Perfil medio: con 6 juntos, 1 muerte de 90; con 3, ninguna. Peor perfil (sin equipo, sin mascota, esquiva mala): con 6 juntos morían 54 de 90 con la vista de antes (39 con la de 8 m); con 3 de nivel 4–6, 3 de 90 (vanguardia a nivel 4); con 3 topados al nivel del jugador, 0 de 180 (20 semillas). Tablas en `antes.log`, `despues-*.log` y `medicion-*.md`.
- Electron, con un personaje nuevo a nivel 4: al aceptar salen dos grupos de tres de nivel 4 en esos dos puntos. Al llegar por el oeste ataca solo el duende más cercano y el grupo del este sigue quieto a 32–35 m (`work/claude-reb14/cocuyos/shots/duendes-02-pelea-oeste.jpg`).
- Prueba: `tests/rpg/duendes01_grupos.test.ts` comprueba el reparto 3 y 3, la separación por encima de la vista más los radios, la vista y el tope de nivel.

## 2026-12-21 · LOBO-01, caminos seguros (Claude, «REB-14»)

- `data/zones.json` gana `pathClearance` 15 (todas las zonas) y `pathClearance` 40 en las entradas del lobo alfa (Azuero, Canajagua, Sabanas). `src/sim/zones.ts` descarta, al barrer, los puntos a menos de 15 m de un camino; el grupo que lleva un lobo alfa solo nace donde el ancla queda a 40 m más su radio; los miembros tampoco se acercan. `World` pasa la distancia al borde del camino (`pathEdgeDistance`).
- La densidad por hectárea se mantiene sobre el terreno que queda, así que hay menos monstruos de zona: Azuero conserva ~⅓ de sus puntos, Iguanera ~⅔, Sabanas ~¾; Gallotes y Canajagua, todos.
- Pruebas: `tests/sim/lobo01_caminos.test.ts` (mapa de prueba con y sin despeje; recorrido por los caminos de la rebanada sin monstruos a menos de 15 m ni a la vista, y lobos alfa a 40 m o más). `mundoClima` «nacen en grupos» pasa a tres semillas con el mismo umbral por semilla: con menos grupos junto al inicio, la semilla 5 sola sacaba cinco grupos de uno seguidos; el reparto de tamaños es el mismo (45 % de grupos de varios con despeje, 47 % sin él).
- Electron: recorrido de 66 puntos (cada 20 m) por el camino principal del pueblo hacia el este, el de la Cocuyera, los dos que salen de la Fonda, el ramal de (437, 2) y los del este de (634, 244), a nivel 5: ningún monstruo en persecución, ninguno a menos de 16 m y ningún lobo alfa a menos de 60 m. Evidencia en `work/claude-reb14/lobo/` y `work/claude-reb14/cocuyos/shots/lobo-ruta-*.jpg`.

## 2026-12-21 · PELEAS-01 y FLECHA-MED, peleas de la rebanada y Flecha de caza medidas (Claude, «Oficios»)

- Solo medición; `data/` no cambia. Banco de peleas con las tres clases «preparadas», contra normales, grupos, élites y el jefe de su franja (niveles 1–10), en dos modos: hechizos y pociones, y solo golpes básicos.
- Con hechizos, los normales caen en 1–3 s haciendo 0–4 % de daño, y las élites en 2–6 s: tienen el doble de vida que un normal. No hay esponjas. Con solo golpes básicos, la Tejedora tarda el doble que las otras dos clases.
- `a1_despertar`, recién creado: con el kit puesto, solo básicos y sin esquivar, se muere a los 10–15 s (se confirma el hallazgo de «Inicio y hada»). Sin equipar es aún peor. Con hechizos, las tres clases ganan siempre en 4–12 s.
- Flecha de caza, probada en memoria con costes 8, 10 y 12:
  - en una pelea normal la Puntería no se acaba con ningún coste, y desde el nivel 5 la Flecha hace un cuarto o un tercio del daño;
  - en oleadas seguidas se vacía a los 17–27 s con 8;
  - subirla solo limpia menos y no cambia la subida del 1 al 10 (55–61 min con 8).
  - Propuesta: mantener 8. Si se quiere que alterne antes, la palanca es la recuperación de Puntería, que es de 4,5 por segundo en todos los niveles.
- Evidencia: `work/claude-peleas-01/NOTAS.md` y `work/claude-flecha-med/NOTAS.md`.

## 2026-12-21 · PESCA-RITMO, el Pescador sube como los demás oficios (Claude, «Oficios»)

- `data/rpg/professions.json`: `fishingXp` pasa de 10 a 25 por captura (`PROPUESTA`; creador, 2026-12-20, pregunta 8). No cambia cómo se pesca: siguen igual los bancos, la picada, los peces y la XP que baja con la distancia de nivel.
- En el recorrido de oficios, el Pescador del 1 al 10 tarda 85 min (semilla 7) y 83 min (semilla 8); antes tardaba 206 y 203. Leñador 76, campesino 85 y minero 89. También se midieron 20 XP (110 min) y 30 XP (71 min).
- Electron, partida de prueba en la orilla del muelle de Pedasol: la primera captura da «Pescador sube a nivel 2» (0 → 25 XP). `npm test` 6858 en verde; `typecheck` sin errores. Evidencia: `work/claude-pesca-ritmo/` (`NOTAS.md`, `capturas/`).

## 2026-12-21 · PN1-17, siete hechizos hasta nivel 10 comparados (Claude, «Oficios»)

- Solo medición; `data/` no cambia. La propuesta (2 hechizos al nivel 1 y uno a los niveles 3, 5, 7, 9 y 10) se aplicó en memoria con el medidor de la rebanada (semillas 1–3) y con un banco por nivel de 8 semillas contra grupos de su nivel.
- Subida del 1 al 10: 51–73 min hoy y 53–70 con la propuesta; la Tejedora muere algo más. Entre los niveles 2 y 7 las peleas duran 1–4 s más; al 9–10 las tres clases quedan como hoy. Con la propuesta, el Cazador de la semilla 2 se atasca en el Comejenal a nivel 9 (90 min quieto, sin morir), y está sin aclarar.
- Hoy, al cargar, se descartan los hechizos propios de nivel mayor (`src/rpg/character.ts`). Para conservar los de las partidas existentes hay que cambiar la carga al aplicar la propuesta. Evidencia: `work/claude-pn1-17/NOTAS.md`.

## 2026-12-21 · REB-18 parte 2, el nido del Comejenal Mayor se cierra (Claude, «Oficios»)

- Al pasar a «dos bocas» y a «una boca», los rasos vuelven al nido y salen 2 y luego 3 comejenes soldado del nivel del jefe. Mientras vivan, el jefe no recibe daño ni invoca, y el nido se abre como mucho a los 20 y 25 s (`src/sim/bossPhases.ts` `shield`, `src/sim/world.ts` `spawnBossShield`). La vida `PROPUESTA` pasa de 420 a 630 (`data/enemies.json`). La guarida sigue apagada.
- Banco del jefe, nivel 10, 8 semillas, bien jugado: Brasa 54–59 s, Tormentas 72–94 s, Manglar 21–35 s (diferencia de daño entre clases); a medio juego, Brasa y Tormentas pierden a veces. El medidor completo apunta a los guardianes y anota la entrada en cada fase y el tiempo con el nido cerrado (`work/claude-reb18/NOTAS.md`, parte 2; `final/s1`, `final/s2`).
- Pruebas: `tests/sim/reb18_comejenalMayor.test.ts` (12). Electron en `work/claude-reb18/capturas2/`: guardianes ×2 y ×3, jefe que no recibe daño, nido abierto y escudo agotado. `npm test` en HEAD más estos cambios: `npmtest-limpio.txt`.

## 2026-12-21 · SAL-DESPEJE-01, salida de la Cripta despejada (Claude, coordinación de audio)

- Causa del fallo de `audioMazmorra` («música de Azuero restaurada, salida 1/3»): desde MUN-PERSIST-01 al salir se reanuda el mundo guardado, y un grupo de Azuero nacido con el jugador en Raspadura quedaba a 10–12 m de la salida (137.6, 156). Atacaba al aparecer: `field_fight` y vida de 80 a 41 en 6 s. La regla de 24 m solo miraba dónde estaba el jugador al nacer el grupo.
- Creador: «Despejar la salida». `ZonePopulation.clearAround` (`src/sim/zones.ts`) retira los grupos que no pelean con el ancla a menos de `minSpawnDistance` y los manda a renacer, como el cambio al anochecer; `resumeOutdoor` (`src/main.ts`) lo llama tras colocar al jugador. Decisión en `docs/diseno/00_DECISIONES.md`.
- Pruebas: `tests/sim/salDespeje01.test.ts` (3). Electron `audioMazmorra` sin tocar la prueba: 15/15, las tres salidas vuelven a `region:los_santos` (`work/claude-audpul01/salida/`, log y capturas `jl442-*.jpg`).

## 2026-12-21 · PN1-26b (motor), escaleras iguales y salida al vencer al guardián (Claude, «REB-14»)

- Escaleras: la bajada alta usa el diseño de la subida del piso de abajo (`tallStairDesign('up', piso + 1)` en `withTallStairs`, `src/world/dungeon.ts`). En la Cueva las bajadas no cabían como altas: ahora buscan hasta 8 baldosas desde el centro de su sala, dejan una baldosa de margen detrás y pueden ocupar el borde de entrada que su propia sala reservaba; el centro sigue libre (RJ-13). En la Cripta siguen distintas 12 de las 99 bajadas (a los pisos 6, 8, 13, 27, 40, 46, 65, 76, 77, 82, 91 y 98): la del piso 5, que es a mano y corta, y las de pisos donde una de las dos escaleras no cabe alta. Antes no coincidía ninguna, porque cada piso alternaba el diseño por su número.
- Salida: al vencer al guardián aparece a su lado un hilo de retorno (`guardianExitPoint`, `DungeonView.addReturn`), que también sale en el mapa; lleva a la boca, como el de llegada. Se ve también al volver a un piso ya vencido.
- WebGL: «GL_INVALID_VALUE: Program object expected» sale a ráfagas de 12 en el mismo milisegundo, al compilar los primeros sombreadores tras recargar la página; 1 de cada 3 o 4 arranques. No hay pérdida de contexto, así que no viene de 8e9b4a54. Una sonda que vigila todas las llamadas de programas de WebGL no vio ningún uso de un programa borrado durante una ráfaga: el aviso sale del proceso de la GPU. Sin efecto visible. No se arregla; queda la sonda en `work/claude-reb14/cocuyos/probe2.js`.
- Pruebas: `tests/world/pn1_26b_escaleras.test.ts` (falla sin el cambio) y `tests/world/pn1_26b_salidaGuardian.test.ts`.
- Electron, en la Cueva: escaleras antes y después (`esc-antes.jpg`; después, con el centro de cada sala libre, `esc-p*-final.jpg`); bajada por la escalera de terracota hasta su gemela del piso 2 (`bajar.jpg`); guardián del piso 3 vencido, hilo a 3 m y vuelta fuera, junto a la boca (`salida*.jpg`). Evidencia en `work/claude-reb14/cocuyos/`.
- Ficha del guardián original (pregunta 39), sin activar: `work/claude-reb14/cocuyos/GUARDIAN.md`.
- Se devuelve la entrada del 2026-12-20 «REB-14, el mundo vuelve tras reiniciarse la tarjeta gráfica», que `45d9d64d` borró sin querer.

## 2026-12-21 · RUMBO-01 paso 2: naufragio, marca del Socio y línea de rumbo (Claude, «Inicio y hada»)

- La partida nueva empieza con cinco tarjetas sobre negro, con los textos de «Misiones» (`work/claude-pn1-inicio/rumbo01/TEXTOS.md`). Clic, Espacio o Intro siguen; Esc salta. Al cerrarse no vuelven. Los guardados de antes no las ven ni llevan rumbo: todo cuelga de la bandera `rumbo.inicio`, que solo pone `newGame`.
- Banderas de historia en `QuestLog`: se guardan con las misiones (`flags`) y sirven de condición (`flag`) y de acción (`setFlag`) en los diálogos. La lógica pura está en `src/rpg/rumbo.ts` y los datos en `data/rpg/rumbo.json`.
- Marca de la orilla: una espiral en la arena mojada, en (598,213), a 0,26 m sobre el mar (`src/render/shoreMarkView.ts`). El punto de «Vuelve a la orilla donde te encontró» (650,215) está 7 m sobre el mar, tierra adentro; la marca va en la arena mojada más cercana. Al pisarla sale una tarjeta arriba con la firma «su socio».
- Después de la marca, Eligio ofrece «¿Y esa marca de la orilla?» y contesta con la línea de «Misiones». La línea «Rumbo» del seguimiento de objetivos pasa por tres textos: mira la marca, pregúntale a Eligio, aprende la isla. No hay elementos nuevos en el HUD y no se nombra a la persona perdida.
- De paso, la tarjeta de EQUIPO-AVISO se aparta mientras hay un diálogo o una escena abiertos, porque tapaba la ventana de Eligio.
- Pruebas: `tests/rpg/rumbo01.test.ts` (9).
- Electron, partida nueva, en `work/claude-rumbo01/shots/`:
  - r1: las cinco tarjetas;
  - r2: la línea de rumbo;
  - r5: la marca en la arena;
  - r9: la tarjeta de la marca;
  - r10 y r11: Eligio con la pregunta y su respuesta;
  - r12: rumbo final;
  - r13: diálogo sin la tarjeta de equipo.
  - Al recargar, el naufragio no vuelve. Esc lo salta.
- Todos los textos son `PROPUESTA`. Los dos de la opción de Eligio («¿Y esa marca de la orilla?», «Mejor no la piso.») son míos.
- Retoques de EQUIPO-AVISO pedidos por el coordinador. En inglés, la tarjeta salía en español: el nombre de la pieza no se traducía y la caché de la tarjeta no miraba el idioma. Ahora los textos salen de `src/ui/menus/equipHintText.ts`, con prueba en inglés en `tests/rpg/equipoAviso.test.ts`. Además, la tarjeta se oculta bajo la escena de la marca. Electron en inglés: `work/claude-rumbo01/shots/e1-tarjeta-ingles.jpg` y `e2-marca-sin-tarjeta.jpg`.

## 2026-12-21 · PRIN-NIVEL, la historia no se acaba por nivel (Claude, «Misiones»)

- Preguntas 35 y 36 del creador. `QuestLog.storyGate()` busca la siguiente principal (cadena «Acto …») con sus requisitos hechos y sin el nivel. Devuelve su PNJ, el nivel pedido y el tuyo, y hasta tres secundarias disponibles o en curso, ordenadas por cercanía a ese PNJ. El diario la pinta arriba de «En curso» (`JournalPanel.gateCard`). Textos nuevos con su inglés en `en.ui.json`.
- «Medidas ajenas»: Aurelio se queda en la fonda (pregunta 36). El resumen y el último objetivo ya mandan volver a la fonda; antes decían «al final de la línea». El marcador del mapa ya seguía la posición real del PNJ.
- Pruebas: `tests/rpg/prin_nivel.test.ts` (6).
- Electron, en `work/claude-pn1-misiones/prin-nivel/`:
  - n01: nivel 4 en Pedasol, con «Piedras de día · Nivel 5» y tres encargos.
  - n03: a nivel 5 la tarjeta desaparece y la misión está disponible.
  - n04: nivel 6 en la fonda, con «Medidas ajenas · Nivel 8», «Las luces del potrero» primero.
  - n05: nivel 8, con el objetivo «Vuelve a la fonda y habla con Aurelio» y el «?» apagado sobre Aurelio a su lado.

## 2026-12-21 · UI-PUL-01, menú a la izquierda, X del mapa libre y barra sin teclas (Claude, «Mapa e interfaz»)

- «Más» se despliega a la izquierda, en la misma fila (`.sys-menu` en `row-reverse`, `.sys-more` en fila).
- La X de las ventanas a pantalla completa se aparta del menú del sistema: `setReservedCorner` publica `--sys-corner-w` y `.win-fixed > .panel-head > .panel-close` lo esquiva.
- El icono nuevo de Oficios ocupa la misma caja que los demás (30 px en botón de 40); se quitó la ampliación ×1,45 del dibujo antiguo. El PNG no se tocó.
- Los botones de menú ya no pintan su tecla; sigue en la ayuda («Compendio (Num 3)»). «N3» era el 3 del teclado numérico del Compendio: ahora se lee «Num 3».
- Las Piedras Pintadas llegaban al mapa sin traducir: `mapStones` en `src/ui/map/mapFeedLogic.ts`.
- Electron (copia congelada, 1920×1080 y 1100×650): «Más» abierto a la izquierda de la fila; la X del mapa queda a la izquierda de los botones, es lo que hay bajo el puntero y un clic real cierra el mapa; 0 teclas en los botones. Evidencia en `work/claude-mapa-principales/ui-pul01-*.jpg` y `ui-pul01.js`.
- Los cambios de CSS, `windows.ts`, `keybindings.ts`, `hud.ts` y la primera prueba entraron en `45d9d64d` (otra sesión); aquí van la traducción de las piedras, el ancla corregida de la prueba (la ayuda se arma una línea antes del botón) y los documentos.

## 2026-12-21 · PN1-26c, llave y guardián de la Cueva de los Cocuyos (Claude)

- La Cocuyera tenía un solo bicho: la zona mide unas 0,35 ha y la densidad era 3/ha. Con 18/ha (PROPUESTA) salen unos 6 duendes de nivel 4–6.
- Llave de la Cueva (`cueva_key`). La sueltan los bichos nacidos en La Cocuyera con probabilidad 0,2 (`drops` de zona en `data/zones.json`, `rollZoneDrops` en `src/sim/zones.ts`). La Cueva la gasta al entrar.
- Pregunta 40 (creador): la primera la da `q_coc_cerro` al aceptarse, y hay protección contra rachas: tras 9 bichos seguidos sin llave, el siguiente la suelta (`pity`, PROPUESTA). La racha se guarda con el personaje (`dropStreaks`). Medida con semillas: sin protección, media 5,0 y peor caso 44 bichos; con ella, media 4,5 y nunca más de 10 (`llave-medida.txt`).
- Guardián «Tito Farol» (provisional) delante de la boca, en `entranceNpc`, como Berto en la Cripta; textos en inglés. En (272, 40) el arco lo tapaba y se movió a (270, 41.5).
- Electron: 2 llaves en 65 s de caza; el guardián abre y se entra al piso 1 gastando una; con la racha puesta en 9, el primer bicho suelta la llave. Pruebas en `tests/rpg/pn1_26c_llaveCueva.test.ts`. Evidencia en `work/claude-pn1-misiones/pn1-26c/`.
- El código y los datos entraron en `45d9d64d`, que hizo otra sesión llevándose también archivos ajenos.

## 2026-12-21 · XP-TOPE, tres alternativas de límite a la XP por muerte (Claude, «Oficios»)

- Por qué pasa: la XP base del monstruo crece con su propio nivel y el bono por reto la multiplica hasta ×1,6. En grupo, el bono usa la suma de niveles del grupo. A nivel 9, un `baru_lookout` de nivel 45 da 19 282 XP (237 % de un nivel); tres quetzales de nivel 26, 30 087.
- Alternativas en `src/rpg/xpCap.ts`, que el juego no usa: A, techo de un cuarto de nivel por muerte; B, por encima de jugador +3 la XP baja con el coste del nivel del monstruo; C, saturación suave hacia medio nivel. El medidor las aplica con `--tope-xp A|B|C`.
- En la rebanada ninguna cambia el ritmo: semillas 1 y 2, del 1 al 10 en 50–58 min, principales 38–39 %. A y C solo recortan muertes del nivel 1, menos de 40 XP por partida; B no recorta nada.
- Casos extremos a nivel 9 contra nivel 45: A 25 %, B 10 %, C 50 % de un nivel. Los retos de +2 y +3 quedan intactos desde el nivel 4. Recomendación para el creador: A + B; el límite es por muerte, no por combate.
- Pruebas: `tests/rpg/xpTope.test.ts` (9), `tests/rebanada` (7). Tabla en `work/claude-pn1-oficios/xp-tope/TABLA.md`. No es jugable, así que no hay prueba en Electron.
## 2026-12-21 · EQUIPO-AVISO y RUMBO-01 paso 1 (Claude, «Inicio y hada»)

- EQUIPO-AVISO: al tener en la mochila arma o ropa que se puede poner en una casilla libre, sale abajo una tarjeta «Equípate: <pieza>» con su icono. Dice cómo abrir la mochila y cuántas piezas más esperan; con la mochila abierta, la pieza brilla. Un clic en la tarjeta abre la mochila. Se va sola al equiparse, y no avisa de anillos, amuletos, amuletos de fortuna, piezas de nivel superior ni casillas ocupadas. Es estado derivado (`src/rpg/equipHint.ts`), no se guarda. El código entró en master con `45d9d64d`; aquí se añade el singular («Y 1 pieza más espera…»). Textos de la tarjeta `PROPUESTA`.
- Electron, partida nueva con la Vanguardia de Brasa: sale «Equípate: Espada corta», brilla en la mochila, el doble clic real la equipa, pasa al chaleco y, con todo puesto, la tarjeta desaparece. Evidencia: `work/claude-equipo-aviso/shots/` y `aviso.log`. Vitest `tests/rpg/equipoAviso.test.ts` 11/11.
- RUMBO-01, paso 1: propuesta del compañero o compañera de travesía en `work/claude-pn1-inicio/rumbo01/COMPANERO.md`, a revisión del creador. Para el paso 2 se pidieron a «Misiones» los textos del naufragio, la primera pista y la línea de rumbo.

## 2026-12-20 · REB-14, el mundo vuelve tras reiniciarse la tarjeta gráfica (Claude)

- El dibujo ya no se para: el fotograma que llega con el contexto recién perdido se descarta en vez de romper el bucle (`src/app/frameLoop.ts`). Con el contexto sano, un error sigue saliendo.
- La vegetación vuelve: cada trozo que comparte índices con su especie toma el índice rehecho (`src/render/sharedGeometry.ts`). Sin esto, árboles, arbustos y hierba no salían.
- Las piezas de modelo (rocas, casas) vuelven: sus mallas de origen viven fuera de la escena y Babylon no las rehace. Se suelta su búfer de instancias y se baja `_isActive`, que el fotograma perdido dejó en verdadero y las sacaba del dibujo para siempre (`src/render/contextRestore.ts`).
- Sin guardar otra vez copias de mallas en memoria.
- Electron, reinicio forzado con `WEBGL_lose_context`: las 98 mallas que se dibujaban antes se dibujan después, mismo aspecto (`shots/ctx-comparar.jpg`; sin el arreglo de la vegetación, `shots/ctx-sin-shared.jpg`). Pruebas: `tests/app/arq06_frameLoop.test.ts`, `tests/render/reb14_contexto.test.ts`, `tests/render/perf01_geometriaCompartida.test.ts`. Evidencia en `work/claude-reb14/principales/`.

## 2026-12-20 · CDX-PN1-04, conjunto inicial de Iguanera (Codex)

- Diseño y modelado de las seis piezas en Blender, con ajuste a cada héroe y seis iconos originales. Los seis editables y las dos láminas UHD están en `work/codex-cdxpn1-04/`. Regeneración con `scripts/blender/set_iguanera.py` y respaldo del catálogo mediante `iguanera_respaldo.py` y `catalogo_iguanera.py`.
- Integración autorizada por el creador como prueba visual. Se corrige el reconocimiento de las mallas de varios materiales y se conserva el pantalón bajo las botas y el cinturón. Cada partida de prueba del conjunto prepara las seis piezas, sin bonificaciones ni recompensas normales. El catálogo rígido queda en 99.945 triángulos, dentro de su límite de 100.000.
- Comprobación: seis GLB con los 68 huesos originales y pesos normalizados, error máximo de matrices de enlace 0,0000054. Electron verificó cinco héroes en una primera pasada y la Cazadora en la partida real desde el menú, donde también aparecen las seis combinaciones. Evidencia: `validacion.log`, `electron-final/`, `electron-preset-visible/` y `lamina_heroes_4k.jpg` bajo la carpeta de trabajo. Falta aprobación visual y definir el reparto normal del set por misiones. Vitest: 6.787 pruebas aprobadas y una pendiente de la suite existente; typecheck, build y docs:check correctos.

## 2026-12-20 · Rumbo de la rebanada: respuestas 1–40 y tablero P0–P3 (Claude, coordinador)

- El creador respondió a las 40 preguntas y fijó una meta única: la primera hora, del nivel 1 al 10. Su texto está íntegro en `historico/RESPUESTA_CREADOR_2026-12-20.md`; el resumen va en `diseno/00_DECISIONES.md`.
- `TAREAS.md` queda en un tablero corto por prioridad, de P0 a P3, con la regla de aceptación nueva: evidencia en Electron y un informe de cinco puntos. Lo demás pasa a «En pausa», sin borrarse; el tablero anterior está íntegro en `historico/TAREAS_HASTA_2026-12-20.md`.
- `ACCIONES_CREADOR.md` se queda sin preguntas abiertas. Solo lista las entregas que llegarán al creador y las pruebas de la rebanada. Las preguntas respondidas están en `historico/ACCIONES_CREADOR_HASTA_2026-12-20.md`.

## 2026-12-20 · MAPA-MAZ-01, bocas de mazmorra en el mapa (Claude)

Código en `3d2c26b2`.

- `dungeonLandmarks` (`src/ui/map/mapFeedLogic.ts`) saca una marca por mazmorra del registro (`loadDungeons`, su `entrance`), con el dibujo de mazmorra que ya tenía el mapa: la Cueva de los Cocuyos en (272, 40) y la Cripta en (141, 156). Las bocas se ven aunque la zona siga sin explorar (`known` en `MapLandmark`).
- Nombre al pasar el ratón: en el mapa grande, la etiqueta de siempre; en el minimapa, el título del lienzo. Se añade «Cueva de los Cocuyos» → "Cocuyo Cave" a `en.content.json`, y `tests/data/i18nContent.test.ts` ahora lee también `data/dungeons/cueva_cocuyos/dungeon.json`: sin él daba por huérfana esa clave, y los demás textos de la Cueva ya estaban traducidos.
- Electron: en el minimapa, junto a la Cueva, el título dice «Cueva de los Cocuyos» y en inglés "Cocuyo Cave"; en el mapa grande en inglés se leen «Cocuyo Cave» y «Tulivieja Crypt» (`mazmorras-minimapa.jpg`, `mazmorras-mapa-en.jpg`).
- Prueba que fallaba antes: `tests/ui/mapaMaz01_bocas.test.ts`. Vitest completo, `tsc`, `build` y `docs:check` en verde.

## 2026-12-20 · MAPA-RUTA-03, seguimiento en inglés y aviso en combate (Claude)

- **Seguimiento en inglés**: ya usaba `objectiveText` de `questFormat.ts` (arreglado por Misiones en `10a4d454`), pero solo se repintaba si cambiaba la misión o su avance, así que al cambiar de idioma se quedaba el texto de antes. La clave de repintado lleva ahora el idioma (`questViewLogic.ts`). En Electron: «Frigatebirds pecking at your things 0/2» (`seguimiento-en.jpg`).
- **Aviso en combate**: `index.ts` buscaba `.combatant`, una clase que la barra de combate no usa. Ahora `setWorld` guarda `inCombatFrom(list)` (`banners.ts`), con los enemigos que te persiguen. En Electron, con un sato grande al lado, el aviso sale con la clase `combat` y dura ≈1,8 s; sin enemigos, ≈3,3 s (`aviso-combate.jpg`, `aviso-sin-combate.jpg`).
- Pruebas que fallaban antes del arreglo: `tests/ui/questViewLogic.test.ts` y `tests/ui/mapaRuta03_avisoCombate.test.ts`. Vitest completo, `tsc`, `build` y `docs:check` en verde.

## 2026-12-20 · PN1-06, piedras y estacas que nombran los textos (Claude)

- Sustitutas hasta CDX-PN1-01, con modelos del juego: la Piedra de los cangrejos (la Piedra Pintada, sin cristal ni viaje), la piedra plana de los duendes y las cuatro estacas (poste afilado de 1,66 m).
- Los puntos de las misiones no cambian y siguen pisables. La Piedra queda a 7,6 m del suyo, porque el camino termina justo en él.
- Pendiente: si la tarjeta gráfica se reinicia, el mundo sigue quedando vacío.
- Pruebas: `tests/world/pn1_06_piezas.test.ts`. Fotos en `work/claude-reb14/principales/shots/`.

## 2026-12-20 · PN1-06, la lancha solo sale si se pide (Claude)

- Solo embarca un clic en el casco de la lancha o «Vamos.» en la charla con Nena. Pulsar el muelle es andar.
- Se desembarca lejos del punto de subida, en los dos muelles. El pasaje sigue en 10 monedas.
- Si se vuelve por la Piedra, la lancha está en el muelle de esa orilla.
- `tests/world/iguanera.test.ts` exigía desembarcar justo en el punto de embarque, que era el fallo. Ahora exige el mismo muelle, fuera del radio de embarque y a menos de 12 m.
- Evidencia en `work/claude-reb14/principales/`.

## 2026-12-20 · MAPA-RUTA-02, cuatro fallos de las principales (Claude)

- Los objetivos de pesca aceptan `site` (opcional): la flecha va a ese estanque. Los datos los puso Misiones en `4f7cd0a0`.
- El seguimiento de misiones sin sitio guardado se coloca bajo el minimapa, y se recoloca si este se mueve o cambia de tamaño. Lo que guardó el jugador no se toca.
- El aviso de misión y los mensajes salen bajo la barra de zona: la cola de arriba ignoraba lo que fija el perfil.
- Opciones dice que el idioma cambia al momento, también en la partida (comprobado en Electron).
- Electron a 1920×1080, 1280×720 y 1024×640, con el perfil por defecto y con uno guardado: `work/claude-mapa-principales/`. Flecha en Electron: `a1_cruce` apunta a (800, 240) y `q_ofi_pesca` a (752, 214) (`flecha-*.jpg`).

## 2026-12-20 · REB-14, memoria del mundo (Claude)

- El detalle del suelo ya no guarda en memoria una copia de lo que está en la tarjeta gráfica. Si la tarjeta se reinicia, se hornea otra vez.
- Los bancos de peces comparten la geometría de sus aros y peces. El terreno comparte los índices por nivel de detalle y, como Panamá lejano, usa arreglos con tipo.
- Copias de mallas en memoria en el pueblo: 206 → 133 MB, con el mismo aspecto.
- Pasar de página no deja nada vivo: cuatro vueltas por las esquinas, mallas, materiales y geometrías fijos desde la segunda. Terreno, agua y luciérnagas casi no gastan CPU, así que no se tocan.
- Encontrado, sin corregir: si la tarjeta gráfica se reinicia, el bucle de dibujo se para y el mundo queda vacío. Ya pasaba antes.
- Pruebas: `tests/render/reb14_mundoMemoria.test.ts`. Evidencia en `work/claude-reb14/perf/RESULTADOS.md`.

## 2026-12-20 · REB-16, principales 1–10 recorridas en Electron (Claude)

- Las siete principales se aceptan, se cumplen, se entregan y pagan lo que dice `data/`, en una partida nueva y en orden. Los enemigos pedidos aparecen donde señala el mapa. Única ayuda: XP dada a mano del nivel 6 al 8 antes de `a1_estacas`, así que ese tramo no cuenta como jugado.
- Corregido: con el juego en inglés, los objetivos con cuenta y los objetos de la recompensa salían en español.
- Corregido: el cartel de los PNJ no se traducía. Ahora sale en el idioma actual y cambia al cambiarlo.
- Consejos de carga: en 10 entradas a la Cueva de los Cocuyos no sale ninguno de la cripta; en la Cripta sí salen.
- Pendiente en otros archivos: faltan en el mundo las piedras y estacas que nombran los textos, la flecha de pescar va al estanque más cercano y un clic junto al muelle vuelve a zarpar y cobra.
- Pruebas: `tests/ui/questFormat.test.ts` y `tests/render/npcVisualLogic.test.ts`. Tabla por misión en `work/claude-pn1-misiones/principales-1-10/INFORME.md`.

## 2026-12-20 · UI-VEST-01, selección de personajes y accesos ilustrados (Codex)

- Vestíbulo y creador con ilustración de Iguanera, piedra de presentación con rosa de los vientos, controles y botones de acción rediseñados. La clase y las opciones de personalización conservan sus datos.
- Crear guarda en una ranura libre; se selecciona un héroe guardado y se entra con Jugar. Se preserva la gestión de guardados y se protege una ranura ilegible de sobrescritura automática.
- Los accesos del jugador y sus cabeceras comparten iconos de color fijo. Opciones, menú general y utilidades de interfaz usan los glifos temáticos.
- Electron: `frontRoster` 9/9 y `frontRoster4k` 8/8, sin errores de consola. UHD 3840 × 2160, escala 200 % y lienzos 3D con su resolución física (1:1); además se comprueba la disposición 720p–1080p. Evidencia y logs en `work/codex-ui-personajes/`.
- Revisión del creador: Oficios pasa de herramientas finas cruzadas a caja artesanal con martillo y hoz, de silueta compacta. PNG original RGBA de 256 px con caja segura 220 px. El HUD y la cabecera comparten el mismo icono; comparativa en `work/codex-icono-oficios/comparativa.png`. Electron `frontRoster` 10/10 y consola limpia, captura `work/codex-icono-oficios/qa/hud-professions.jpg`.

## 2026-12-20 · MAPA-RUTA-01, caminar desde el minimapa (Claude)

- El mundo 3D ya no dibuja la línea amarilla de la ruta. Solo queda la marca del destino, también cuando el clic fue en el minimapa.
- El minimapa dibuja en blanco la ruta real del jugador, con sus desvíos, venga el clic de donde venga. Se acorta al avanzar y desaparece al llegar. La opción «Mostrar la trayectoria» (F4) ahora enciende y apaga esta línea.
- Clic en el minimapa con el botón de caminar: el personaje va a ese punto con la misma orden que el clic en el suelo. Anula lo que estuviera pendiente (hablar, entrar, bajar una escalera). Alt sigue sirviendo para mover la ventana y no camina.
- Si el punto no se puede pisar (mar, muro, zona sin cargar), se va al suelo más cercano retrocediendo hacia el jugador (`minimapWalkTarget`).
- El doble clic ya no abre el mapa grande: para eso están ▦ y la M.
- Coste: 1024 clics simulados desde 8 piedras, a 96–259 m (lo más lejos que llega el minimapa), todos con ruta; el peor, 44 ms una sola vez por clic. Quieto, 0 dibujos por segundo.
- Pruebas: `tests/ui/mapaRuta01_minimapa.test.ts`. Electron: norte fijo, girado, zoom mínimo y máximo, ventana no cuadrada, interfaz al 130 %, Cueva de los Cocuyos y banco (`work/claude-mapa-ruta01/`).

## 2026-12-20 · REB-05, el medidor se queda en la rebanada y completa tres misiones más (Claude)

- El medidor ya cuenta el faro como isla, sube Pescador para la anguila, paga el pasaje y lleva a Nena en la lancha. `s_igu_anguila`, `c_hilo_suelto` y `c_plumas_arena` se completan cuando la clase las tiene.
- Acabadas las principales, caza en el Comejenal. Antes paseaba al azar y salía de la rebanada, así que el tramo 9→10 no era fiable.
- Resultado, en minutos simulados del 1 al 10, semilla 1 / semilla 2: ember_vanguard 46 / 51, storm_weaver 57 / 54, mangrove_hunter 57 / 51. Hay de 1 a 4 muertes, todas a nivel 9. Las principales dan el 39 % de la XP en las seis ejecuciones y el tramo 9→10 se lleva 25–35 min.
- Corrección: la primera medición decía 39 % en todas, pero en storm_weaver, semilla 2, era el 23 %. Paseando llegó a Ocú y mató a un `baru_lookout` de nivel 45, que le dio 19 282 de XP y la subió del 9 al 11.
- El Comejenal mayor cae al primer intento en las seis, en 8–25 s. Ninguna cifra del juego cambia.
- Pruebas: `tests/rebanada/medidor.test.ts` (7). Informes en `work/claude-reb05/v2/`.

## 2026-12-20 · REB-18, el Comejenal mayor con fases que pegan (Claude)

- Cada fase del jefe suma un ataque avisado, gracias al campo nuevo `minPhase` de los hechizos enemigos:
  - desde el principio, Temblor del comejenal a su alrededor (copia de «Losa que tiembla» de `crypt_warden`);
  - desde «dos bocas», Galería en línea hacia el jugador (copia de «Lanza de osario»);
  - desde «una boca», Derrumbe del comejenal a los pies del jugador (copia de «Derrumbe» de `grave_brute`).
- La invocación de rasos sigue igual. Las cifras son `PROPUESTA` y los nombres, provisionales. No cambia ninguna cifra existente.
- Su guarida en el claro (380, 90), a nivel 10, está en `data/bosses.json` con `encendido: false`. Apagada, el juego no cambia.
- `npm run rebanada:medir` pelea contra él al llegar al 10. Las tres clases ganan al primer intento con las semillas 1 y 2, en 6–30 s y con vida mínima del 39–94 %. La táctica que gana es ir al jefe: si el bot pega primero a los rasos, pierde. Con las cifras heredadas el combate es corto; alargarlo pide cifras del creador.
- Pruebas: `tests/sim/reb18_comejenalMayor.test.ts` (9) y la sección del jefe en `tests/rebanada/medidor.test.ts`. Electron: un aviso de cada fase en `work/claude-reb18/capturas/`. Notas: `work/claude-reb18/NOTAS.md`.
- El hilo narrativo de las cinco principales espera a RUMBO-01.

## 2026-12-20 · Consejos de carga por mazmorra y atascos del bot de REB-05 (Claude)

- Los dos consejos de carga que nombran la cripta ya solo salen al cargar la Cripta. La Cueva de los Cocuyos y los viajes muestran los demás; la Cripta conserva el mismo orden de antes. Prueba: `tests/ui/loadingScreenLogic.test.ts`.
- Atascos del bot (`work/claude-reb05/NOTAS.md`):
  - `s_igu_anguila` era un fallo del juego. Desde PN1-19 la anguila (nivel 4) no pica por debajo de Pescador 4, y la misión no lo decía. Ahora el objetivo y el texto de progreso lo dicen, con inglés. Prueba: `tests/rpg/reb05_pescaNivel.test.ts`. No cambia ninguna cifra.
  - `c_hilo_suelto` y `c_plumas_arena` son fallos del medidor, no del juego. El bot solo cuenta como isla las zonas `iguanera` e `iguanera_muelle`, y las dos misiones llevan a `iguanera_faro`. Desde tierra firme intenta llegar andando y se queda en el muelle de Pedasol. Se avisó a REB-05 (`scripts/rebanada/medidor.ts` no es de esta sesión).

## 2026-12-20 · RD-06, descripción del muro y dudas (Claude)

- Retroceso helado dice lo que hace: «Hiela en cono, retrocede y deja un muro de hielo que corta el paso.» (en inglés, *Chills in a cone, leaps back and leaves an ice wall that blocks the way.*). Es PROPUESTA y sigue en `data/rpg/spells.json` y `data/i18n/en.content.json`.
- Estero helado y Flecha de brea no se hicieron, porque piden decisiones que el sistema no resuelve solo. Las dos son círculos en el punto apuntado con una zona que daña. Un muro sólido ahí echa a los enemigos de la zona, y en el estero choca con el suelo resbaloso de su diseño. La duda está en la fila de RD-06 de `TAREAS.md`.

## 2026-12-20 · PERF-01, los recursos del mapa quedan congelados (Claude)

- El motor recalculaba en cada fotograma la matriz de 242 mallas de recursos (piezas y envolturas invisibles para el clic) que no se mueven. Ahora se calculan una vez y se congelan (`gatherView.ts`), y se recalculan al agotarse o volver, porque cambian de tamaño.
- Mallas quietas sin congelar (build): pueblo 798→558, Iguanera 679→437. Se ven igual: lleno, agotado (encogido y gris) y de vuelta.
- Prueba: `tests/render/perf01_recursosCongelados.test.ts`. Evidencia: `work/claude-perf01/sonda-congelar-antes.json`, `sonda-congelar.json`, `recurso-lleno.png`, `recurso-agotado.png`, `recurso-vuelve.png`.

## 2026-12-20 · PERF-01, el cambio de zona ya no acumula memoria (Claude)

- Seis vueltas por las piedras Iguanera, Pedasol, Chitré, David y Raspadura (build): el heap subía unos 55 MB por vuelta (606→978 MB) con el mismo número de mallas.
- Causa: 8.271 de 20.550 mallas ya soltadas seguían vivas, todas trozos de vegetación. Babylon apunta cada malla en el `meshMap` del material de profundidad que le da `windDepthMaterials.ts` (viento y oclusión), y `dispose()` solo la borra del material principal.
- Arreglo: al liberarse la malla se borra también de esos materiales. Ahora 613→671 MB, plano desde la segunda vuelta. No cambia nada visible.
- Prueba: `tests/render/perf01_profundidadSueltaMallas.test.ts`. Evidencia: `work/claude-perf01/sonda-zonas-antes.json`, `sonda-zonas.json`, `sonda-retenedor.json`.

## 2026-12-20 · REB-05, medidor de la rebanada del 1 al 10 (Claude)

- Encargado por el coordinador: el borrador de Codex del 2026-12-01 (`scripts/rebanada/`, `tests/rebanada/`) seguía compilando con el código de hoy, pero el bot se quedaba en nivel 4–7 a las dos horas.
- La causa estaba en `scripts/balance/bot.ts`: el bot guardaba para siempre el aviso de un enemigo que desaparecía a media carga (página descargada, reaparición), y `dodge()` le hacía esperar sin atacar. Ahora olvida esos avisos. En la arena de equilibrio no cambia nada. Prueba en `tests/balance/bot.test.ts`.
- Resultado, en minutos simulados del 1 al 10, semilla 1 / semilla 2: ember_vanguard 55 / 59, storm_weaver 76 / 55, mangrove_hunter 75 / 63. Hay 0 o 1 muertes, y las principales dan el 39 % de la XP (en storm_weaver, semilla 2, el 23 %). El tramo 9→10 se lleva 25–45 min. No cambia ninguna cifra. Cifras sustituidas por la segunda medición, más arriba.
- El bot no hace la recolección ni la fabricación de las misiones de oficio, ni la Cueva de los Cocuyos (son pasos manuales). Se atasca en tres misiones opcionales.
- Evidencia: `work/claude-reb05/INFORME.md`, `medicion.json`, `semilla2/` y `NOTAS.md`.

## 2026-12-20 · PERF-01, el minimapa no se repinta si nada cambió (Claude)

- Encargado por el coordinador dentro de PERF-01; «PN1 · Mapa» deja `src/ui/map/minimap.ts`.
- Antes se repintaba unas 25 veces por segundo aunque el jugador estuviera quieto: el lienzo se rasterizaba y se subía a la GPU cada vez, y `getBoundingClientRect()` obligaba a recalcular el diseño de la página en cada dibujo.
- Ahora `src/ui/map/minimapRedraw.ts` compara todo lo que se pinta (jugador, cámara, marcadores, niebla, banderas, zoom, tamaño, idioma y colores del tema) y solo repinta si algo cambió. El ancho en pantalla se mide cuando un `ResizeObserver` avisa de que la caja cambió (también con la escala de la interfaz o la densidad de píxeles).
- Build, pueblo, quieto: 25→0 dibujos por segundo. Un repintado forzado da el mismo dibujo píxel a píxel. Al girar la cámara o al moverse sigue repintando. En el Mac, con otras sesiones cargando la máquina, la diferencia de fps queda dentro del ruido; en dev ocultar el minimapa daba unos 11 fps.
- Prueba: `tests/ui/perf01_minimapaSinRepintar.test.ts`. Evidencia: `work/claude-perf01/sonda-minimapa-antes.json`, `sonda-minimapa-despues.json`, `sonda-minimapa-mueve.json`.

## 2026-12-20 · PN1-26, la cadena de la Cocuyera en Electron (Claude)

- Recorrido en una ventana propia con clics reales: Chelo da «luces» y los seis duendes cuentan; la charca de día no vale y de noche sí; Cleta da la cueva, y llegar al piso 3 cumple «el fondo». Ella entrega el frasco y el hada sale al destaparlo (+200, +200 y +300 XP, como dicen los datos).
- Corregido: el objetivo de los duendes decía «Duendes ladrones», pero desde REB-16 cuentan los dos. Ahora es «Duendes de la Cocuyera», con inglés.
- Hallazgos que no son de esta sesión: seis duendes juntos matan a nivel 6 (pregunta en `ACCIONES_CREADOR.md`); un lobo alfa de nivel 6 en el camino de la Fonda; el consejo de carga de la Cueva habla de «la cripta».
- Atajos de QA y capturas: `work/claude-pn1-misiones/pn1-26/ELECTRON.md` y `shots/`.

## 2026-12-20 · RD-06, muro de Retroceso helado (Claude)

- Nuevo efecto `wall` (`src/sim/walls.ts`): un rectángulo temporal que marca celdas `TEMP` en la rejilla de navegación. El A*, la línea de visión y el deslizamiento lo respetan sin código aparte. Los muros que se solapan cuentan sus celdas, y las marcas se reponen cada paso para sobrevivir a la recarga de páginas.
- `frost_recoil` lo deja donde estaba el lanzador, atravesado hacia donde apuntó: 4 × 0,8 m durante 4 s, todo `PROPUESTA` en `data/rpg/spells.json`. Daño (6–8) y coste (16) no cambian. Al levantarse, saca a quien quede dentro hacia su lado, y los enemigos cercanos recalculan su ruta.
- Vista: un bloque de hielo translúcido que sube y se hunde (`src/render/fx/spellFx.ts`).
- Pruebas: `tests/sim/rd06_muroHelado.test.ts` (bloqueo, solape, A* que rodea, enemigo que no lo cruza y llega al jugador, caducidad, cifras de daño y coste).
- Electron: `work/claude-rd06/shots/rd06-*.jpg`. En el recorrido, dos satos rodean el muro por las puntas sin entrar nunca, y el muro se va a los 4 s.
- Pendiente del creador: la descripción todavía habla de un cono (cambiarla pide el inglés de `en.content.json`). Estero helado y Flecha de brea no se hicieron.

## 2026-12-20 · CDX-PJ-V2-MONT, postura de jinete (Codex)

- Los giros locales fijos cruzaban las piernas de los rigs VRoid. Se orienta cada segmento por su dirección anatómica, se abre más en aves y se centra la pelvis en el asiento animado. Se calibraron los nueve lomos en Blender y se desplazó el asiento hacia el centro en caballo, mula y tapir. Brazos con pose de montar durante reposo; hechizos y desmontar conservan sus animaciones. Evidencia `work/codex-jinete-vroid/`, 54 combinaciones verificadas de los huesos reales y vistas de seis combinaciones en Blender. Se verificaron además las 54 combinaciones en Electron, el despegue con la Falcopama y desmontar.

## 2026-12-20 · REB-16, «Despertar» con tijeretas (Claude)

- `a1_despertar` pide `tijereta_ladrona` (familia gallotes, nivel 1, cifras de `melee`), como decía su diseño. Sigue con el tope de nivel 1 y sin cambios de XP ni recompensas.
- Sus textos pasan de «satos» a «tijeretas» y el inglés las llama *frigatebirds*. El id interno de la fase («satos») no cambia, para no tocar guardados.
- `scripts/qaElectron.mjs` (`rebanadaRecorrido`) pelea contra tijeretas en esa misión.
- Pruebas: `tests/rpg/pn1_misiones.test.ts` (los de la misión son tijeretas) y el bloque «REB-16» de `reb04_misiones`.
- `s_ped_escondite` no se toca: es secundaria. La idea (`duende_escondedor`) queda en la fila de REB-16.

## 2026-12-19 · PERF-01, las mazmorras no dejan nada al salir (Claude, «REB-14»)

- 10 entradas y salidas de la Cueva de los Cocuyos y de la Cripta (pisos 0→1→2), medidas en Electron por CDP tras forzar el GC. Antes, cada vuelta dejaba 5–6 materiales y 3 texturas huérfanos, y el heap de la Cripta subía 477→504 MB. Ahora materiales, texturas y mallas no se mueven (Cueva 652/429, Cripta 643/431) y la Cripta queda en 449→460 MB, sin objetos de escena nuevos.
- Había cuatro retenedores: el halo dorado borraba solo su clon y no el material original; `dStairMat` se creaba sin escalera baja; la lista estática de `OcclusionPlugin` guardaba los materiales borrados; y la lista de sombras guardaba las mallas de los PNJ de la cripta. Se encontraron con una instantánea del heap que marca las mallas ya borradas. El aspecto no cambia.
- Prueba `tests/render/reb14_mazmorraSinFugas.test.ts`: falla las 3 sin los arreglos y pasa con ellos. Evidencia: `work/claude-reb14/perf/RESULTADOS.md`, `fuga-antes.log`, `fuga-despues2.log`, `retiene1.log`.

## 2026-12-19 · PERF-01, RAM y CPU (Claude)

- Medido en el Mac (Electron, 1920×1080), en dev y en build, con `work/claude-perf01/medir.mjs`. Ese script también sirve en Windows; ver `WINDOWS.md`.
- Causa principal: cada trozo de vegetación duplicaba los vértices de su especie para tener su propio búfer de instancias, unos 450 MB en el pueblo.
  - `src/render/sharedGeometry.ts` los comparte.
  - Prueba: `tests/render/perf01_geometriaCompartida.test.ts`.
- `vegetationView`: los trozos apagados salen de `scene.meshes`. Babylon llamaba a `isReady()` en cada uno en cada fotograma.
- `gltfCharacter`: peso -1 cuando un clip suena solo. Se acaba la mezcla tardía de unas 200 pistas por personaje.
- `enemyView`: el número de vida se crea una vez y se redibuja solo cuando cambia.
- Build, antes → después:

  | Escena | Heap | RSS total | Mallas en escena |
  |---|---|---|---|
  | Pueblo | 1138 → 721 MB | 2537 → 1409 MB | 4626 → 2815 |
  | Piso 1 | 1257 → 782 MB | 3371 → 1056 MB | 5083 → 1558 |

  - JS por fotograma en el pueblo: 11,3 → 10,6 ms.
  - Draw calls iguales: el aspecto no cambia.
- Fugas: 5 min andando y 10 entradas a la cripta sin crecimiento del heap tras el GC.
- Evidencia: `work/claude-perf01/RESULTADOS.md`, los `medida-*.json` y los `cpu-*.cpuprofile`.
- Minimapa: ocultarlo da unos 11 fps. Se propuso a «PN1 · Mapa» (`PROPUESTA_MINIMAPA.md`).

## 2026-12-19 · WIN-01, las piezas apagadas ya no se repasan (Claude, PC con Windows)

- Babylon comprobaba los materiales de todas las piezas antes de mirar si estaban encendidas. En el pueblo son 4.643, con 2.405 apagadas. `src/render/meshCandidates.ts` descarta primero las apagadas.
- Esa comprobación también preparaba sus sombreados por adelantado. Se conserva por turnos, 32 piezas por fotograma, para que encender una no dé un tirón.
- Se dibuja lo mismo: en las cuatro medidas, la lista de piezas activas es idéntica con y sin el cambio. Prueba: `tests/render/win01_mallasApagadas.test.ts`.
- Medido en la misma partida, alternando antes y después (mediana de 3 muestras de 5 s):

| Zona | Tamaño | fps antes → después | p95 ms | Repaso, ms por fotograma |
|---|---|---|---|---|
| Pueblo | 3440×1440 | 37,9 → 41,6 | 33,9 → 29,0 | 7,6 → 6,4 |
| Pueblo | 1920×1080 | 36,8 → 40,1 | 33,5 → 30,6 | 8,3 → 7,0 |
| Iguanera | 3440×1440 | 48,0 → 50,9 | 27,1 → 24,6 | 5,8 → 4,8 |
| Iguanera | 1920×1080 | 39,9 → 45,5 | 34,2 → 27,2 | 6,8 → 5,8 |

- El objetivo de 60 fps sigue sin alcanzarse. Evidencia en `work/claude-win-mallas/`.

## 2026-12-19 · PN1-21, recorrido de oficios del 1 al 10 en Iguanera (Claude, «Oficios»)

- Medidor `work/claude-pn1-oficios/recorrido.ts` (solo mide): un personaje nuevo en Iguanera, con `buildOverworld` y la isla cargada, sube cada oficio a 10 con las órdenes del jugador. Los recolectores van al nodo listo que más XP por segundo da y esperan la reaparición si no hay ninguno. El pescador lanza al banco más cercano y saca 0,4 s después de que pica. Forjatodo y Confeccionatodo fabrican en los talleres de la isla, con la receta que más XP da por segundo de recolección de sus materiales.
- Del 1 al 10, en tiempo de juego y semilla 7: leñador 76 min, minero 89, campesino 85, pescador 206 (el más lento, unas 2,5 veces). Forjatodo y Confeccionatodo, unos 31 min de recolectar sus materiales, sin contar el cuero y el colmillo, que vienen de los satos o del boticario.
- Ningún tramo se queda sin recursos. Los recolectores no tienen recursos propios de nivel 3, 7 y 9: los tramos 4→5 y 9→10 son los más largos, por la caída de XP con la distancia de nivel. Que se añadan lo decide el creador.
- Como el medidor no cobra tiempo por el cuero, en el 9→10 el Confeccionatodo prefiere 179 brazales de cuero (358 cueros). Un jugador de verdad no haría eso: es un límite del medidor, no del juego.
- PN1-20: lo que falta es todo del kit de Codex CDX-PN1-02 (piedras, musgo, juncos, lirios, nenúfares y peces), que aún no está entregado.

## 2026-12-19 · REB-16, las principales cazan las familias nuevas (Claude)

- `data/rpg/quests.json`, sin tocar XP ni recompensas:
  - `a1_duendes` pide `duende_tirapiedras` y `duende_ladron`, en lugar de `ranged` y `goblin_veteran`.
  - `a1_estacas` pide `gallote_pelon` y `talingo_carterista`, en lugar de lobo alfa y satos. Sus textos dicen «gallotes» y el inglés está al día.
  - `q_coc_luces` (PN1-26) pasa a duendes ladrones de verdad.
- Los de cada misión salen con el primer arquetipo de la lista y con el nivel de su rango: duendes 3–6 en el claro de Pedasol y en la Cocuyera; gallotes 5–7, un poco por debajo del nivel 8 de `a1_estacas`.
- Falta `a1_piedra`: no hay cangrejo de nivel 1–3 (`chame_crab` es de nivel 15), así que sigue con satos.
- Un guardado a medias conserva la cuenta; desde ahora solo suman los de la familia nueva.
- Pruebas:
  - `tests/rpg/reb04_misiones.test.ts`, bloque «REB-16».
  - `jl228_questRefs` y `jl468_questReferences` también aceptan las fichas que el contenido hereda al cargar (duendes y comejenes, REB-02d). Un id inexistente sigue fallando.
- Evidencia: `work/claude-pn1-misiones/reb-16/`.

## 2026-12-19 · CDX-PJ-V2, sexto héroe (Codex)

- Oráculo masculino modelado sobre la base masculina VRoid, con ropa de clase separada, medallón de tormenta y pendientes permanentes. Cuatro iteraciones artísticas, revisión de carrera y hechizo, rig y clips originales. Los seis GLB conservan personalización y adornos distintivos. Evidencia en `work/codex-oraculo-vroid/`; revisión artística y encaje de equipables pendientes.

## 2026-12-19 · WIN-01, la rejilla de vecinos solo toca cubos ocupados (Claude, PC con Windows)

- Autorizado por el creador el 2026-12-19 («Sí, optimízala»), porque está en `src/sim/`.
- `SpatialHash.rebuild` recorría los 262.144 cubos de la tabla en cada reconstrucción. Ahora solo limpia y reparte los que tienen a alguien. Los vecinos salen en el mismo orden, así que la simulación no cambia: lo comprueba `tests/sim/win01_rejillaCubosUsados.test.ts`, que también pasa con el código anterior.
- Coste por llamada (Node, tabla del país): 10 cuerpos, 0,62 → 0,0002 ms; 100, 0,57 → 0,002 ms; 300, 0,51 → 0,007 ms.
- En el juego, la mejora de fps queda dentro del ruido. Alternando antes y después (mediana de 3): pueblo 39,5 → 36,3 a 3440×1440 y 37,0 → 43,6 a 1080p; Iguanera 52,0 → 53,7 y 43,9 → 46,1.
- Evidencia en `work/claude-win-rejilla/`.

## 2026-12-19 · WIN-01, tres gastos de CPU que no se veían (Claude, PC con Windows)

- Aviso del creador: «el juego va lento muy lento y eso que tengo una 3080». El límite es la CPU: la 3080 está al 30–60 % y bajar a 1080p casi no cambia los fps.
- Tres arreglos, sin cambiar la imagen (mismas mallas activas y mismos dibujos por fotograma):
  - **Números flotantes** (`floatingText.ts`): su textura no estaba «lista» hasta el primer golpe. Babylon repasaba todas las mallas de la escena cada 100 ms y la pantalla de carga agotaba siempre su tope de 5 s.
  - **PNJ lejanos** (`npcView.ts`): a más de 60 m y fuera de cámara se pausa su animación. También la del empleado del banco cuando no se está dentro.
  - **Plantillas** (`modelContainer.ts`, única puerta de carga de GLB): Babylon arrancaba la primera animación de cada archivo y movía unas 2.400 pistas de modelos que nunca se dibujan.
- Medido en pantalla completa, con `npm run dev`, alternando antes y después en la misma partida (mediana de 3 muestras de 5 s; en la cripta, 2 muestras). Genshin Impact y el cliente de League estaban abiertos, así que vale la proporción, no la cifra absoluta:

| Zona | Tamaño | fps antes → después | p95 ms antes → después | Dibujos | Mallas activas | Pistas animadas |
|---|---|---|---|---|---|---|
| Pueblo | 3440×1440 | 17,9 → 23,9 | 92,6 → 57,4 | 656 | 275 | 7.500 → 2.226 |
| Pueblo | 1920×1080 | 21,7 → 30,0 | 67,6 → 42,2 | 518 | 203 | 7.500 → 2.226 |
| Iguanera | 3440×1440 | 33,1 → 46,4 | 46,0 → 26,3 | 433 | 183 | 6.979 → 1.636 |
| Iguanera | 1920×1080 | 36,0 → 49,1 | 42,1 → 25,3 | 375 | 153 | 6.979 → 1.636 |
| Cripta, piso 1 | 3440×1440 | 47–60 → 64–72 | 31–40 → 17–20 | 174 | 85 | 3.080 → 662 |

- **No se llega al objetivo** (60 fps y p95 ≤ 25 ms) en el pueblo ni en Iguanera. Falta repetir sin otros juegos abiertos, y los pisos 20, 30, 60 y 100.
- Siguiente gasto medido: `SpatialHash.rebuild` recorre 262.144 cubos en cada paso de la simulación, aunque haya diez enemigos (un 5 % de la CPU; sin él, 29,7 → 33,2 fps). Está en `src/sim/`, fuera del contrato de WIN-01: esperaba autorización; hecho el mismo día (entrada de arriba).
- Memoria: los 17 GB que vio el creador los causó la sonda de medición, que pedía al depurador una copia de la escena entera. Jugando quieto, el proceso se estabiliza en unos 3,2 GB, más 2 GB del proceso gráfico.
- Evidencia en `work/claude-win-arranque/` (`abab2.log`, `abab3.log`, `diag.log`, `mem-antes.log` y capturas `final-*.jpg`).

## 2026-12-19 · El juego no abría en Windows con `npm run dev` (Claude, PC con Windows)

- Síntoma: «No se pudo iniciar el juego · Failed to fetch dynamically imported module: …/src/main.ts».
- Causa: el adaptador Ethernet del PC (Intel I219-V, sin cable) se reinicia cada pocos segundos; Windows lo registra como evento NDIS 10400, 1.856 veces entre el 18 y el 19. Chromium corta con `ERR_NETWORK_CHANGED` todo lo que esté cargando, también de localhost, y en desarrollo el juego pide cientos de módulos. No fallaba el código del juego, ni las dependencias: los 533 paquetes instalados coinciden con el `package-lock` y `npm ls --all` no da errores.
- Arreglo: en desarrollo, `electron/devProxy.ts` atiende las peticiones a Vite desde Node, con 16 conexiones como máximo. Solo admite el origen de Vite. La dirección no cambia, así que las partidas guardadas siguen ahí. El build no lo usa: carga con `file://`.
- Comprobado con `npm run dev` durante 60 s y seis reinicios del adaptador: menú abierto, ningún `ERR_NETWORK_CHANGED` y ninguna recarga. Evidencia en `work/claude-win-arranque/`.
- Vite cierra las conexiones ociosas: si el puente reutiliza una justo entonces (`ECONNRESET`), repite la petición con otra nueva. Prueba: `tests/electron/devProxy.test.ts`.
- `npm run dev:web` en un navegador normal sigue expuesto al corte: no pasa por Electron.

## 2026-12-19 · PN1-26, cadena de la Cocuyera y frasco del hada (Claude)

- `data/rpg/quests.json`, cadena «La Cocuyera», desde nivel 4:
  - `q_coc_luces`: 6 duendes. Son `melee` con spawn propio junto a la charca, como propuso REB-14; no hay entradas RPG nuevas.
  - `q_coc_noche`: ir a la charca de noche y hablar con Doña Cleta.
  - `q_coc_cerro`: llegar al fondo de `cueva_cocuyos`. Da `fairy_jar`.
  - XP 200/200/300 y oro 20/20/40, para que las secundarias sigan por debajo del 25 % hasta el 10. La ficha proponía más.
- `data/rpg/items.json`: `fairy_jar` «Frasco del hada», con `use: unlockFairy`. Sin botín, sin tienda y con `dropWeight` 0. Su icono es `assets/icons/items/fairy_jar.png` (en PROCEDENCIA).
- `data/rpg/npcs.json`: Chelo Pimentel (`guia_coc_sab`) y Doña Cleta (`cleta_coc_sab`).
  - Están provisionalmente en la Fonda del camino, por orden del coordinador del 2026-12-19, porque todo PNJ tiene que estar en zona segura.
  - Se moverán al campamento `cocuyera_campamento` cuando el creador decida su canción y su patrón (ACCIONES_CREADOR).
  - Los textos dicen que la charca está fuera y que se vuelve a la Fonda.
- La ficha pedía 30 s en la charca; quedó en «llegar de noche».
- Pruebas:
  - `tests/rpg/pn1_26_cocuyera.test.ts` juega la cadena entera, hasta destapar el frasco.
  - `pn1_02_hadaGanada` pasa a «solo el frasco da el hada, y solo como premio final».
  - `shop.test` cuenta las recompensas de misión como fuente, como ya decía su comentario.
  - `reb04_misiones` admite la zona de la Cocuyera.
  - `quests.test` admite el tipo `dungeon`.
- Inglés en `en.content.json`. Todo es PROPUESTA.
- Cada piso ya avisa a la sesión (`b82fe800`, sesión «REB-14»), así que la tercera misión termina en el juego.

## 2026-12-19 · PN1-26, objetivos «de noche» y «mazmorra» (Claude)

- `reach` admite `night: true`: solo cuenta si es de noche. `GameSession` le pasa al diario `SessionWorld.night` (el `World` ya lo tiene).
- Objetivo nuevo `dungeon`: con `floor`, cuenta al llegar a ese piso o a uno más hondo; sin `floor`, al llegar al fondo. El mundo avisa con `GameSession.dungeonFloor(id, piso, esElFondo)` al entrar en cada piso. Falta que `main.ts` lo llame desde la escena de la mazmorra (REB-14).
- Prueba: `tests/rpg/pn1_26_objetivos.test.ts`.
- La cadena de la Cocuyera y el frasco del hada están escritos, pero no se publican hasta que haya sitio seguro para sus dos PNJ (ver `work/claude-pn1-misiones/pn1-26/LEEME.md`).

## 2026-12-18 · PN1-26, motor de varias mazmorras y Cueva de los Cocuyos (Claude)

- Commit 37f99971, solo el motor: deja de tener la Cripta fija; `DungeonDef` lleva `id`, `maps` (carpeta de `data/dungeons/`), `entranceNpc` y `staff`; `loadDungeons` las reúne por id y rechaza ids o carpetas repetidas. Sin `id`, un `dungeon.json` es la Cripta de siempre.
- `CryptScene` lleva todas las bocas y elige la mazmorra con `select(id)`; el guardado guarda su id y solo la Cripta mueve el piso más hondo y el piso que se retoma con Berto.
- `main.ts`: `enterDungeon(floor, dungeon)` entra en la mazmorra del id (sin id, la Cripta).
- `data/dungeons/cueva_cocuyos/dungeon.json`: tres pisos generados, niv. 4–6, duendes y satos de noche, guardián `night_sato` niv. 7 al fondo, tema «cueva» con luz de cocuyos. Usa el kit base teñido. La boca tiene plataforma, como la de la Cripta: `structures.ts` lleva una boca por mazmorra. Cifras y nombres PROPUESTA.
- Pruebas: `tests/world/pn1_26_motorMazmorras.test.ts` comprueba que la Cripta sale igual pieza a pieza; `tests/world/pn1_26_mazmorras.test.ts`, que la cueva se recorre, que la boca es accesible y que el guardado vuelve a la cueva. Electron: `work/claude-pn126/mazmorras.log`, donde se entra y se sale de las dos mazmorras sin errores; capturas en `work/claude-pn126/shots/pn126m-*`.

## 2026-12-18 · PN1-21, PNJ y misiones tutorial de oficio en Iguanera (Claude)

- `data/rpg/npcs.json`: seis PNJ en el muelle seguro, uno por oficio:
  - Tomás Batista, leñador: `lena_igu`.
  - Mireya Saavedra, campesina: `campo_igu`.
  - Ramiro Cedeño, minero: `mina_igu`.
  - Luz Vergara, pescadora: `pesca_igu`.
  - Aurora Pinzón, forjatodo: `forja_igu`.
  - Celestino Rodríguez, confeccionatodo: `telar_igu`.
  - Ninguno queda a menos de 8 m de un taller ni dentro de un bosque.
- `data/rpg/quests.json`, cadena «Oficios de Iguanera» (`q_ofi_*`), disponible tras `q_igu_satos`:
  - Las tres de recolectar piden 5 leños de cedro, 5 de mineral y 3 capturas en el estanque.
  - Las tres de fabricar usan las recetas de nivel 1 que pidió Oficios: Seco del Regreso en el alambique, espada corta en el yunque y chaleco acolchado en el telar.
  - Nada se consume al entregar: los recursos y lo fabricado se quedan.
  - 20 de XP y 5 de oro cada una, para que las secundarias sigan por debajo del 25 % de la XP hasta el 10.
  - Inglés en `en.content.json`.
- La pescadora está en el muelle y no en el estanque, porque todo PNJ tiene que estar en zona segura (`tests/sim/zones.test.ts`).
- Prueba: `tests/rpg/pn1_21_tutoriales.test.ts`.
- Nombres, textos y cifras: PROPUESTA.

## 2026-12-18 · Zonas de recolección de nivel 5 en Iguanera (Claude, «Oficios»)

- El creador aceptó las zonas de PN1-22 con los recursos que ya existen («Sí, con los actuales»). Plátano, caña, café, heliconia, coco y mangle quedan para más adelante.
- `data/rpg/professions.json`: guayacán en el monte del estanque (770,255 r12), algodón en el cafetal del monte (700,280 r12) y hierro en la parte alta del pedregal del faro (865,272 r8), 4 nodos cada uno, como sus bosques del pueblo. Ninguna cifra cambia. Los sitios se sondearon en Electron (más del 90 % de celdas con paso).
- La zona dice «niv. 1–3» y estos recursos son de nivel 5: quedan para cuando el recolector suba allí mismo.
- Prueba: `tests/rpg/pn1_21_iguanera.test.ts` exige que cada recurso de recolección tenga un bosque en la isla y que salgan sus nodos en el mundo real (`buildOverworld`). Electron: 32 nodos en la isla (`work/claude-pn1-oficios/qa/pn1-22-guayacan.jpg`, `pn1-22-algodon.jpg`, `pn1-22-hierro.jpg`).

## 2026-12-18 · PN1-21, recursos y talleres de oficio en Iguanera (Claude)

- `data/rpg/professions.json`: tres bosques nuevos en Iguanera con nodos de hoy (cedro 720,215 r12; bijao 660,215 r12; mineral 850,260 r10) y tres talleres junto al camino del muelle (alambique 604,235; yunque 613,233; telar 622,232), en un claro sin copas encima (sondeo de paso en Electron) y a 9 m entre sí para que sus plataformas queden llanas y fuera de la plataforma de la Piedra Pintada (ISLA-01). Las coordenadas son PROPUESTA; ningún recurso ni nombre nuevo.
- Un taller puede ser copia de otro (`of`): vale para las mismas recetas. La validación exige que el original exista, sea del mismo oficio y forma, y que ninguna receta apunte a la copia (`src/rpg/content.ts`, `src/sim/gathering.ts`).
- El bosque de recursos se coloca una vez y solo en celdas con paso conocido; como Iguanera queda fuera de la parcela inicial, `buildOverworld` carga y fija también las páginas de los recursos y talleres de fuera (4 páginas más; `src/data/worldData.ts`, `src/world/overworld.ts`).
- Pruebas: `tests/rpg/pn1_21_iguanera.test.ts`; `tests/rpg/professions.test.ts` reparte los 10 bosques y 6 talleres en la arena de 80 m, y `tests/world/stream.test.ts` admite fuera de la parcela solo las páginas de los sitios de oficio. Electron: 64 nodos (20 en Iguanera) y los tres talleres a la vista junto al guardaparque (`work/claude-pn1-oficios/qa/pn1-21-talleres-iguanera-2.jpg`, `pn1-21-platanal-bijao.jpg`, `pn1-21-pedregal-mineral.jpg`, `pn1-21-monte-cedro.jpg`).

## 2026-12-18 · PN1-26, La Cocuyera: la zona exterior (Claude)

- Zona `sabanas_cocuyera` («La Cocuyera», nombre provisional), de niveles 4–6. Está en el círculo de centro (245, 35) y radio 34 m, al final del camino de (214, 46). Tiene duendes y, de noche, satos; densidad, grupos y reaparición son los de Sabanas. Se registra como subzona local de Sabanas en las tres pruebas que las enumeran, igual que Comejenal y Gallotes.
- En el terreno, la charca de los cocuyos en (240, 30), con un lóbulo. Bioma propio de monte húmedo (cuipo, corotú, heliconia, plátano), con la misma área que la zona.
- Luciérnagas de ambiente (`data/fireflies.json`): tres enjambres con 160 luces que derivan y parpadean, cada una con su ritmo. Solo se ven de noche, con rampa al anochecer y al amanecer. La lógica pura está en `src/world/fireflies.ts`. La vista (`src/render/fireflyView.ts`) usa instancias emisivas con halo y solo dibuja los enjambres cercanos.
- La mazmorra va aparte: el creador eligió una de verdad, con motor de varias mazmorras por id. Las misiones y el hada son de la sesión de Misiones; la ficha con PNJ y misiones propuestas está en `work/claude-pn126/FICHA.md`.
- Pruebas: `tests/world/pn1_26_cocuyera.test.ts`. Electron: `work/claude-pn126/shots/pn126c-noche-charca.jpg` (de noche) y `pn126-dia-alto.jpg` (de día, sin luces). `noche.log` registra 83 luces a las 0,93 y `errores []`.

## 2026-12-18 · PN1-26, `enterDungeon` con el id de la mazmorra (Claude, «Misiones»)

- Para que haya más de una mazmorra, la acción de diálogo y el evento `enterDungeon` llevan un campo opcional `dungeon` (id de la mazmorra). Sin él quieren decir la Cripta, como hasta ahora: los datos de Berto no cambian y el evento sale igual.
- Cambia en `contracts.ts`, `content.ts` (lo lee y exige texto), `quests.ts` (`DialogueStep.enterDungeonId`), `session.ts` y los menús (`ctx.enterDungeon(floor, dungeon)`). `main.ts` todavía no lo usa: el motor de varias mazmorras es de REB-14.
- Pruebas: `tests/rpg/pn1_26_enterDungeonId.test.ts`; las de la Cripta (DUN-03, DUN-05, CRIPTA-100) siguen en verde.

## 2026-12-18 · JL-514, pruebas de rueda y distancia de zoom (Junie)

- Añadidas pruebas puras para `wheelNotches` (ratón, eventos pequeños de trackpad, modos línea/página, límites e inputs no finitos) y `zoomDistance` (factor multiplicativo y límites mínimo/máximo). `src/camera/feel.ts` no se modificó.
- Validación: prueba dirigida (5/5) y `npm run typecheck` en verde. La suite completa tuvo un timeout en `tests/junie/jl42_compPreview.test.ts`, que ya falló en la línea base.
- Evidencia: `work/junie-jl514/RESULTADO.md`.

## 2026-12-18 · PN1-14, el sato grande (Claude)

- Antes la misión usaba `alpha_wolf` (escala 1,45, 140 de vida), que no se distinguía bien de los satos. Ahora es un arquetipo propio, `sato_grande`: el modelo del sato a escala 1,9 (el sato normal, 1,15), 300 de vida (×5) y su golpe y sus hechizos de nivel 1 a ×3 (`data/enemies.json`). Ficha de nivel 1, con la XP que daba antes (45) y el botín del sato.
- `alpha_wolf` no cambia: lo usan mazmorras y franjas.
- Medida (`work/claude-pn1-misiones/pn1-14-medida.ts` y `.md`, 20 semillas por fila, bot de las baterías): con habilidad «medio» ganan las tres clases de nivel 1 a 3. La de cuerpo a cuerpo jugando «malo» pierde a nivel 1 (0/20) y gana a nivel 2 (19/20).
- Pruebas: `tests/rpg/pn1_14_satoGrande.test.ts`. Los contadores de arquetipos de cinco pruebas suben en uno; en JL-409 las excepciones de botín del sato grande tienen que ser las mismas que las del sato y la huella no cambia.
- Captura: `work/claude-pn1-misiones/pn1-14-sato-grande.jpg` (Electron, puerto 9377).

## 2026-12-18 · PN1-20, pesca en el estanque irregular de Iguanera (Claude)

- `data/rpg/fishing.json` tiene el sitio `estanque_iguanera` («Estanque de Iguanera», nombre provisional) con el mismo centro, radio y lóbulos que el estanque que dibujó REB-14 en cff54e90; tablas de peces como `poza_iguanera`, que sigue igual.
- Los sitios de pesca leen `lobes`. Con lóbulos, los bancos se reparten por todos los círculos del agua y quedan tan dentro como en un estanque redondo; el corcho cae en el banco aunque esté en un lóbulo (`src/sim/shoals.ts`, `src/sim/fishing.ts`).
- Pruebas: `tests/sim/pn1_20_estanqueIguanera.test.ts` (forma igual a la del terreno, bancos dentro del agua y en lóbulos con 20 semillas, corcho en un banco de un lóbulo). Electron: tres bancos dentro del agua (`work/claude-pn1-oficios/qa/pn1-20-estanque-bancos.jpg`).

## 2026-12-18 · PN1-22, Iguanera con propósito y flora de Codex (Claude)

- Roble, ciprés, plátano, cafeto, caña, arbusto, flor, cuipo y heliconia usaban aún las piezas genéricas de `vegetacion.glb`. Ahora salen de `assets/models/vegetacion_codex.glb`: los GLB de Codex en `work/codex-cdxveg02/`, unidos sin tocar geometría por `scripts/integrar_arboles_codex.py interior`, con tres portes y corteza propia en roble, ciprés, cuipo y tallo del plátano. Registrado en `PROCEDENCIA.md`.
- Plano en `work/claude-pn122/PLANO.md`: para qué sirve cada pieza grande y cada PNJ de la isla, y cinco zonas cosechables propuestas a Oficios (`professions.json` no es de esta sesión). Lista de modelos viejos: CDX-VEG-02 y CDX-VIEJO-01…04 a cero; CDX-VIEJO-06 (interiores) sigue sin entrega de Codex.
- Validación: `tests/world/pn1_22_flora.test.ts` (piezas, portes, color, presupuesto de 5000 triángulos y UV de las cortezas). Electron en `work/claude-pn122/shots/` (`flora.log` sin errores).
- Aviso de Oficios: un corotú con el tronco a 11 m del estanque tapaba la orilla con la copa. Junto a un estanque, los árboles se apartan ahora `treeClearance.ponds` (8,2 m, la copa más ancha a la escala mayor) además del `clear`. Prueba `tests/world/pn1_22_estanqueCopas.test.ts`; captura `work/claude-pn122/shots/pn122-estanque-alto.jpg`.

## 2026-12-18 · PN1-13, botón «Misiones» por zona (Claude)

- El HUD tiene el botón «Misiones» (icono de pergamino con sello, `src/ui/menus/systemIcons.ts`) que abre el diario.
- El diario añade «Por zona»: cada zona con hechas/total; las hechas en verde, las que faltan apagadas y en cursiva. Las de otra clase no cuentan.
- La zona de una misión es su `zone` en `data/rpg/quests.json` o la zona donde está quien la da. Las trece de Iguanera llevan `"zone": "iguanera"`, porque el muelle cae fuera del contorno de la isla.
- Evidencia: `tests/ui/pn1_13_misionesZona.test.ts` (4 pruebas) y `work/claude-pn1-misiones/pn1-13-misiones-por-zona.jpg` (Electron, puerto 9377).

## 2026-12-18 · PN1-12, objetos de misión (Claude)

- Categoría `quest` con su apartado «Misión» en la mochila (`src/ui/menus/bagView.ts`).
- `grants` en `data/rpg/quests.json`: la misión da objetos al aceptarla o al cumplirse un objetivo (monstruo, PNJ o fase). Al entregarla se quitan, salvo los que llevan `keep`. Se guarda qué se dio; los guardados anteriores no duplican.
- «Piedras de día»: al dejar las pociones, los duendes devuelven la pesa, la campanita y la dentadura (se entregan a Chabela) y el dibujo en carbón, que se queda de recuerdo. Nombres y textos provisionales.
- Falta la espera de las misiones repetibles: necesita del creador cuánto dura y qué la mide.
- Evidencia: `tests/rpg/pn1_12_objetosMision.test.ts` (4 pruebas) y `work/claude-pn1-misiones/pn1-12-mochila-mision.jpg` (Electron, puerto 9377).

## 2026-12-18 · PN1-25, franjas 4–10 (Claude)

- Causa: las subzonas de RD-02 estaban y se llegaba a ellas, pero las tres se llamaban «Sabanas de Los Santos», así que al entrar no se veía el cambio. Además, a la salida de Pedasol el gradiente de Sabanas daba monstruos 7–9, en contra de «Pedasol y loma 3–6» (creador, 2026-12-04).
- Arreglo en `data/zones.json`: `pedasol_loma` también cubre las afueras del pueblo (radio 70 desde la plaza). Nombres provisionales: Monte de Pedasol, Sabana de los Gallotes y El Comejenal, con inglés y patrón propio en `data/art/patterns.json`. No cambia ninguna franja ni ninguna cifra.
- Validación: `tests/sim/pn1_25_franjas.test.ts`. Electron en `work/claude-pn125/` (`franjas.log`, `shots/`).

## 2026-12-18 · PN1-11, palabras clave en los diálogos (Claude)

- `data/rpg/keywords.json` define cada palabra clave (recursos, Pulso, características y algunos estados) con su etiqueta, su color y su tipo. Un texto de diálogo escribe `[[id]]` y la ventana lo dibuja en negrita con ese color. `[[resource]]` y `[[mainStat]]` dependen de la clase: el Cazador oye «Puntería» (verde caña, `#a4c639`, propuesto), la Vanguardia «Vigor» y la Tejedora «Maná». Lógica pura en `src/rpg/keywords.ts`; dibujo en `src/ui/menus/dialogue.ts`.
- Revisión de los diálogos: «Piedras desde el monte» ya no dice que el vigor se gasta al correr (es falso) ni manda acercarse a golpear: «Cada hechizo gasta [[resource]], y vuelve poco a poco». En «Satos en el muelle», «gira y golpea» pasa a «gira y atácalo», que vale para las tres clases. El resto de textos no habla de recursos ni da por hecha una clase.
- Electron: `work/claude-pn1-misiones/pn1-11-eligio-cazador.jpg` (Eligio a un Cazador: «Puntería» en verde caña y negrita).
- Validación: `tests/rpg/pn1_11_palabrasClave.test.ts` (5: cada etiqueta coincide con su fuente, cada `[[ficha]]` existe, las fichas solo van en textos de diálogo, la variante por clase y el texto llano), `tests/rpg`, `tests/data`, `tests/ui`, typecheck y build sobre HEAD con el cambio.

## 2026-12-18 · PN1-16, mapa grande (Claude)

- La M abre el mapa a pantalla completa y opaco, con relieve de todo el mundo, viñeta, escala y marco del tema como el minimapa. No se mueve con Alt (`win-fixed`).
- Iconos de 12 px (antes 9). Los que se pisan se abren en corro al pasar el ratón, con hilo y nombre, y vuelven al quitarlo (`src/ui/map/mapSpread.ts`). El umbral depende del tamaño del icono.
- Las zonas se dibujan con contornos que siguen la costa y el relieve, no círculos (`src/ui/map/zoneShapes.ts`). Los PNJ llevan su «!», «?» o «?» apagado, como sobre la cabeza (PN1-05).
- Causa de que no salieran PNJ: la niebla solo cubre la parcela de 256 m y fuera de ella no se pinta, pero ocultaba todo lo de fuera. Ahora fuera de la rejilla se ve lo que hay (`FogOfWar.sees`), en el mapa y el minimapa.
- Pruebas: `tests/ui/pn1_16_mapa.test.ts`. Electron: `work/claude-pn1-mapa/qa/shots/pn116-12…19` (mapa con PNJ, «?» de Eligio, lancha y Nena Cedeño abiertas al pasar el ratón).
- Iconos provisionales hasta CDX-PN1-01. El «Explorado» sigue contando solo la parcela.

## 2026-12-18 · PN1-07, orillas caminables (Claude)

- Causa: `generatePage` bloqueaba toda celda por debajo de 0,4 m sobre el mar en reposo, pero la ola sólo sube 0,22 m. Quedaba arena que se ve seca y no se pisaba: 0,4 m de mediana alrededor de Iguanera y hasta 10 m en la playa este, más el radio del personaje.
- Ahora se camina desde 0,1 m (`NAV_DRY_ABOVE_SEA`, `src/world/pages.ts`). En la cresta de la ola el personaje se moja los pies. La vegetación sigue naciendo por encima de 0,4 m (`PLANTS_ABOVE_SEA`). La tierra fuera de `playable` es marginal (235 m² en Iguanera).
- Validación: `tests/world/pn1_07_orillas.test.ts`, que con el umbral viejo falla con 1854 celdas secas bloqueadas. Electron: el jugador queda en la línea del agua de la playa este (856, 216), en `work/claude-pn107/`.

## 2026-12-18 · PN1-28, auditoría de la interfaz (Claude)

- Inicio: con los estilos de menú «tallado» y «limpio», «Continuar» salía con texto oscuro sobre fondo oscuro (contraste 1,06–1,6 en seis temas, también naturaleza). El fondo oscuro de esos estilos ya no toca el botón principal: 0 fallos en las 150 combinaciones de tema, estilo y decorado.
- Juego: tinta clara en el seguimiento de misión y la barra de combate (en viento era oscura sobre azul), la «×» de las ventanas y de las banderas del mapa centrada (iba 1,7 px a la derecha) y la resistencia baja del compendio a ≥ 4,5:1.
- Barra de hechizos: «+» añade una fila (hasta tres, también vacía) y «−» quita la última; con la barra separada cada fila suelta lleva sus «+» y «−», y su «−» quita esa fila. Lógica en `src/ui/menus/hotbarRowControls.ts`; las filas se guardan por equipo. Las filas sueltas ya se buscan por número (antes sus botones no hacían nada).
- Mover: el chat pierde su botón «mover». Una sola forma para todo: con **Alt** pulsado se marcan todos los elementos del HUD y las ventanas, y cualquiera se arrastra desde donde sea, aunque esté puesto «Bloquear ventanas». Las cabeceras y «Editar interfaz» siguen igual y las posiciones se guardan como siempre (UI-EDIT-01).
- Electron: `work/claude-pn1-mapa/auditoria/` (`LISTA.md`, capturas `antes-*` y `despues-*`; con la interfaz bloqueada, Alt + arrastrar movió el chat 120/−60 px, el minimapa −80/40 y la mochila −200/30).
- Validación sobre HEAD con el cambio: `tests/ui` y `tests/data` (falla aparte `i18nContent` por el frasco de cocuyos de PN1-02, que ya falla en HEAD), `typecheck`, `build` y `docs:check`. `jl407`, `chat01` y `jl98` citaban los botones 1/2/3 y el asa del chat que el creador mandó quitar: ahora comprueban los «+»/«−» y el chat sin asa propia. Vistos y no tocados: el letrero de zona pisa la línea de arriba, el minimapa puede tapar el seguimiento y con opacidad baja el chat se transparenta tras los paneles.

## 2026-12-18 · PN1-20 (terreno), estanque irregular de Iguanera (Claude)

- A pedido de la sesión de Oficios: `estanque_iguanera` en `data/terrain.json`, centro (752, 214), radio 8 y lóbulos (742, 208, r 5), (762, 221, r 5,5) y (749, 224, r 4). Se ve agua hasta unos 3,5 m más allá de cada círculo, la orilla es llana y seca de 4 a 8 m y no hay árboles hasta 10 m (`clear`). `fishing.json` lo ajusta esa sesión.
- Los estanques aceptan `lobes` (`src/world/pondShape.ts`: `pondReach` sustituye la distancia al centro en terreno, suelo, vegetación, pasos y pesca). Un estanque con lóbulos es una sola malla de agua en `WaterView`.
- Se corrige que el llano alrededor de un estanque siguiera el relieve suave mientras el agua tomaba la altura del centro, de modo que un lado de la orilla quedaba bajo el agua. Sitio fuera de la caída de la costa, que baja casi toda la isla.
- Electron: `work/claude-pn120/shots/pn120b-estanque-*.jpg`; mediciones en `work/claude-pn120/*.ts`. El minimapa (`src/ui/map/`) sigue dibujando sólo el círculo principal.
- Validación: `tests/world/pn1_20_estanque.test.ts` (5), `tests/world`, `fishing`, `vegetation`, `audio`, `render`, `editor`, `data`.

## 2026-12-18 · PN1-09, diálogos según el estado de las misiones (Claude)

- Al saludar, el PNJ dice lo que toca: primero lo que ya puedes entregarle (`readyText`, campo nuevo), luego lo que falta (`progressText` si la misión es suya; `waitText`, nuevo, si sólo la recibe). La misión seguida va delante. Sin nada en curso, su diálogo de siempre (genérico o según la historia). Lógica en `QuestLog.greetingFor` y `lineFor` (`src/rpg/quests.ts`).
- Con varias misiones sobre el mismo PNJ no chocan: el saludo es de una y las demás quedan en «Sobre…», cada una con la voz de ese PNJ (Nena ya no repite el encargo de Eligio). No se repite en opción la que ya dijo al saludar; `tests/rpg/quests.test.ts` se ajustó a eso.
- Las 13 misiones de Iguanera llevan su `readyText` y, las que se entregan a Nena sin ser suyas, su `waitText`; texto provisional y su inglés. `waitText` pasa a ser texto traducible, así que la espera de la lancha (`data/stones.json`) también tiene inglés.
- Electron: `work/claude-pn1-misiones/pn1-09-nena-dos-misiones.jpg` (pasaje y anguila a la vez) y `pn1-09-nena-anguila.jpg`.
- Validación: `tests/rpg/pn1_09_dialogos.test.ts` (4), `tests/rpg`, `tests/data`, `tests/ui` y `typecheck` sobre HEAD con el cambio. Falla aparte `ui03_mountLooks`, que también falla en HEAD.

## 2026-12-18 · PN1-08, misiones como grafo de fases (Claude)

- Una misión puede declarar `phases` en `data/rpg/quests.json`: fases con sus objetivos (`mode` `all`, todos en cualquier orden, o `any`, basta uno) y salidas (`exits`) que eligen la fase siguiente según el objetivo cumplido (`ifObjective`) o condiciones de diálogo (`if`), hasta `end`. Sin `phases`, una fase por objetivo en orden, como en PN1-04. Lógica en `src/rpg/questGraph.ts`; la carga rechaza fases repetidas, objetivos sin fase y salidas hacia atrás (sin ciclos).
- El camino no se guarda: se rehace desde el progreso plano, así que los guardados de antes cargan igual. El diario enseña el camino tomado y lo que sigue hasta la próxima rama; las ramas no elegidas no salen ni cuentan.
- Las misiones de Iguanera llevan ya sus fases, con el mismo orden de antes salvo el pasaje de Nena: percas y carpa van en una sola fase y se reúnen en cualquier orden. No se han inventado ramas de historia: quedan para cuando el creador las escriba.
- Electron: `work/claude-pn1-misiones/pn1-08-diario-pasaje.jpg` (pesca cumplida y las dos partes del pago abiertas a la vez).
- Validación: `tests/rpg/pn1_08_grafo.test.ts` (9), `tests/rpg`, `tests/data`, `tests/ui` y `typecheck` sobre HEAD con el cambio. Fallan aparte `i18nContent` por `fairy_jar` (PN1-02, de otra sesión) y `ui03_mountLooks`, que también falla en HEAD.

## 2026-12-18 · PN1-03, el hada no se queda atrás y su luz no salta (Claude)

- Seguimiento: el hada se acercaba con un resorte de tope 4,5 m/s y a galope se quedaba atrás. Ahora se le suma cada fotograma lo que se movió el personaje (`carryWithPlayer` en `src/render/fairyFollow.ts`) y el resorte solo la hace revolotear; el teletransporte sigue reposicionándola. `data/fairy.json` no cambia.
- Luz «por cuadrantes»: el tope de 6 luces no era la causa (los materiales ya estaban en 13). La vegetación, el ambiente y las casas usan materiales congelados que compilan su shader una vez, con las luces encendidas entonces. La luz del hada se encendía tarde y quedaba fuera de 60 de las 108 mallas que alcanzaba. Ahora la luz del hada está siempre encendida y se queda a intensidad 0 sin hada (`src/render/atmosphere.ts`). Recompilar los materiales congelados al cambiar las luces también lo arreglaba, pero costaba 100–500 ms por cambio.
- Electron de noche (`work/claude-pn1-inicio/`, `sigue.js`, `luces2.js`, `coste2.js` y `shots/pn1-03-*.jpg`): a pie (hasta 14,8 m/s) y en la montura de pruebas (hasta 54,7 m/s), el hada a 1,24 m como mucho; solo quedan sin su luz el halo, el letrero y la marca del PNJ, que no usan luces; apagar y encender el hada ya no da tirones (antes 30–86 ms).
- Sin tocar: las farolas se encienden y apagan igual y pueden tener el mismo problema con los materiales congelados.
- Validación: `tests/render/pn1_03_hadaSigue.test.ts` (4), `tests/render`, `npm run typecheck`, `npm run build`, `npm run docs:check`.

## 2026-12-18 · PN1-02, el hada se gana (Claude)

- La partida nueva empieza sin hada: `Character.fairyUnlocked` es `false` al crear y solo se guarda ese `false`; los guardados anteriores, sin el campo, conservan el hada.
- Recompensa preparada: el uso de objeto `unlockFairy`, que suelta el hada una vez y gasta el objeto. El objeto que lo lleve no entra todavía en `data/rpg/items.json`: necesita icono PNG, inglés y una fuente, y su única fuente será la cadena de la zona de luciérnagas (PN1-26, `data/rpg/quests.json`, que no se tocó). Por eso se quita el inglés de «Frasco de cocuyos» que ya estaba publicado sin objeto y que hacía fallar `tests/data/i18nContent.test.ts`.
- El amuleto de mascota no invoca el hada. La mochila dice «Aún no te acompaña ningún hada» hasta ganarla; la opción de Opciones › Juego sigue apagándola.
- Electron en `work/claude-pn1-inicio/shots/`: `pn1-02-sin-hada.jpg` (partida nueva, sin hada ni luz) y `pn1-02-con-hada.jpg` (tras usar un frasco de prueba con `unlockFairy`).
- Validación: `tests/rpg/pn1_02_hadaGanada.test.ts` (8), `npm run typecheck`, `npm run build`, `npm run docs:check`.

## 2026-12-18 · PN1-06, salida de Iguanera en lancha (Claude)

- Muelles de tablas en Iguanera y Pedasol con la pieza `escena_muelle_tramo` de Codex (CDX-VIEJO-02, nunca integrada): el tablado se pisa aunque haya agua debajo (`src/world/piers.ts`, `SwitchableHeightField`, máscara de `pages.ts`). Los tramos no salían porque `LandmarkView` borraba el `__root__` del glTF al quedarse con un nodo.
- Viaje `BoatRide` (`src/world/boats.ts`): embarque, rumbo a velocidad constante con el motor atrás, desembarco en el borde del otro muelle, y Espacio para saltar. Primer cruce gratis y 10 monedas después (PROPUESTA). Nena se queda donde atraca. La sesión de Misiones cerró `a1_llegada` y el diálogo de la gasolina (2f114494).
- Lo que vio el creador: el motor iba delante (Babylon refleja el X del glTF y el rumbo no lo tenía en cuenta) y entraba agua al casco (calado 0,3 m con el suelo interior a la altura de la quilla, y el recorte de oclusión abría el casco y el tablado). Calado −0,04 y lancha y muelle fuera del recorte.
- Electron en `work/claude-pn106/`: `viaje.log`, `orient.log` (motor 3,1 m detrás del avance en los dos sentidos) y `shots/`.
- Validación: `tests/world/pn1_06_lancha.test.ts` (12), `tests/world` (895). Los 6 fallos de `npm test` que quedan (iconos, i18n, objetos sin fuente, T12) son de trabajo sin publicar de otras sesiones.

## 2026-12-18 · CDX-PJ-V2, cuerpo femenino común (Codex)

- Base anatómica única ajustada y aplicada a las tres clases femeninas, con ropa separada. Renders de Blender de cuatro vistas y carrera, y validación binaria de los 5.356 vértices/pesos y rig/18 animaciones. Los tres recursos cargan en el creador de Electron; Tejedora en movimiento. Fuente `arte/blender/heroes_vroid/base_femenina.blend` y evidencia `work/codex-personajes-comunes/`. Sigue pendiente aprobación visual y encaje de equipables.

## 2026-12-18 · CDX-PJ-V2, Vanguardia de Brasa (Codex)

- Revisada la base anatómica femenina antes del vestido: reconstrucción continua de las coordenadas de la malla VRoid original, preservando pesos y rig. Morfos corporales reconstruidos en cero. Renders de frente, perfil, espalda, tres cuartos y carrera, editable independiente en `work/codex-vanguardia-vroid/mujer/cuerpo/cuerpo-v3/`. Ambas Vanguardias tienen chaleco separado, faja, paños, hombrera e insignia de llama. Se conservaron las cuatro variantes de rostro, cejas y pelo y los 68 huesos/18 clips exactos por sexo.
- Se estabilizó el iris de los Cazadores y Vanguardias con una superficie unlit que conserva el tinte HEX. Se descartó iluminar las demás capas del ojo al comprobar bordes excesivamente blancos. Los pilotos se probaron en Electron, en el creador y en desplazamiento. Typecheck y 20 pruebas focalizadas pasaron. El ajuste de escudos, gorros, capas y armas queda registrado para otra tarea. Evidencia en `work/codex-vanguardia-vroid/electron/`.

## 2026-12-18 · CDX-PJ-V2, identidad de los arqueros del manglar (Codex)

- Carcaj hueco de fibra trenzada con cinco flechas, plumas modeladas, herrajes de bronce, insignia de mangle y arnés permanente en ambos sexos. Cinturón masculino reconstruido según la sección de cintura de la camisa y pantalón reales, con los paños bajo la faja. La camisa tiene malla independiente, holgura, ribete y albedo textil. Se conservaron paleta HEX y los 68 huesos y 18 clips exactos.
- Electron: creador de ambos sexos, carrera y cambio de pecho, cintura y espalda de La Diablica Espeja. Las cinco piezas de identidad continuaron presentes. Typecheck y 20 pruebas de validadores GLB, masa corporal y apariencia pasaron; evidencia en `work/codex-cazador-vroid/identidad/final/electron/` y editables en ambas carpetas de identidad.

## 2026-12-18 · CDX-PJ-V2, Cazador y Cazadora personalizables (Codex)

- Cazador masculino probado en juego con el alias específico, y Cazadora revisada. Ambos conservan los 68 huesos, matrices de bind y 18 clips originales. Los dos cargan las cuatro variantes de rostro y cejas, los tres peinados modelados y el rapado. Se comprobó el cambio real de ojos, pelo y cejas, piel, color de ropa primario y secundario vía HEX y los controles de complexión y altura. Pantalones con color secundario y albedo oscuro, rubor localizado en textura.
- El archivo `src/main.ts` estaba vacío y provocaba pantalla negra. Recuperado exactamente de HEAD; `npm run dev` abre menú, creador y mundo. El Cazador se desplazó 7,62 m y ejecutó Correr y Reposo. Se verificó que las apariencias HEX seleccionadas de ambos sexos se mantienen al crear la partida, con `guardar_apariencia_m.log` y `guardar_apariencia.log`. Typecheck y build pasaron; suite 6047 aprobadas, 9 fallos de otros sistemas (audio, traducciones, clima, vegetación y servidor local), 1 pendiente. Evidencia y capturas en `work/codex-cazador-vroid/juego-prueba/`. Pendiente acabado de holgura de prendas en contexturas extremas.

## 2026-12-17 · PN1-19, los pescados son recursos y cada uno pica a su nivel (Claude)

- Los seis peces de `data/rpg/items.json` pasan de consumibles a recursos: se les quita `use` y tienen nivel propio (1, 2, 3, 4, 6 y 8, `PROPUESTA`). `fishTableForLevel` (`src/rpg/fishCatalog.ts`) quita de la tabla de pesca los peces de más nivel que el pescador.
- La ventana de oficios dice qué se consigue al nivel actual con cada oficio. El pescador ve además la lista de peces con su nivel, sus estanques y si sólo pican de noche, y los de más nivel salen apagados.
- Los peces guardados no se pierden: se conservan en la mochila y en el banco al guardar y cargar. Las pruebas que comían la anguila usan ahora el bloque de raspadura.
- Electron: pescador de nivel 4 con la perca, la carpa, el róbalo y la anguila disponibles, y el pargo y la linterna apagados (`work/claude-pn1-oficios/qa/pn1-19-pescador-nv4.jpg`, `pn1-19-forjatodo-nv1.jpg`).
- Validación: `tests/rpg/pn1_19_pescados.test.ts`, `session`, `resourceBalance`, `mundoClima`, las pruebas de i18n (el inglés lo puso la sesión de Misiones en fb9d4e11) y `npm run build`.

## 2026-12-17 · PN1-20, peces con IA propia y reaparición contra el abuso (Claude)

- `ShoalField` (`src/sim/shoals.ts`) lleva en cada banco tantos peces como capturas aguanta. Nadan dentro del círculo. Al lanzar, el más cercano nada hasta el corcho y pica. Si tiras pronto o tarde, huye y vuelve tras `returnSeconds`. Si todos huyeron, el corcho no pica hasta que vuelve uno.
- Contra el abuso, cada captura suma presión al estanque, la presión baja con el tiempo y el banco agotado tarda `respawnSeconds × (1 + presión)` en volver, con tope `maxRespawnFactor`. Las cifras nuevas están en `data/rpg/fishing.json` como `PROPUESTA` (`shoals.fish`).
- `WaterView` pinta las siluetas en la posición de cada pez y esconde las de los que huyeron o pescaste. Los modelos de CDX-PN1-02 y la forma del estanque (REB-14) siguen pendientes.
- Validación: `tests/sim/pn1_20_peces.test.ts` (12 pruebas), `jl206_fishing`, `world` y `typecheck`.

## 2026-12-17 · Cazadora del Manglar femenina, revisión a partir de la lámina (Codex)

- Cazadora del Manglar femenina, primera revisión según la lámina original del creador del 2026-12-17. Malla nueva y modular con coleta, túnica, poncho, paños de cintura, bolsillos, guantes y botas. 68 huesos y 18 clips originales verificados. Hay 21.566 triángulos en la apariencia con coleta y 27.506 incluyendo alternativas. La revisión del parecido de la cara, las variantes de rostro y la personalización completa por prenda siguen pendientes. `work/codex-cazadora-guia/` contiene GLB, editable Blender, generador y `cazadora-comparativa.jpg`. FrankmanGames y Codex, licencia propia. La integración debe contemplar los nodos modulares nuevos y seleccionar la coleta (`Pelo_long`) en la apariencia base.

## 2026-12-16 · PN1-04, PN1-05 y PN1-10: misiones en orden, «?» y chat de misiones (Claude)

- PN1-04: un objetivo solo cuenta cuando están cumplidos los anteriores (`ActiveQuest.open` en `src/rpg/quests.ts`), y los enemigos de una fase aparecen al abrirse esa fase, no al aceptar. En «La anguila» basta con enseñarle la anguila a Nena (`talk` con `itemId`). El guardado no cambia.
- PN1-05: `QuestLog.markerState` da «?» dorado si toca hablar con el PNJ o entregarle la misión, «!» si tiene una para ti y «?» apagado si la misión que le entregas sigue en curso. Marcas dibujadas con trazos (`src/render/questMarkerArt.ts`), provisionales hasta CDX-PN1-01.
- PN1-10: el chat anota misión nueva, fase cumplida, «vuelve con…», misión cumplida, entregas, monedas, objetos y hechizos aprendidos (`src/ui/sessionChat.ts`); no anota los avances parciales.
- Electron, Vanguardia nuevo en Iguanera: ningún sato al aceptar «Lo que trajo la marea» y 2 al llegar a la orilla; Nena con «?» dorado y apagado; chat tras «Misión cumplida» (`work/claude-pn1-misiones/`).
- Visto de paso: el Vanguardia de nivel 1 murió contra los dos satos de esa misión (daño de 1 o 2 contra 60 de vida), y Nena y el jugador quedan sobre el agua en el muelle nuevo.
- Validación: `pn1_misiones`, `pn1_10_chatRegistro`, `quests`, `questChain`, `reb14_nivelMision`, i18n; `npm run build` y `npm test` en una copia limpia de HEAD (los fallos que quedaban eran trabajo sin commit de otras sesiones).

## 2026-12-16 · PN1-21, recetas de Forjatodo y Confeccionatodo de nivel 1 a 10 (Claude)

- 16 recetas nuevas en `data/rpg/professions.json`, todas `PROPUESTA` y con objetos que ya existían: arco, varita y bastón de nivel 1 para Forjatodo hasta el arco de caña de nivel 9; el casco de hierro de nivel 2 para Confeccionatodo hasta el chaleco de cuero de nivel 10. Usan madera, mineral, fibra, cuero, colmillos, algodón y peces de los otros oficios. XP de receta 12 + 3 por nivel.
- Medición con el medidor de PN1-18: del 1 al 10, unas 110 fabricaciones en Forjatodo y 105 en Confeccionatodo (`work/claude-pn1-oficios/balance_xp_pn1-21.out.md`).
- Falta: las misiones tutorial con un PNJ por oficio (sesión «PN1 · Misiones y diálogos») y recursos de nivel 3, 7 y 9 para los recolectores (PN1-22).
- Validación: `tests/rpg/pn1_21_recetas.test.ts`, `professions`, `pn1_18_oficioXp`.

## 2026-12-16 · PN1-01, la partida nueva empieza vacía (Claude)

- Regla del creador (2026-12-15): sin equipo puesto, sin monturas de prueba ni objetos de desarrollo. Sustituye al kit puesto de REB-10 (causa en `work/claude-reb10/CAUSA.md`).
- `RpgSessionFactory.newGame` ya no pone el kit ni invoca la mascota: el kit de la clase va entero a la mochila. Se quita `Character.wearStartingKit`, que nadie más usaba. Los hechizos de inicio siguen en las filas visibles (REB-10, causa 4).
- En `npm run dev` la montura y el catálogo de pruebas ya no se dan solos. Se piden a mano con la casilla «Montura y catálogo de pruebas» de Opciones › Desarrollo (clave `frankmangames.devMount` = "1", la misma que usa el QA) o con `__game.devKit()` en la consola. Las partidas de prueba siguen trayendo lo suyo.
- Electron, Cazador del Manglar nuevo en Iguanera: equipo vacío, ninguna mascota, mochila con las 11 pilas del kit y banco vacío (`work/claude-pn1-inicio/shots/pn1-01-mochila.jpg`).
- Validación: `tests/rpg/pn1_01_partidaNueva.test.ts` (sustituye a `reb10_kitInicio`), `session` y `devMount` ajustadas a la regla nueva; `typecheck`. No se corrió el escenario J-R4 de `qaElectron.mjs`, que se escribió con el kit puesto.

## 2026-12-16 · PN1-17, propuesta del ritmo de los hechizos (Claude)

- Propuesta sin aplicar, en espera del creador: dos hechizos sencillos a nivel 1 y uno nuevo a los niveles 3, 5, 7, 9 y 10 para Vanguardia, Tejedora y Cazador; los fuertes pasan a los niveles 5–10. Tabla del antes y el después en `work/claude-pn1-oficios/PN1-17.md`, pregunta en ACCIONES_CREADOR.
- No cambia ninguna cifra de `data/`.

## 2026-12-16 · PN1-15, mover el seguimiento de misión y la mascota en «Editar interfaz» (Claude)

- Causa, vista en Electron: el seguimiento de misión (su rótulo dice «Diario de misiones») y la ventanita de la mascota rehacen su contenido al cambiar y borraban el asa del modo edición. La mascota, además, vivía en la franja de encima de la barra, que encoge al sacarla y la arrastraba lejos del puntero.
- `src/ui/map/hudLayout.ts` repone las asas que el contenido quita (los mismos nodos, con sus escuchas) y el clic del asa ya no abre el diario. `src/ui/menus/index.ts` pasa la mascota a la capa del HUD y la vuelve a enganchar al rehacer el HUD. La ventana del diario (J) ya se movía.
- Electron: los dos se arrastran, quedan en su sitio tras «Listo», con la mascota activa y tras recargar (`work/claude-pn1-mapa/qa/shots/pn115-*.jpg`).
- Validación: `tests/ui/pn1_15_editarMascotaSeguimiento.test.ts` y `uiedit01_anclas`, `typecheck` de mis archivos. `npm test` tiene 13 fallos de trabajo sin commit de otras sesiones (pesca, i18n, terreno, montura), ninguno en estos archivos.

## 2026-12-16 · PN1-18, XP de oficio con corte a 60 niveles (Claude)

- `professionRewardXp()` (`src/rpg/professions.ts`) da 0 XP cuando el oficio está 60 niveles o más por encima del recurso o la receta (`rules.noXpGap`, cifra del creador). Por debajo del corte manda la cercanía de nivel de siempre. Lo usan recoger, fabricar y pescar. La pesca deja los 10 XP planos y mira el nivel del pez.
- Informe de balance de los seis oficios en `work/claude-pn1-oficios/PN1-18.md`: huecos de los recolectores en los niveles 2–4 y desde el 10; nivel máximo de oficio 20, así que el corte aún no actúa. Sin cifras cambiadas salvo la del creador. Dudas en ACCIONES_CREADOR.
- Validación: `tests/rpg/pn1_18_oficioXp.test.ts`, `npm test`, `typecheck` y `docs:check`.

## 2026-12-16 · CDX-PJ-13, primer modelo de clase (Codex)

- Primer Centinela masculino de clase entregado en `work/codex-cdxpj13/`. Malla nueva de 14.128 triángulos con cara y manos modeladas, chaqueta corta de la Vanguardia de Brasa, protecciones y telas propias. Los 68 huesos y 18 clips conservan sus datos originales. Comparativa de reposo, carrera y equipo en `centinela-comparativa.jpg`. El prototipo usa un peinado y un rostro. Revisión visual pendiente antes de extender la serie. FrankmanGames y Codex, licencia propia del proyecto.

## 2026-12-16 · CDX-PJ-12, nuca y unión de la mandíbula (Codex)

- Revisión del 2026-12-16. Se retiró la geometría que se solapaba bajo la mandíbula, se modeló una transición continua entre cabeza y cuello con pesos progresivos y se retocó el atlas alrededor de las orejas y la nuca. Seis cuerpos con la ropa base y seis vistas vestidas con el set. Editables, GLB y comparativas en `work/codex-cdxpj12-nuca/`. Autoría de FrankmanGames y Codex, licencia propia. Integración pendiente.

## 2026-12-16 · CDX-MASC-02, ajuste de la silueta (Codex)

- Revisión de silueta del 2026-12-16. La Falcopama lleva la cabeza más alta y una frente menos abultada para mostrar ambos ojos originales. Se ajustaron el hombro, el pliegue de las alas en tierra, la apertura de las remeras en vuelo, el borde de plumas del pecho y el ángulo de la cola. GLB, editable, comparativa y validación en `work/codex-falcopama-diseno/`. FrankmanGames y Codex, licencia propia del proyecto. Pendiente de integración.

## 2026-12-16 · CDX-MASC-02 y CDX-PJ-12 (Codex)

- Revisión del creador (2026-12-16). Cráneo de 0,622 a 0,587 m. Los ojos conservan la geometría dibujada, las tintas y la orientación originales, con relieve convexo de hasta 25 mm. GLB, editable, medidas y comparativa en `work/codex-falcopama-mirada/`. Integración pendiente.
- Entrega de modelado (2026-12-16). El anillo aparecía al aplicar el tinte de piel a la primitiva del cuello, mientras el rostro conservaba su tono del atlas. Se pintaron los vértices de la unión para igualarla al atlas de cada cara. Las manos siguen usando su material teñible. Seis cuerpos, piezas originales del set, editables y comparativas frente y espalda con el tinte del juego en `work/codex-cdxpj12/`. Integración pendiente.
- Cambios de FrankmanGames y Codex con licencia propia del proyecto. Evidencia visual en Electron y verificaciones en `validacion.log` de cada entrega.

## 2026-12-15 · La fonda de las Sabanas: Cuca Saavedra pasa a Toña Saavedra (Claude)

- El creador pidió cambiar el nombre «Cuca» porque esa palabra tiene un sentido malo. «Toña» es provisional y puede cambiarse por otro.
- Cambiado en `data/rpg/npcs.json`, `data/rpg/quests.json` y `data/i18n/en.content.json`: el nombre del PNJ y las cinco menciones de «Doña Cuca». Los ids no cambian, así que los guardados siguen valiendo.
- Validación: `npm test` y `npm run typecheck`.

## 2026-12-15 · Prueba del creador desde nivel 1: PN1-01…PN1-27 (Claude)

- El creador jugó Iguanera desde cero con el Cazador del Manglar y dejó en el chat fallos y pedidos. Se ordenan en `docs/TAREAS.md`, sección «Prueba del creador desde nivel 1», en 27 filas por prioridad:
  1. el recorrido;
  2. misiones, diálogos y chat;
  3. interfaz y mapa;
  4. oficios y contenido;
  5. mundo.
- Las reglas de juego que fijó ese día quedan en `docs/diseno/00_DECISIONES.md`:
  - el «!» y el «?» sobre los PNJ;
  - el hada como recompensa;
  - la lancha, a 10 monedas de vuelta;
  - el sato grande, con 5 veces la vida y 3 veces el daño;
  - el corte de XP de oficio a 60 niveles;
  - los pescados como recursos.
- REB-06 pasa a «En curso». No hay cambios de código.
- Validación: docs:check.

## 2026-12-13 · Integración de CDX-MASC-01 y CDX-MASC-02: arpías y Falcopama con revisión anime (Claude)

- Se copian al juego `aguila_arpia.glb`, `montura_arpia.glb` y `falcopama_v3.glb` de `work/codex-monturas-anime/`, con sus editables en `arte/blender/`. Tienen los mismos clips y nodos que antes; Codex añade mallas de coberteras, rostro y huesos de plumas. El código no cambia.
- En Electron, montado con el Centinela (`mount_dev_harpy` y `mount_dev_falcopama_v3`), en tres cuartos, de frente, de perfil, de cerca y andando: el jinete queda sentado sobre el lomo y los clips corren. Evidencia: `work/claude-masc-int/monturas-juego.jpg` y `masc-*.jpg`. `montura_arpia.glb` no la usa ningún objeto.
- La consola muestra `Cannot read properties of null (reading 'program')` también sin monturas. Sale de Babylon 9 (ENG-01), no de estos modelos.
- Validación: `npm test` (5890 pruebas) y `npm run typecheck` en verde.

## 2026-12-13 · Cierre del refactor ARQ-01…06: mapa real y propuesta ARQ-07 (Claude)

- `docs/ARQUITECTURA.md`, sección nueva «Mapa tras ARQ-01…06».
  - Líneas: `main.ts` 2.864 (2.876 antes de ARQ-05), `world.ts` 3.853, `menus/index.ts` 1.854, `content.ts` 2.032.
  - Lo que salió de cada archivo y lo que queda dentro.
  - Dependencias: `sim→rpg` 32, `rpg→sim` 17 (13 son `rng`/`vec2`), `ui→rpg` 53 (36 de tipos), `ui→sim` 23.
  - Seis focos de espagueti y una propuesta ARQ-07…14, sin empezar: la autoriza el creador.
- Validación: docs:check.

## 2026-12-13 · ENG-01, error de consola «reading 'program'» en cada partida nueva (Claude)

- Causa (Babylon 9.39): la creación de personaje cierra su vista previa 3D al pulsar «Empezar». El modelo de la vista previa termina de cargar después, crea su material PBR sobre la escena cerrada y ese material pide la textura BRDF. Babylon la prepara con el motor ya destruido: `Effect.isReady()` responde `true` en un motor destruido y el pase `rgbdDecode` lanza el error. Instrumentado en Electron: el efecto era de otro motor, destruido, y al cerrar aún no existía la BRDF.
- Arreglo: `src/render/disposeWhenSettled.ts` crea la BRDF antes de cerrar y espera a que esté lista; el material tardío la reutiliza. Vale también para la vista previa del compendio.
- Prueba nueva `tests/render/eng01_disposeWhenSettled.test.ts` (NullEngine): falla con el código anterior.
- Electron: antes, 3 de 4 partidas nuevas daban el error; después, 0 de 4. En la misma sesión se comprobaron los cambios de ARQ-05: banner de zona, tooltip dentro de la ventana y clic junto a un enemigo que lo ataca. Evidencia en `work/claude-eng01b/`.
- Validación: 5896 pruebas, typecheck.

## 2026-12-13 · ARQ-05, pruebas que copiaban la lógica (Claude)

- Sustituidas por pruebas de la función real, extrayendo esa función del código que la usa (sin cambiar comportamiento):
  - `jug04_clickProximity`: copiaba el bucle de `moveToGround()`; ahora `enemyNearClick` (`src/ui/clickMove.ts`) con enemigos de un `World` real. Sus tres pruebas de PNJ probaban una búsqueda por proximidad que el juego ya no hace (CLA-NPC-01) y pasan a probar el borde del radio y el orden.
  - `jl31_tooltipPlacement`: replicaba `Tooltip.place()`; ahora `placeTooltip` (`src/ui/menus/tooltipPlace.ts`).
  - `ed02_gizmo`: copiaba las fórmulas y comprobaba un z-index que el código ya no usa; ahora `gizmoSnap.ts` (mover, girar, escala uniforme por el eje que más cambió).
  - `j15_enemyPlate`: estimaba anchos a mano; ahora `plateSize` (`src/render/plateSize.ts`) con una medida fija.
  - `ui16_deathBanner`: copiaba la cola y el texto; ahora `BannerQueue` y `deathContextText` (`src/ui/menus/banners.ts`), con temporizadores falsos. Las llamadas de `menus/index.ts` usan `BANNER_PRIORITY` en vez de números sueltos.
- Queda `jl53_chatGrip` (mini DOM falso): probar `ChatBox` de verdad pide un entorno DOM en Vitest, que no está instalado.
- Validación: 5894 pruebas, las mismas que antes, más typecheck y build.

## 2026-12-13 · ARQ-03, los datos ya no dependen del render (Claude)

- Los tipos de los perfiles visuales de `data/spell-fx.json` (`SpellFxProfile`, sus fases y `BurstOptions`) pasan de `src/render/fx/` a `src/data/spellFxTypes.ts`. `spellFxSchema.ts` los toma de ahí; `spellProfile.ts` y `particles.ts` los reexportan, así nada más cambia.
- Prueba nueva `tests/data/arq03_capas.test.ts`: lee los imports reales de `src/data`, `src/sim` y `src/rpg` y falla si alguno importa render, UI, escenas o Babylon (comprobado que falla con el import viejo). `src/data/schema.ts` sigue tomando dos tipos de `src/camera/` (lógica pura, sin Babylon).
- Validación: typecheck y suite en verde.

## 2026-12-13 · VFX-04, la Flecha de pólvora cae en arco (Claude)

- La flecha sale de la mano y sube en parábola hasta el punto apuntado. La altura crece con la distancia (0,5 m + 0,3 m por metro, tope 3,5 m) y vuela a 16 m/s, como mínimo 0,3 s; cifras visuales en el bloque `arcShot` de `data/fx.json`. Al caer estalla con el área a su tamaño real (radio 2,4 m) y el impacto del perfil. El proyectil del perfil pasa de bola a punta de flecha orientada en el vuelo.
- El daño sigue entrando al lanzar, como pidió el creador; los números salen antes de la caída. El suceso `cast` lleva ahora el punto del área ya recortado al alcance, así la flecha cae donde la simulación aplicó el daño también con el cursor fuera de alcance.
- Validación: `tests/render/vfx04_arcShot.test.ts` (8 pruebas: parábola, cima según distancia, datos y punto recortado), `npm test` (5890) y typecheck en verde. En Electron, a 3, 7 y 11 m la cima llega a 2,2, 3,4 y 4,2 m y cae en el punto apuntado (`work/claude-vfx04/arco.log`); capturas de vuelo e impacto en cámara lenta en `work/claude-vfx04/hoja.jpg`.

## 2026-12-13 · ENG-01, Babylon sube de 7.54.3 a 9.39.0 (Claude)

- `@babylonjs/core`, `loaders` y `materials` pasan a 9.39.0. No hubo roturas de tipos ni de pruebas.
- Regresión encontrada en Electron: hierba y flores salían negras. Babylon 9 comprueba los materiales también fuera del pase de profundidad, y el material de profundidad con viento (`windDepthMaterials.ts`) guardaba su efecto en el pase actual, pisando el del color. Ahora usa el pase del mapa de profundidad, la misma regla que el `DepthRenderer` de Babylon 9. Prueba nueva en `tests/render/windDepthMaterials.test.ts`, que falla sin el arreglo.
- Validación: `npm test` (5882), typecheck y build en verde. En Electron (`work/claude-eng01/fps-9d.log`, captura `eng01-9.39.0-arreglado.jpg`), el pueblo va a 103 FPS y tras andar a 100 (p95 14,7–16,5 ms), contra 107/103 (p95 12,6–13,1 ms) en 7.54.3 (`fps-7.log`). Sin errores de consola.

## 2026-12-13 · ARQ-06, el bucle de frame sale de main.ts (Claude)

- `src/app/frameLoop.ts` guarda el esqueleto del fotograma: límite de FPS, tope de 0,25 s, orden de las fases y mediciones. `main.ts` pasa a tener cinco funciones de fase con nombre. El código de cada fase se movió sin cambios.
- Validación: 4 pruebas nuevas (`tests/app/arq06_frameLoop.test.ts`), `npm test` (5881), typecheck y build en verde. En Electron (`work/claude-arq06/qa.log`, `pausa.log`, `arq06-juego.jpg`), el mundo corre, el clic de andar mueve al jugador, el editor pausa el mundo y las mediciones siguen llenándose.

## 2026-12-13 · ARQ-02, la interacción sale del World (Claude)

- Hablar con PNJ, recoger botín y el diálogo abierto pasan de `src/sim/world.ts` a `src/sim/interaction.ts`, con el patrón de anfitrión de `fishing.ts` y `gathering.ts`. Sin cambio de comportamiento.
- Validación: 4 pruebas nuevas (`tests/sim/arq02_interaction.test.ts`), `npm test` (5877) y typecheck en verde. En Electron, el clic en el botín lejos de los PNJ dispara `commandPickup` y lo recoge 3 de 3 (`work/claude-arq02/botin.log`). Los dos fallos de `casos.log` eran del guion: la bolsa quedaba detrás del herrero y la veta pedía minero 5.

## 2026-12-13 · AUD-PUL-01, muestras de música para los pisos de la mazmorra (Claude)

- El creador da tres pistas de mazmorra de referencia (iguales a `assets/dev_dungeon/dungeon1-3.ogg`, de otro juego, no publicables) y pide versiones propias para los pisos, con sus instrumentos principales («como la flauta que suena»).
- Clean-room: se midieron solo carácter y timbre (`analizar_referencias.py`, `timbre_referencias.py`; `analisis.json`, `timbre*.json`). Melodía, armonía y ritmo están escritos desde cero.
- Lo que lleva cada una: un bordón grave de la en 1 y 2; la flauta con vibrato como voz principal en 2 y 3; voces suaves en registro medio en 1; casi sin percusión.
- Tres muestras de 49–62 s a −16 LUFS, una por franja de tema: «Raíces de la cripta» (pisos 1–30), «Agua bajo la piedra» (31–70) y «Oro de los hondos» (71–100). Están en `work/claude-audpul01/mazmorra_v1/`, con `ESCUCHAR_mazmorra.mp3` (referencia 15 s y muestra propia). Nada integrado.
- Al creador «la segunda cancion no me gusta nada»: «Agua bajo la piedra» se rehízo desde cero (v1b). Tiene melodía que fluye, contracanto propio de oboe, gotas dentro del acorde, pulso suave y crecida en la tercera pasada. La v1a se conserva como `humedo_v1a.mp3`, `stems_humedo_v1a/` y `mazmorra_muestras_v1a.py.txt`.
- Luego el creador pidió que la mazmorra suene a «misterio, desesperanza y combate e incertidumbre» al ir bajando, y que «Agua bajo la piedra» quede «para alguna zona». Esa pieza pasó a `work/claude-audpul01/reserva/` y al catálogo (`reserva-zonas`). Las tres piezas se rehicieron (v2): pisos 1–30, misterio, con bajo cromático, tritonos y latido; pisos 31–70, desesperanza, «Donde no llega la luz», con bajo de lamento, campana y coro; pisos 71–100, combate, con ostinato frigio, metales y tambores de guerra. Las tres usan graves pesados y una crecida, como las referencias. Los stems v1 se borraron sin manifiesto previo (anotado después en `work/_maintenance/2026-12-13_audpul01_stems_mazmorra_v1.md`); se regeneran con `mazmorra_muestras_v1b.py.txt`.
- El creador aclaró que la canción de cada piso se sortea («cada que entramos a algun piso se elije al azar la cancion»), no va por franjas: las piezas entrarán a la bolsa aleatoria de `DungeonPlaylist` (`src/audio/contextMusic.ts`). Pidió versiones más rápidas: `raices_rapida` (144 bpm), `humedo_rapida` (118) y `oro_rapida` (152) suman motores de spiccato, marimba, tambores y timbal (`ESCUCHAR_mazmorra_rapidas.mp3`).
- Integración («Las seis»): `mazmorra_completo.py` hace los bucles (intro y pasadas que suben, pasada sin melodía y crecida que vuelve a bajar antes de la costura; salto de costura ≤ 0,003) y los exporta a `assets/audio/music/cripta/{raices_de_la_cripta,donde_no_llega_la_luz,oro_de_los_hondos}{,_rapida}.ogg`; fila nueva en PROCEDENCIA. `ContextMusicPlayer.update` recibe el piso: cada piso nuevo saca una canción de la bolsa (`DungeonPlaylist`, seis sin repetir), la pelea del guardián no la cambia y salir y volver sortea otra. Se quita la rotación de desarrollo de `dev_dungeon`. Pruebas en `tests/audio/audio.test.ts`; `npm test` (5898), `typecheck` y `build` en verde, `checkPublishable` limpio.
- Electron (`work/claude-audpul01/qa/mazmorra_electron.log` y `_2.log`): la entrada a la mazmorra suena una canción propia en bucle (107 s, 104 s) y la del guardián entra y sale. `audioMazmorra` sigue fallando después, al salir: el personaje vuelve vivo a Azuero, pero en pelea, y suena `campo_pelea` en vez de `region:los_santos` (sonda: 12 s seguidos en `field_fight`). No lo toca este cambio y no se ajustó la prueba.

## 2026-12-13 · MUN-PERSIST-01, el mundo de fuera no se reinicia (Claude)

- El creador (2026-12-13) fijó la regla: entrar y salir de un interior no reinicia nada; los bichos siguen con su reloj de reaparición, también en la mazmorra. Queda escrita en `diseno/00_DECISIONES.md`.
- Al entrar en el banco, una casa o la cripta, el mundo de fuera se guarda en vez de tirarse. Al salir vuelve con `World.elapseAway`: corren la reaparición, los recursos, los cardúmenes, los cadáveres y el botín, con un tope de 2 h.
- Los pisos de la cripta se guardan igual. Un piso limpio sigue limpio hasta `floorRespawnSeconds`, 900 s, cifra PROPUESTA en `data/dungeon.json`.
- Validación: 5 pruebas nuevas en `tests/sim/munPersist01_elapseAway.test.ts`. En Electron, el banco, la casa y la cripta devuelven el mismo mundo con los mismos vivos y el muerto sigue muerto. El piso 1 limpio sigue con 0 vivos al volver del piso 2. Evidencia: `work/claude-munpersist01/qa.log` y capturas.

## 2026-12-13 · AUD-PUL-01, muestras de la música de región nueva (Claude)

- El creador pide reemplazar la música vieja: las 9 pistas de región (`regiones.py`, motivo automático) siguen sonando.
- Temática por zona, con melodía escrita a mano: Mejorana de la sabana (Los Santos), Diablos del cañaveral (Herrera), Brisa de Iguanera, Neblina del Barú (tierras altas), Raíces del manglar (Chame), Darién profundo, Mar de las Perlas (islas), Lamento de la Tulivieja (Ancón) y Tambor de pelea (pelea de campo).
- Muestras de 24–55 s a −16 LUFS con stems y comparativa antes/después en `work/claude-audpul01/regiones_v1/` (`COMPARAR_regiones.mp3`, índice `.txt`).
- El creador las aprobó todas («Todas, dale go»). `regiones_completo.py` arma bucles sin costura de 1:22–1:56: intro, pasadas que suben de nivel y una pasada de solo ritmo. Exportados en Ogg/Opus sobre los mismos archivos de `assets/audio/music/region/`, con fila nueva en PROCEDENCIA.
- Validación: `npm test`, typecheck y build en verde. En Electron (`work/claude-audpul01/qa/regiones.json`, 4/4), Azuero, Darién y Bocas piden y hacen sonar su pista, y las 9 se decodifican con la duración nueva.

## 2026-12-13 · ARQ-01 comprobada y ARQ-04, tests por sistema (Claude)
- **ARQ-01**: el clic se probó en Electron con un clic de ratón real en los 12 casos (banco, casa, cripta, enemigo, pez picado, piedra, PNJ, botín, recurso, taller, agua y suelo). Pasan 12 de 12; guion y registro en `work/claude-arq01/casos.{js,log}`.
- **ARQ-04**:
  - las 418 pruebas sueltas de `tests/` pasan con `git mv` a carpetas por sistema;
  - sólo cambian sus rutas relativas;
  - la suite ejecuta las mismas 5.868 pruebas;
  - se actualizan las rutas citadas en los documentos vigentes; el histórico no se toca.
- **Observación**, sin tocar: al salir del banco el mundo exterior se rehace sin enemigos hasta reiniciar la partida.

## 2026-12-13 · CDX-MASC-01 y CDX-MASC-02, revisión anime de las monturas (Codex)

Revisión anime del creador (2026-12-13). Nuevos cráneos, ojos, pico, gorguera y timoneras. El águila conserva las alas y remodela el pecho. La montura pequeña lleva un torso nuevo con pintura por vértice y contornos propios. Entrega Blender (2026-12-13). Cráneo de 0,81 a 0,62 m de ancho, arco de la nuca ajustado y retoques de alas y tarsos. Se conserva el antifaz simétrico y las regiones de tinte. Editables, GLB, comparativas y `validacion.log` en `work/codex-monturas-anime/`. Pendiente de revisión e integración por Claude. Se comprobaron en Blender y Electron los 18 clips de las tres monturas. Autoría de FrankmanGames y Codex con licencia propia del proyecto.

## 2026-12-13 · CDX-MASC-01, revisión anatómica (Codex)

Revisión del creador (2026-12-13). Ambas arpías remodeladas con referencias anatómicas de ejemplares reales. Tarsos más cortos y robustos, alas de perfil fino y mayor envergadura, con pico, gorguera y garras rehechos en la montura pequeña. En vuelo, 6,83 m y 4,29 m de ancho en las fases medidas. El asiento acompaña al lomo y baja 23,5 cm y 20,5 cm respectivamente en la escala de los GLB. Editables, GLB, referencias y comparativas en `work/codex-cdxmasc01-proporciones/`. Claude integra tras revisión visual. Validación en `validacion.log` y en el visor de Electron. Autoría de los cambios de FrankmanGames y Codex con licencia propia del proyecto.

## 2026-12-13 · CDX-MASC-01, águila arpía y montura (Codex)

Entrega Blender en `work/codex-cdxmasc01/`. Águila de 2,96 m y montura de 1,73 m en reposo, con pecho más ancho, alas con coberteras modeladas y movimiento secundario de plumas y cola. Asientos de 2,170 m y 1,404 m. Once clips verificados en Blender y Electron. Comparativa junto al caballo en `comparacion.jpg`, hojas por modelo y bucles en `movimiento.webp`. Pendiente de revisión e integración por Claude. Los dos GLB y sus editables se entregan con el generador, el validador y las medidas por fase en `medidas.json`. Ajustes de FrankmanGames y Codex, licencia propia del proyecto.

## 2026-12-13 · CDX-PJ-03, equipo de los seis héroes (Codex)

Entrega de modelado en `work/codex-cdxpj03/` (2026-12-13), pendiente de revisión e integración por Claude. 136 conjuntos revisados en los seis cuerpos. Se ajustaron las 135 piezas de cabeza y las 88 de espalda. `conjuntos.md` identifica por conjunto las piezas sin malla propia. 28 láminas de perfil en `laminas/`, comparativa inicial en `niveles-1-10.jpg` y seis bibliotecas GLB con sus editables. Las mirillas quedaron libres en las muestras frontales y las capas pasaron la comprobación contra la cadera. En Electron se capturaron 1.632 perfiles de caminar y correr. Blender muestreó ocho fases por clip y cuerpo. Autoría de los ajustes: FrankmanGames + Codex, licencia propia del proyecto.

## 2026-12-13 · CDX-PJ-11, ajuste de la Diablica Espeja (Codex)

- Falda de campana de 0,975–0,981 m en reposo, con un máximo de 1,32 % de diferencia entre diámetros en 450 poses. Se suavizaron los hombros de las tres heroínas, se ajustó el cuello al tono de la cara muestreado bajo la mandíbula y se sujetaron las cintas del tocado a la banda, detrás de las orejas.
- El creador señaló a La Espeja como referencia de diseño. Se ajustó la careta de su GLB a los ojos de los seis héroes, con sus UV y material, como variante del mismo tocado. La vista de Electron conserva como referencia al PNJ original con sus gestos de quitarse y ponerse la careta. Para CDX-PNJ-01 queda el criterio de personalidad e indumentaria según el oficio.
- Entrega en `work/codex-cdxpj11/`, con editables, GLB de cuerpos y de piezas, vista vestida y variante en `con-careta/`. `referencia-centinela.jpg` y `careta-pnj-y-heroes.jpg` reúnen la revisión visual. Las medias tuvieron cruces en 13 de las 150 muestras de carrera, concentrados en los héroes hombres. Pendiente de Claude la revisión en el juego y la integración.

## 2026-12-13 · Integración de CDX-BLENDER-03: Piedra de viaje (Claude)

- La geometría revisada de Codex entra en `assets/models/piedra_viaje.glb` sin materiales (426 KB en lugar de 7,7 MB). El color y el relieve del atlas pasan a `assets/textures/piedra_viaje_{albedo,normal}.png`. `scripts/integrar_piedra_viaje.py` lo regenera.
- `stoneView` vuelve a descartar las caras ocultas (se quita el apaño a dos caras del 2026-12-12) y pinta la piedra con el atlas. Comprobado en Electron desde cuatro ángulos y de cerca: pilares enteros y texturas cargadas (`work/claude-pj04/piedra4.jpg`).

## 2026-12-13 · ARQ-01, enrutador de clics, e investigación VFX-03/04 (Claude)
- **ARQ-01**, autorizada por el creador («tambien no te olvides de la tarea de la arquitectura del juego»):
  - el clic de andar de `main.ts` deja de ser una cadena de `if`: `src/input/clickRouter.ts` recorre la lista ordenada `CLICK_PRIORITY` (vuelo, edificios, enemigo, pez picado, piedra, PNJ, botín, recurso, taller, agua, suelo);
  - no cambia el comportamiento;
  - pruebas: `tests/input/arq01_clickRouter.test.ts`, 5 pruebas; la suite completa da 5.867 en verde;
  - Electron: el clic sobre el PNJ abre el diálogo, sobre el enemigo lo fija como objetivo, sobre el recurso recolecta y sobre el suelo anda. Evidencia en `work/claude-arq01/`.
- **ARQ-02…06** quedan autorizadas, una por entrega.
- **Efectos «de firma»**: investigación en `work/claude-vfx03/INVESTIGACION.md`. babylon.quarks pide Babylon 9 (usamos 7.54); el holograma y la explosión se montan con piezas propias. VFX-03 (aparición) y VFX-04 (flecha en arco con explosión de zona) quedan propuestas.

## 2026-12-13 · VFX-02, efectos de los hechizos de la rebanada 1–10 (Claude)

- `data/spell-fx.json` pasa de 19 a 36 perfiles. Los 17 nuevos cubren lo que faltaba hasta el nivel 10: ember_mine, fiery_slash, stunning_pommel, bulwark y ember_chain (Vanguardia); voltaic_arc y frost_recoil (Tejedora); hawk_eye, vine_arrow y heron_leap (Cazador); y los pergaminos stone_skin, wolf_spirit, time_echo, still_aegis, bramble_snare, seer_dust y double_monsoon. Los 19 perfiles anteriores no cambian y `spells.json` no se toca. Generador: `work/claude-vfx02/gen.py`.
- `src/render/fx/spellFx.ts`: un hechizo con perfil de área «self» o «single» ya no crea una malla de área sin longitud en NaN (`hasAreaShape`). Los hechizos sobre uno mismo pintan su impacto y su disipación sobre el pecho del lanzador, porque no emiten suceso de daño y esas fases nunca se veían.
- Electron (`work/claude-vfx02/vfx.js`): los 17 hechizos se lanzaron ante un Sato Cimarrón, con cuatro capturas por hechizo en `work/claude-vfx02/capturas/` y resúmenes `hojas/` y `resumen_{1,2}.jpg`. No quedaron mallas en NaN y la escena se mantuvo a 126 FPS. Los colores tierra y piedra no se distinguían del suelo de tierra, así que se aclararon. Piel de piedra y Ojo de halcón siguen siendo discretos de noche.
- Validación: typecheck, 5 862 pruebas, build y docs:check.

## 2026-12-13 · AUD-PUL-01, pasos por superficie y efectos rehechos (Claude)

- El creador escuchó las comparativas y aprueba integrar pasos y efectos como primeras versiones: «aun suenan sinteticos pero como primeras versiones me parecen bien para integrarlos».
- Pasos: 36 WAV sintetizados por `scripts/audio/render_pasos.py` (seis superficies × seis variaciones). `src/audio/surface.ts` elige la superficie bajo el jugador y una variación distinta de la anterior. La receta `footstep_<superficie>` queda de respaldo.
- Efectos: `scripts/generateSfx.mjs` rehace por capas los diez más oídos, añade una sala propia y los iguala a −13 LUFS. Regenerados, son idénticos byte a byte a los escuchados (`work/claude-audpul01/efectos_v1/`).
- Electron (`work/claude-audpul01/qa_pasos_electron.mjs`, `qa/pasos.json`) 4/4: cargan 6×6 variaciones; a pie suenan 14 pasos de hierba con cinco variaciones, todos de muestra. El preset de prueba empieza montado y montado no hay pasos del jinete, como corresponde.
- Música de título: el creador elige la A («usa la A»). `work/claude-audpul01/titulo/titulo_A_completo.py` la alarga a 105 s en bucle con el mismo tema, instrumentos y sala: saloma, tema dos veces, una parte central nueva en mi menor, la saloma en violín y el tema dos veces más. Sale a −16 LUFS en Ogg/Opus. Va como `assets/audio/music/titulo/portada_saloma_y_mejorana.ogg`. Electron (`qa_portada_electron.mjs`, `qa/portada.json`) 2/2: la portada pide la pista nueva y no la anterior. `tests/audio/audio.test.ts` fija la pista nueva por decisión del creador.

## 2026-12-13 · CDX-BLENDER-03, Piedra de viaje (Codex)

- Los cuatro pilares del GLB vigente tenían volumen firmado negativo. El candidato tiene envolventes cerradas y orientadas hacia fuera. La captura `work/codex-cdxblender03/comparativa-electron.jpg` enfrenta ambas versiones con descarte de caras posteriores desde cuatro ángulos.
- El pavimento usa ladrillos grises escalonados con juntas, cantos erosionados y fisuras. El concreto tiene poros y vetas suaves. El cristal turquesa tiene facetas pulidas, reflejo y emisión. Se conservan los dos nodos y el pivote de giro. La lámina `work/codex-cdxblender03/materiales.jpg` reúne las vistas de detalle.
- El GLB trae color, normales y rugosidad embebidos, y el editable tiene los mapas empacados. Electron cargó los tres mapas en el visor de arte. El cargador estático del juego y `stoneView.ts` aún usan el color por vértice y materiales propios. La revisión del creador y la integración por Claude quedan pendientes.

## JL-36: pruebas de deshacer/rehacer del editor (2026-11-20)

- **Qué:** 16 pruebas dedicadas de undo/redo para `EditorDoc`: colocar (casa, árbol, estanque), mover (prop, PNJ, scatter adoptado), girar (casa 90°, placement 15°), borrar (prop, placement), casos compuestos (undo múltiple, redo tras nuevo cambio, begin/commit sin cambios, dirtyFiles).
- **Archivos:** `tests/world/jl36_editorUndoRedo.test.ts` (nuevo).
- **Validación:** 16/16 pruebas verdes, `npx tsc --noEmit` sin errores nuevos, suite 3078/3079 (1 fallo pre-existente JL-04).
- **Commit:** `5c9cf1c`, push OK.
- **Evidencia:** salida de pruebas en esta sesión.

## JL-37: scripts/checkDocs.mjs — verificación de rutas en ESTADO_ACTUAL.md (2026-11-20)

- **Qué:** Script que extrae las rutas `src/…`, `data/…`, `scripts/…`, `tests/…`, `electron/…`, `assets/…`, `docs/…` citadas en `docs/ESTADO_ACTUAL.md` y verifica que existan. Expande patrones `{a,b}`, normaliza `:linea`, `<id>` y `NNN.json`.
- **Resultado:** 168 rutas citadas, 0 rotas.
- **Pruebas:** 13 pruebas verdes (`tests/data/jl37_checkDocs.test.ts`): expandBraces (4), normalizeRoute (3), extractRoutes (5), integración contra documento real (1).
- **Typecheck:** sin errores nuevos (solo `scripts/balance/balM3.ts` ajeno).
- **Commit:** `4d94fed`. Push OK.

## 2026-12-13 · Auditoría, PNJ y gesto de oficio (Claude)

**Pedido del creador:** arquitectura, carencias de MMORPG, zona de clic de PNJ, no hablar en combate, quieto durante el diálogo, animaciones de oficios y VFX de hechizos.

**Hecho:** CLA-NPC-01 (se quitó el radio invisible de 2,5 m; `World.inCombat`, `setDialogue`; aviso en combate) y CLA-OFI-01 (gesto provisional por oficio con clips existentes, a la espera de los propios). Tareas nuevas: CDX-ANIM-OFI-01 (Codex: cinco clips y cuatro herramientas) y VFX-02 (Claude: perfil para cada hechizo de la rebanada; hoy 19 de 108 tienen). Propuesta de limpieza ARQ-01…06, sin autorizar.

**Validación:** `tests/rpg/cla_npc01_dialogo.test.ts` y `tests/render/cla_ofi01_workAnim.test.ts`; Electron con la herrera de Villa Raspadura y con veta, cedro y bijao. Evidencia: `work/claude-auditoria/` (`INFORME.md`, `deps.txt`, `npc.js`, `oficio.js`) y capturas `work/claude-mazmorra/shots/{npc,oficio}-*.jpg`.

## 2026-12-13 · Integración de CDX-PJ-10 y CDX-PJ-11: Diablica Espeja y cuerpos de los héroes (Claude)

- Se copian al juego los seis sets de `work/codex-cdxpj11/*-piezas.glb` (`assets/models/sets/diablica_espeja/`), los seis cuerpos (`assets/models/heroes_h/`, `heroes_m/`) y sus editables. Mismos nodos, clips y huesos que antes; el código no cambia.
- Electron, con la cámara de juego (tres cuartos desde arriba a 4 m, de frente y de espalda de cerca) y el set completo en los seis héroes: la falda es una campana redonda hasta encima de la rodilla, los hombros de las heroínas son caídos y las cintas del tocado nacen de la banda. Evidencia: `work/claude-pj11i/seis-heroes.jpg` y `work/claude-pj11i/pj11i-*.jpg`.
- Queda visible un anillo rojizo en el cuello, entre el blusón y la cara, sobre todo en los héroes hombres. No se probó la carrera en el juego: Electron se cerró varias veces durante la sesión. La redondez en movimiento la mide Codex en `movimiento.json`.
- Validación: `npm test` (5872 pruebas) y `npm run typecheck` en verde.

## 2026-12-23 · CDX-VIEJO-07 (Codex)

- Tres satos esculpidos y texturizados desde el concepto en `work/codex-cdxviejo07/`. Se cierran cuello y cabeza y se remodelan orejas, hocico, cola y patas; material de pelaje UV de 1024 px por variante. Jefe más robusto y grande; Aullador delgado y atigrado.
- Validador: 19 huesos, jerarquía y posiciones locales conservadas, siete clips y duraciones, pesos normalizados; 9.764–9.860 triángulos por modelo. Comparativa en Electron con héroe, reposo, carrera y ataque, `comparativa.jpg` y `hoja_clips.jpg`. Pendiente revisión de arte e integración PN1.

## 2026-12-24 · CDX-VIEJO-08 (Codex)

- Trampero del Matorral y Curandero de Huesos modelados con el aspecto anime confirmado por el creador. Referencia vigente: `work/codex-cdxviejo08/lamina_anime.png`. La anatomía humana y los materiales del rostro parten de las bases del proyecto, con ropa, sombreros y utilería nuevos.
- Se verifican 16 huesos, jerarquía y matrices originales, siete clips con sus duraciones, los pesos de las manos, 9.781/9.667 triángulos y texturas de hasta 1024 px. `comparativa.jpg`, `hoja_clips.jpg` y `validacion.log` en la carpeta de trabajo. Pendiente revisión e integración PN1.

## 2026-12-24 · CDX-VIEJO-09 (Codex)

- Diablico Sucio en `work/codex-cdxviejo09/`: máscara tallada, cuernos, tela a bandas, cola y cascabeles con lámina anime. El rig está listo para reemplazar al diablillo provisional tras revisión e integración.
- Se comprueban 19 huesos, nombres, matrices, ocho clips y duraciones, 9.800 triángulos, un atlas de 1024 px y 16 capturas en Electron. Evidencia en `comparativa.jpg`, `hoja_clips.jpg` y `validacion.log`.

## 2026-12-24 · CDX-VIEJO-10 (Codex)

- Tres aves distintas en `work/codex-cdxviejo10/`: Gallote Pelón, Talingo Carterista y Gallote Rey. Lámina anime, alas con plumas modeladas, picos, patas, ojos y paletas propios.
- 15 huesos, seis clips y tiempos originales, 9.800 triángulos por ave y atlas 1024. Vistas a cámara de juego, reposo, aleteo, planeo y picada en las 32 capturas de Electron. Evidencia en `comparativa.jpg`, `hoja_clips.jpg` y `validacion.log`. Pendiente revisión e integración PN1.

## 2026-12-24 · CDX-VIEJO-11 (Codex)

- Once modelos para la Cripta en `work/codex-cdxviejo11/`. Matón con atuendo rural, Sacristán sin cabeza con hábito y llaves; ratas, guardianes y brutos con acabados de piedra, cueva y huaca.
- Jerarquías y clips originales conservados con sus datos exactos. 3.024–9.734 triángulos, mapas hasta 1024 px, once editables, cuatro comparativas y 132 capturas Electron en reposo, carrera y ataque. Pendiente integración y comprobación con la iluminación del piso real.

## 2026-12-24 · CDX-VIEJO-12 (Codex)

- Zorro de Ceniza y Lobo Espiritual en `work/codex-cdxviejo12/`: escultura anime, rostro y pelaje pulidos, seis aspectos sobre una sola malla por especie. La cola nueva del zorro usa los ocho huesos originales.
- Rig de 51 huesos, nueve/ocho clips exactos, 9.408/9.407 triángulos. En Electron se seleccionaron los doce aspectos y se midieron 29,48 MB de memoria por mascota con mipmaps. Evidencia en las hojas de aspectos, la comparativa junto al héroe y los registros de validación. Pendiente integración PN1.

## 2026-12-24 · CDX-MASC-03 (Codex)

- Siete mascoturas revisadas en `work/codex-cdxmasc03/`. Se ajustan hocico y cuerpo del tapir, crin y perfil de la mula, perfiles de alas, materiales y movimiento secundario. Las Falcopamas recogen las alas en tierra con continuidad en despegue y aterrizaje.
- Se conserva el número de triángulos, el rig, las ranuras de material y los anclajes. 41 clips y vistas con jinete comprobados en el visor de Electron; comparativa y hojas de evidencia en las siete carpetas, más `validacion.log`. Pendiente revisión e integración.

## 2026-12-24 · CDX-MAZ-01 (Codex)

- Primer kit temático en `work/codex-cdxmaz01/`: Cripta de losa antigua. Lámina anime, tres variantes de piso y muro, esquinas, remate, portal, escaleras, nicho con copa de aceite y seis props.
- Las 19 piezas tienen una primitiva y transformaciones identidad. Validadas las medidas y los presupuestos: piso y muro 310–494 triángulos, props 220–784, boca libre de 4,50 m y dos tramos de diez peldaños. Sala 6×6 en Electron con héroe y lámparas; `renders/sala.jpg`, `geometria.json` y `validacion.log`. Pendiente revisión e integración del kit y del cambio de piso con las reglas existentes.

## 2026-12-26 · CDX-PJ-05 (Codex)

- Bastón de una mano de la Diablica Espeja en `work/codex-cdxpj05/`. La versión de Blender mide 72,5 cm y el agarre queda a 18,8 cm del talón. Cada lado va pesado a su mano en los seis héroes. Autoría FrankmanGames y Codex, licencia propia del proyecto.
- `hoja_agarres.jpg` y `validacion.log` documentan las 90 capturas del visor Electron en Reposo, Caminar, Correr, Disparar y Lanzar. Claude tiene en su cola la selección de la pieza por mano equipada y la comprobación con el set completo en el juego.

## 2026-12-27 · CDX-MANOS-01 (Codex)

- Pulgar y dedos retrabajados en ambos lados para los seis héroes. Nueve acciones editables por personaje en `work/codex-manos-01/editables/`, con clips originales y jerarquía verificados. Autoría FrankmanGames y Codex, licencia propia.
- Comparación antes y después en `work/codex-manos-01/vanguardia.jpg` y `seis_heroes.jpg`. El visor Electron compara la malla de juego con las poses calibradas, incluida la prueba con dos bastones. Queda reproducir la captura con los guantes y el equipo exactos tras la integración.

## 2026-12-27 · CDX-MANOS-02 (Codex)

- Cuerpos reparados en `work/codex-manos-malla/`. Los tres cuerpos masculinos tenían dos costuras de 26 bordes abiertos por personaje; se soldaron y se suavizó la flexión de muñeca en los seis modelos. Los modelos alternativos comparten la anatomía continua y el guante de la Diablica se ajusta a la misma superficie. Autoría FrankmanGames y Codex, adaptación propia sobre las bases VRoid CC0 ya registradas.
- `vanguardia.jpg` y `validacion.log` documentan la comparación antes y después, con las poses vigentes y 144 capturas. La integración de malla se encola antes de CDX-MANOS-01.

## 2026-12-27 · CDX-PJ-06 (Codex)

- Carrera a 1,4 ciclos/s, 4,40 m por ciclo y avance natural propuesto de 6,16 m/s. Se midió 0,34 mm de deslizamiento máximo en apoyo plano en una reproducción del GLB a 600 muestras por ciclo. Los cuerpos activos traían un clip de 0,967 s. Entrega para los seis héroes en `work/codex-cdxpj06/`, con editables Blender y el antes y después en Electron.
- El injerto conserva las mallas y los otros 17 clips y ya se probó sobre la Vanguardia con las manos reparadas. Pendiente de Claude mantener la cadencia de caminata y revisar capas equipadas y transiciones a cámara de juego. Autoría FrankmanGames y Codex, animación propia del proyecto.

## 2026-12-28 · CDX-PJ-07 (Codex)

- Siete clips revisados en seis héroes, con duraciones y marcas intactas. Marcha con zancada de 1,257 m a 0,92 m/s de referencia. `work/codex-cdxpj07/` contiene los editables, el vídeo, las comparativas y el injerto probado conservando la carrera de CDX-PJ-06. Animación original de FrankmanGames y Codex. Pendiente revisar el equipo durante la integración.

## 2026-12-28 · CDX-PJ-08 (Codex)

- Blusa ajustada en seis héroes, lino mate, pliegues, cordón y espejos en volumen. Banda elevada 9–14 mm en la frente. Se reutiliza el atlas y se conserva el número de primitivas. Entrega y 36 comparativas en `work/codex-cdxpj08/`. FrankmanGames y Codex, arte propio sobre el ajuar registrado.

## 2026-12-28 · CDX-ARMA-01 (Codex)

- Se comprueba el catálogo de 66 armas de una mano. El ajuste incluye diez orbes, lanza y el bastón de respaldo. En `work/codex-cdxarma01/` están el GLB, el editable, el índice por agarre y 222 comparativas en ambas manos. Modelado propio de FrankmanGames y Codex.

## 2026-12-28 · CDX-ENE-01, Comején Raso (Codex)

- Primer enemigo entregado en `work/codex-cdxene01/raso/`. Anatomía de termita estilizada con placas individuales, paleta por vértice y 6.144 triángulos. 22 huesos y datos de cinco acciones idénticos. 18 comparativas en Electron, incluida la escala junto al caballo. Autoría FrankmanGames y Codex, arte propio.

## 2026-12-28 · CDX-ENE-01, Comején Soldado (Codex)

- Segunda entrega en `work/codex-cdxene01/soldado/`. Coraza de óxido, dos quillas, mandíbulas de hoz con dientes y articulaciones de quitina. 6.600 triángulos y GLB de 333.408 bytes. Se conservan los 22 huesos, cinco clips y su ataque. Validado en 18 comparativas de Electron. FrankmanGames y Codex, arte propio.

## 2026-12-28 · CDX-ENE-01, Nido Andante (Codex)

- Tercera entrega en `work/codex-cdxene01/nido/`. Barro en estratos, galerías hundidas y cuatro crías integradas en el caparazón. 7.648 triángulos, 325.816 bytes, 14 huesos y cinco clips conservados. Dieciocho comparativas en Electron. FrankmanGames y Codex, arte propio.

## 2026-12-28 · CDX-ENE-01, Comejenal Mayor (Codex)

- Cuarta entrega en `work/codex-cdxene01/mayor/`. Torre de barro estratificado, tres gargantas ámbar hundidas, mandíbulas articuladas y contrafuertes. 12.236 triángulos y 486.768 bytes. 12 huesos y cinco clips conservados, con comparativas en Electron. FrankmanGames y Codex, arte propio.

## 2026-12-28 · CDX-ENE-01, duendes (Codex)

- Tres duendes pulidos en `work/codex-cdxene01/duendes/`. Paja trenzada, rostro expresivo, pies invertidos y piezas por oficio. 8.182–8.328 triángulos, 6–7 primitivas, GLB de 351–356 kB, sin texturas nuevas. 16 huesos, cinco clips originales y 54 comparativas de Electron. FrankmanGames y Codex, arte propio.

## 2026-12-28 · CDX-ENE-01, anfibios (Codex)

- Cuatro modelos remodelados en `work/codex-cdxene01/anfibios/`. Venenosa verdinegra, Ojirroja delgada, Sapo del Cañaveral ancho y Rana Dorada con su diadema. Se conserva el esqueleto de 16 huesos, cinco clips y ataque. 4.280–4.950 triángulos y siete primitivas, color por vértice y comparativas en Electron. FrankmanGames y Codex, diseños propios.


## 2026-12-28 · CDX-ENE-01, fauna de la rebanada (Codex)

- Pecarí con collar claro, jabalí de colmillos curvos, caimán con escudos dorsales y garza con cuello en S y plumas modeladas. Cuatro GLB de 207–242 kB (25–40 % más que los originales de baja geometría), sin texturas añadidas. 4.050–4.800 triángulos, 5–6 primitivas y cinco clips originales preservados por especie. Quince modelos completados en Blender. `work/codex-cdxene01/fauna/validacion.log` y 72 capturas del visor de Electron. FrankmanGames y Codex, arte propio.


## 2026-12-28 · CDX-PNJ-01, lámina de Villa Raspadura (Codex)

- Ocho diseños anime con uniforme y accesorio según su oficio: herrera, sargento, boticario, pescadora, anciano, Diablica, aprendiz y portero. Se usaron nombres y roles existentes. `work/codex-cdxpnj01/lamina.png`. Pendiente de revisión visual del creador antes de modelar.


## 2026-12-28 · CDX-ANIM-OFI-01 (Codex)

- Minar, Talar, Recolectar, Pescar_Espera y Pescar_Tirar para los seis héroes. Impactos a 0,658 y 0,864 s. Mango calibrado para la mano derecha, apoyo de la otra mano y herramientas de 434–572 triángulos. Conservados los 68 huesos, mallas y 18 clips anteriores. Seis hojas y 180 capturas en `work/codex-anim-ofi01/`.

## 2026-12-28 · CDX-MAPA-ICONOS-01 (Codex)

- 24 pictogramas vectoriales originales exportados a PNG 128 × 128. Dos ciclos de corrección, 1,9–4,4 kB por icono y pruebas en gris y cuatro fondos. Se separaron banco, cofre y mercader por silueta. Evidencia y regeneración en `work/codex-mapa-iconos/`.


## 2026-12-28 · CDX-NAV-03, láminas (Codex)

- Tres láminas anime con catorce criaturas y tres entradas de mazmorra, una por familia. Se verificaron los clips declarados y se inventariaron las jerarquías de las doce criaturas existentes. Trompo y venado requieren sus propios esqueletos. `work/codex-cdxnav03/`. El modelado espera el visto bueno visual.


## 2026-12-28 · CDX-NAV-03, portales (Codex)

- Entradas del Nacimiento, los Diablicos y los Espíritus del frío modeladas y exportadas. 6.380, 4.076 y 1.740 triángulos, cinco primitivas por puerta y ningún mapa de textura. Cada vano central pasó 231 rayos de comprobación a la altura de un personaje. Doce vistas de Electron y medidas en `work/codex-cdxnav03/`. Falta comprobar el tránsito en el juego al integrarlas.


## 2026-12-28 · CDX-PNJ-01 y CDX-NAV-03, modelado (Codex)

- Ocho vecinos revisados de frente, perfil y en marcha. Se transfirieron pesos a las capas del vestuario y se orientaron los accesorios para el agarre en reposo. La Espeja conserva máscara, bastón y danzas. Evidencia en `work/codex-cdxpnj01/`.
- Catorce criaturas navideñas. Doce conservan los datos de sus clips originales y dos tienen cinco acciones nuevas (trompo y venado). 3.716–7.638 triángulos por criatura y color por vértice. Evidencia por familia y a 28 m junto a la Centinela en `work/codex-cdxnav03/`. Todo pendiente de integración de Claude.


## 2026-12-28 · CDX-PJ-07, marcha y muñecas (Codex)

- Los seis candidatos incorporan apoyos guiados, contrarrotación de pelvis y pecho, estabilización de cuello y balanceo de brazos, con ciclo de 1,03 s a 1,70 m/s. Se orientaron las muñecas de Reposo, Caminar y Correr. En el visor se reprodujo la mano de cuerda cerrada fuera de Disparar y se contrastó con la mano relajada. `work/codex-cdx-marcha-20261228/`. Queda enlazar la cadencia en el juego y aplicar la selección de agarre según el estado con el orquestador.
