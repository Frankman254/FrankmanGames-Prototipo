# Acciones del creador

Actualizado: 2026-12-20. Las preguntas 1–40 ya están respondidas:
- las preguntas, en [historico/ACCIONES_CREADOR_HASTA_2026-12-20](historico/ACCIONES_CREADOR_HASTA_2026-12-20.md);
- tu respuesta íntegra, en [historico/RESPUESTA_CREADOR_2026-12-20](historico/RESPUESTA_CREADOR_2026-12-20.md);
- lo que decide, en [diseno/00_DECISIONES](diseno/00_DECISIONES.md#actualización-del-creador-2026-12-20-rumbo-de-la-rebanada-1-10);
- el trabajo, en [TAREAS](TAREAS.md).

Lo respondido antes está en [historico/ACCIONES_CREADOR_HASTA_2026-12-18](historico/ACCIONES_CREADOR_HASTA_2026-12-18.md) y [historico/ACCIONES_CREADOR_HASTA_2026-11-18](historico/ACCIONES_CREADOR_HASTA_2026-11-18.md).

**No hay preguntas abiertas.** Aquí solo llegan entregas para que las revises, cada una con su evidencia en Electron.

# Te llegarán para revisar

Ninguna se activa en el juego sin tu visto bueno.

| Entrega | Tarea | Qué decides |
|---|---|---|
| **Listo para leer:** propuesta del compañero o compañera de travesía, en `work/claude-pn1-inicio/rumbo01/COMPANERO.md` | RUMBO-01 | Si la persona y su relación con el protagonista sirven |
| **Ya en el juego, provisional:** inicio de RUMBO-01 (3cc2f0ce). La partida nueva abre con cinco tarjetas del naufragio (Esc las salta). En la arena mojada, en (598, 213), hay una espiral firmada «su socio». Eligio responde «¿Y esa marca de la orilla?», y la línea «Rumbo» del seguimiento avanza en tres pasos. Capturas en `work/claude-rumbo01/shots/` | RUMBO-01 | Los textos, si la firma «su socio» va ya, si la pregunta a Eligio se puede repetir, y el sitio de la marca. El objetivo «Vuelve a la orilla» de `a1_despertar` apunta tierra adentro, a (650, 215) |
| **Ya en el juego, provisional:** tutorial opcional de REB-19. Tras el naufragio se elige hacerlo o saltarlo. Tiene cinco pasos: arma, prenda, encargo de Eligio, primera pelea y oficio. Cada paso da un consumible. Saltarlo no quita el kit, y Eligio lo ofrece después. Capturas en `work/claude-reb19/shots/` | REB-19 | Los pasos y sus textos, y qué piezas tiene el set de inicio que pediste el 2026-12-04: hoy cada paso da una poción o un tónico. Ojo: en Electron, la Vanguardia de nivel 1 muere contra las dos tijeretas del primer encargo si solo da golpes básicos |
| **Ya en el juego, provisional:** HECHIZO-AVISO. Antes de la primera pelea se enseña el primer hechizo de la barra. Sin tutorial sale una tarjeta, «Lanza tu primer hechizo: Embestida · Pulsa Q…», que se va al lanzarlo. Con tutorial es el paso 4 de 6. En Electron, con hechizos se gana a las tijeretas en las dos partidas. Capturas en `work/claude-hechizo-aviso/shots/` | HECHIZO-AVISO | Los textos, y si el paso del tutorial debe dar un tónico |
| **Listo para leer:** alternativas de tope de XP, en `work/claude-pn1-oficios/xp-tope/TABLA.md`. A pone un techo de ¼ de nivel por muerte. B cuenta al monstruo como si fuera de tu nivel +3 como máximo. C recorta suave, hasta ½ nivel. Ninguna cambia el ritmo normal de 1 a 10. Un jugador de nivel 9 que mata a uno de nivel 45 gana hoy 2,4 niveles; con A, ¼, y con B, 0,1. Se recomienda A + B | XP-TOPE | A, B, C, A + B o ninguna, y si el límite va por muerte o por combate |
| **Listo para leer:** ficha del guardián de la Cueva, sin activar, en `work/claude-reb14/cocuyos/GUARDIAN.md`. Se llama provisionalmente «La Mamá Cocuya», mide 2,6 m y va rodeada de cocuyos. Su golpe de área «Apagón» avisa 1,6 s antes. Al 70 % y al 35 % de vida se vuelve intocable hasta que apagas sus 3 farolillos. Tiene 480 de vida y dura unos 70–105 s, sin medir. Ya en el juego: escaleras iguales y un hilo de salida al vencerla (5bdb53e2) | PN1-26 | Si la ficha sirve, su nombre y sus cifras |
| **Ya en el juego, provisional:** llave de la Cueva (PN1-26c). La primera la da `q_coc_cerro`. Después la suelta 1 de cada 5 bichos de La Cocuyera, y nunca hacen falta más de 10 seguidos: media de 4,5 bichos frente a un peor caso de 44 sin protección. La Cocuyera tiene ahora unos 6 bichos. El guardián de la entrada se llama provisionalmente «Tito Farol». Medición en `work/claude-pn1-misiones/pn1-26c/llave-medida.txt` | PN1-26c | La densidad 18/ha, la probabilidad de 0,2, el umbral de 9, y el nombre y los textos del guardián |
| **Listo para leer:** borrador de las misiones del 9 al 10, «El papel de la Piedra», en `work/claude-pn1-misiones/reb-9a10/BORRADOR.md`. Son tres misiones de nivel 9 que cierran el Acto I con Toña y Aurelio, y en la segunda eliges a quién das la libreta, lo que cambia cómo te saludan los dos PNJ. Hoy el paso del 9 al 10 tarda 25–35 min cazando de relleno, porque no hay ninguna misión de nivel 9 | REB-9A10 | Si sirve la idea, si la elección va o mejor una cadena lineal, y la XP y los objetos |
| **Listo para leer:** Comejenal Mayor (REB-18, aee1a412), con la guarida aún apagada. Al bajar al 60 % y al 30 % de vida, el nido se cierra tras 2 y luego 3 comejenes soldado, y el jefe no recibe daño hasta que caen; el nido se abre solo a los 20 y a los 25 s. Su vida sube de 420 a 630. Bien jugado se vence en 54–59 s con la Vanguardia, 72–94 s con la Tejedora y 21–35 s con el Cazador. Con juego medio, la Vanguardia y la Tejedora pierden a menudo. Tablas en `work/claude-reb18/NOTAS.md` | REB-18 | La vida de 630, los guardianes, y si se enciende la guarida en el juego normal |
| **Ya en el juego, provisional:** caminos sin monstruos (LOBO-01, 47125b59). Ningún monstruo de zona nace a menos de 15 m de un camino, ni el lobo alfa a menos de 40 m, así que hay menos monstruos en total: Azuero conserva un tercio, Iguanera dos tercios y Sabanas tres cuartos. En La Cocuyera, los duendes de «Los que espantan las luces» van en dos grupos de tres (DUENDES-01). Capturas en `work/claude-reb14/cocuyos/shots/` | LOBO-01 / DUENDES-01 | Si aceptas menos monstruos, las distancias de 15 y 40 m, y si quieres más avisos de peligro aparte del color de nivel |
| **Listo para leer:** tu reparto de siete hechizos hasta el nivel 10 (2 al nivel 1, y uno al 3, 5, 7, 9 y 10), probado sin aplicarlo, en `work/claude-pn1-17/NOTAS.md`. Ninguno sale demasiado fuerte. Entre el nivel 2 y el 7, las peleas duran 1–4 s más. La que más lo nota es la Vanguardia, que no tiene la Embestida hasta el 9. Subir del 1 al 10 tarda casi igual: 53–70 min, frente a 51–73 | PN1-17 | Si se aplica tal cual o con la Embestida al nivel 7, y si las partidas guardadas conservan los hechizos que ya tienen. Hoy, al cargar, se borrarían |
| **Ya en el juego, provisional:** pesca al ritmo de los otros oficios (PESCA-RITMO, 3cf142ad). La XP por captura pasa de 10 a 25, y el Pescador sube del 1 al 10 en 83–85 min, frente a 203–206. El leñador tarda 76, el campesino 85 y el minero 89. La forma de pescar no cambia | PESCA-RITMO | La cifra de 25 |
| **Listo para leer:** medición de la Flecha de caza, en `work/claude-flecha-med/NOTAS.md`. En una pelea normal la Puntería no se acaba aunque cueste 8, 10 o 12. Desde el nivel 5, el cazador ya alterna con otros hechizos. En oleadas seguidas sin descanso, con un coste de 8 se vacía a los 17–27 s. Se propone mantener 8 y, si quieres que alterne antes, tocar la recuperación (4,5/s) | FLECHA-MED | Si queda en 8 |
| **Listo para leer:** peleas de la rebanada (PELEAS-01), en `work/claude-peleas-01/NOTAS.md`. Con hechizos, un normal cae en 1–3 s y casi no golpea. Las élites solo tienen el doble de vida y caen en 2–6 s. No hay ningún monstruo que solo aguante golpes sin peligro. En `a1_despertar`, con solo golpes básicos se muere a los 10–15 s; con hechizos, las tres clases ganan en 4–12 s | PELEAS-01 | Si las élites pegan o aguantan más, y si `a1_despertar` enseña el primer hechizo antes de las tijeretas |
| Lámina de los seis VRoid en Electron | CDX-PJ-V2 | Qué falta para aprobarlos |
| Falcopama junto a la actual | FALCOPAMA-CMP | Si la sustituye |

# Probar en el juego

Solo lo que toca la rebanada del 1 al 10. Nada de esto frena el trabajo. Si algo falla, di dónde y qué hacías.

- **Clic en el minimapa (MAPA-RUTA-01)**: haz clic en el minimapa para caminar hasta allí. La línea blanca de la ruta sale solo en el minimapa; en el mundo queda la marca del destino.
- **La Cocuyera**: la cadena entera, de Chelo en la Fonda hasta el frasco del hada. Cuando estén PN1-26b y PN1-26c, también la llave, el guardián de la entrada y la salida.
- **Rendimiento (WIN-01, PERF-01)**: en Windows, con `npm start` y en pantalla completa, por el pueblo y el campo. Anota dónde da tirones y cuánta memoria usa.
- **Hechizos libres (GCD-01)**: un ataque y enseguida una defensa o un movimiento; salen los dos.
- **Barra de hechizos (HUD-ROJO-02/03, CLA-BAR1)**: ya no se pone roja al apuntar lejos.
- **Creador de personaje (CLA-CR1)**: altura y complexión.
- **Regeneración (REGEN-01)**: ya no sale el +1 verde cada segundo.

Las pruebas que no son de la rebanada están en pausa, en el [histórico](historico/ACCIONES_CREADOR_HASTA_2026-12-20.md#i-probar-en-el-juego): Cripta, monturas, ajuar, objetos de nivel 200, la Espeja, canciones de otras regiones y audio de cripta.
