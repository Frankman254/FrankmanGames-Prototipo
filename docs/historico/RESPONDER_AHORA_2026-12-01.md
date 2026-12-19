# Lo que necesito que respondas ahora

Fecha: 2026-12-01. Lo pidió el creador para retomar el control: [ACCIONES_CREADOR](ACCIONES_CREADOR_HASTA_2026-12-18.md) es demasiado largo.

**Respondidas todas el 2026-12-04** en el chat; las palabras del creador están en [ACCIONES_CREADOR](ACCIONES_CREADOR_HASTA_2026-12-18.md#respuestas-del-2026-12-04). Aquí solo había **7 preguntas**. Son las que deciden hacia dónde va el juego y las que frenan la rebanada 1–10. Todo lo demás de ACCIONES_CREADOR puede esperar (lista al final).

**Cómo responder.** Escribe debajo de cada pregunta, en «Tu respuesta». Vale una letra («A»), una frase o «lo que recomiendas». Si una pregunta no la entiendes, ponlo y te la explico con un dibujo.

---

## Contexto en 30 segundos

El 13 de noviembre fijaste el orden de trabajo:
1. arreglar el rango de los hechizos;
2. hacer una **rebanada jugable del nivel 1 al 10, completa y divertida** (Iguanera → Pedasol → Sabanas);
3. luego, «Los Santicos de principio a fin» (1–40).

Lo que pasó desde entonces:
- **Paso 1: hecho.** Los hechizos suben de rango solos al subir de nivel; los pergaminos y el aviso funcionan.
- **Paso 2: a cero.** La autorizaste el 18 de noviembre, pero nadie la puso en la cola. Hoy:
  - el juego tiene las mismas 10 misiones sueltas de antes, sin hilo;
  - no existen los Duendes, los Comejenes ni los Gallotes;
  - no hay despertar por clase.
- **En cambio entraron unos 1000 commits de otras cosas:** 1100 objetos, 96 hechizos nuevos, el mapa de Navidad, urbanismo, héroes nuevos, música, iconos y 40 tareas de verificación «para que la cola no se quede vacía». Casi todo tenía una frase tuya detrás, pero chocaba con tu propia orden del día 13, y nadie te avisó del choque.

Ya empecé a corregirlo. La rebanada está autorizada desde el 18, así que la puse en marcha mientras lees: Junie, las dos sesiones de Claude y Codex trabajan ahora en ella. Lo que respondas aquí ajusta el rumbo.

---

## 1. ¿Congelamos todo lo que no sea la rebanada 1–10?

**Qué pasa.** Mientras haya colas de cosas sueltas, los agentes las hacen y la rebanada no avanza.

**Qué se pararía hasta que juegues la rebanada:**
- las 40 tareas de verificación de reserva de Junie;
- Navidad, urbanismo de Villa Raspadura, la fábrica de assets y la música de zonas fuera de la rebanada;
- los retratos y las ilustraciones de Codex que no sean de Iguanera, Pedasol o Sabanas.

No se borra nada: se queda en el tablero, en pausa.

- **A (recomendada).** Congelar todo eso. Solo se trabaja en la rebanada y en arreglar fallos que veas al jugar.
- **B.** Congelar todo salvo lo que me digas (por ejemplo: «sigue la música»).
- **C.** Seguir como antes.

**Tu respuesta:** A — congelar todo (2026-12-04). Excepción: el pulido de audio AUD-PUL-01 sigue.

---

## 2. Una tabla copiada de DOFUS en el código

**Qué pasa.** Cuando peleas contra varios monstruos a la vez, la experiencia se multiplica. Un agente copió esos multiplicadores de DOFUS y lo dejó escrito en el comentario: «estilo Dofus: 1=1×, 2=1.5×, 3=2.2×…» (`src/rpg/progression.ts`, commit del 11 de noviembre, sin tarea ni permiso). Eso rompe tu regla número 1: nada de tablas de DOFUS. Además, la tabla está metida en el código y no en `data/`, donde van las cifras.

**Opciones** (en todas, la tabla pasa a `data/` y se marca `PROPUESTA`):

| Monstruos en el combate | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 o más |
|---|---|---|---|---|---|---|---|---|
| Hoy (la de DOFUS) | ×1 | ×1,5 | ×2,2 | ×3 | ×3,6 | ×4,2 | ×4,7 | ×5,2 |
| **A (recomendada): curva propia** | ×1 | ×1,45 | ×1,78 | ×2,08 | ×2,36 | ×2,63 | ×2,89 | ×3,13 |
| B: sin multiplicador | ×1 | ×1 | ×1 | ×1 | ×1 | ×1 | ×1 | ×1 |

- La A sale de una fórmula nuestra: 1 + 0,45 × (monstruos − 1)^0,8. Sigue premiando pelear contra grupos, pero menos, para que nadie suba de nivel abusando de grupos grandes.
- **C.** Otra curva que me digas.

**Tu respuesta:** A — curva propia (2026-12-04).

---

## 3. Cifras de equipo y hechizos que cambiaron sin tu visto bueno

**Qué pasa.** Entre el 15 y el 20 de noviembre se integraron en el juego cifras que tú solo habías autorizado a *diseñar y medir*:
- se recalcularon las 160 piezas de equipo y nació la estadística «Ganancia de experiencia»;
- entraron 96 hechizos de la propuesta HZ-04 antes de que la revisaras «con lupa»;
- 57 hechizos recibieron un +6 % de área por rango.

El 24 de noviembre dijiste que el equipo «ni está calibrado» y que se revisa antes del lanzamiento (Q28b).

- **A (recomendada).** Dejarlo como está, marcado `PROPUESTA`, y revisarlo todo junto en el balance de lanzamiento. Para la rebanada solo importa del nivel 1 al 10, y eso lo juzgas jugando.
- **B.** Volver a las cifras de antes del 15 de noviembre. Ojo: se perderían los hechizos nuevos y los conjuntos.
- **C.** Revisar solo el nivel 1–10 ahora y lo demás al lanzar.

**Tu respuesta:** A — se queda como `PROPUESTA` y se revisa en el balance de lanzamiento (2026-12-04).

---

## 4. ¿Con qué hechizos se juega la rebanada?

**Qué pasa.** Cada clase tiene hoy sus hechizos del nivel 1 al 10, salidos de la propuesta HZ-04 que dejaste como «base provisional».

- **A (recomendada).** La rebanada usa los que hay, sin tocarlos. Al jugarla me dices cuáles sobran, cuáles faltan o cuáles aburren.
- **B.** Antes de construir, quieres ver la lista de hechizos 1–10 de cada clase (te la preparo en una tabla corta).

**Tu respuesta:** A — los que hay (2026-12-04).

---

## 5. ¿Quién escribe la historia de la rebanada?

**Qué pasa.** La rebanada lleva 5 misiones principales: Eligio te saca del agua; la Piedra Pintada; el pasaje de Nena; los duendes que roban; los topógrafos de la Compañía. A eso se suman secundarias (un secreto, una de humor, una de pesca y un misterio) y un despertar distinto por clase. El esquema ya está en [05_VERSION_ESTABLE](diseno/05_VERSION_ESTABLE.md#misiones-principales-del-acto-i) y lo aceptaste como dirección. Faltan los diálogos.

- **A (recomendada).** Una sesión de Claude escribe los diálogos como borrador, con humor panameño, y tú los corriges al jugar. Nada queda fijo sin tu visto.
- **B.** Me dictas tú la idea de cada misión (una o dos frases cada una) y la escribimos a partir de eso.
- **C.** Los escribes tú completos.

**Tu respuesta:** A — borradores de Claude, el creador corrige al jugar (2026-12-04).

---

## 6. Cuatro preguntas rápidas de reglas (afectan al combate de la rebanada)

Marca la letra. Mi recomendación va primero.

| Tema | Qué pasa | Opciones |
|---|---|---|
| **Áreas y paredes** (JL-256) | Un hechizo de área (cono, línea, cruz) pega a los enemigos aunque haya una pared en medio. Los de un solo blanco ya respetan las paredes | **A: que las áreas respeten las paredes** · B: que sigan igual |
| **XP en grupo** (JL-390) | Con 5 jugadores, el mínimo de XP por cabeza reparte 125 de XP cuando el monstruo solo daba 100 | **A: el total nunca supera lo que da el monstruo** · B: dejarlo así |
| **Armadura de zona** (JL-389) | `data/zones.json` tiene una clave de armadura por nivel que el juego ignora | **A: quitar la clave** · B: que funcione (te propongo cifras) |
| **Nubes vacías** (JL-18) | «Velo de niebla» y «Nube de carbón» dejan una zona que no hace nada | **A: que la zona pegue con su elemento** · B: quitar la zona |

**Tus respuestas** (2026-12-04): áreas y paredes **B** (las áreas siguen atravesando paredes); XP en grupo **A**; armadura de zona **A**; nubes: que oculten de verdad (ver ACCIONES_CREADOR, 2026-12-04).

---

## 7. Cómo quieres llevar el control desde ahora

**Propuesta:**
- Yo coordino y reparto. Ningún agente trabaja en algo que no salga del tablero.
- Cuando necesite que decidas algo, lo pongo en **este documento**, en corto, con mi recomendación. ACCIONES_CREADOR queda como archivo histórico de tus respuestas.
- Las colas ya no se rellenan con tareas «para que no se queden vacías». Si no hay nada útil, el agente para.
- Cuando la rebanada esté jugable, te aviso con un solo recorrido para probar (P2.7): lo juegas con una clase y me dices si es divertida y qué cambiar. Esa es la prueba que importa.

- **A (recomendada).** Así.
- **B.** Así, con cambios (dime cuáles).

**Tu respuesta:** A — así (2026-12-04).

---

## 8. El nivel de los monstruos va al revés que la historia (nueva, 2026-12-01)

Hoy el nivel de los monstruos de las Sabanas lo decide **la distancia a Villa Raspadura**: cuanto más lejos, más nivel. La historia va Iguanera → Pedasol → Sabanas. Pero Pedasol, que está lejos de Raspadura, sale a **nivel 7–9**. El comejenal, donde acaba la rebanada, sale a **6**, y la sabana de los gallotes a **3–4**. Quien juegue la rebanada en orden se encuentra lo difícil al principio y lo fácil al final.

Es una cifra de progresión, así que no la toca nadie sin ti.

- **A (recomendada).** Darle a cada lugar de la rebanada su franja propia: Pedasol y su loma **3–6**, sabana de los gallotes **5–7**, comejenal y su jefe **7–10**. El resto de las Sabanas sigue con el sistema de distancia.
- **B.** Mover el centro del sistema de distancia para que el orden salga solo. Afecta a toda la región, no solo a la rebanada.
- **C.** Dejarlo así y cambiar el orden de la historia.

Con A, Claude ya tiene las franjas preparadas y apagadas. Se encienden en cuanto digas que sí.

**Tu respuesta:** A — franjas propias (2026-12-04).

---

## Lo que puede esperar

No hace falta que lo mires ahora. Lo retomo cuando la rebanada esté jugable, o antes si una tarea lo necesita.

- **REB-02e (medición, sin cambios de cifras):** ¿Es esperable que el grupo con Nido dé 0/10 victorias y 10/10 muertes a todas las clases sin puntos en niveles 3, 6 y 10, y que también cause 10/10 muertes a la Vanguardia y Tejedora `preparadas` en nivel 6 y a la Tejedora `preparada` en nivel 10? Informe: `work/junie-reb02e/INFORME.md` (1080 combates; 10 semillas).
- **Lista de «Probar en el juego»** de ACCIONES_CREADOR (cripta, canciones de pueblo, ajuar de la Diablica, jinetes, casa…): espera. Lo único que necesito que pruebes es la rebanada.
- **Fábrica de assets:**
  - descargas CC0;
  - UniRig;
  - PAL-ATLAS;
  - retrato de referencia de los héroes.
- **Balance de lanzamiento:**
  - tiempo objetivo por franja (JL-417);
  - primaria a nivel 200 (Q21);
  - Vida o Vitalidad (Q22);
  - reforja (Q23);
  - pergaminos (D-01c).
- **Nivel 400:** confirmado. Se cambia en los datos cuando revises el estudio D-50, que no afecta a la rebanada.
- **Detalles sueltos:**
  - casa del creador (JL-174);
  - vuelo en la barriada (JL-261);
  - arte de OMP sin revisar (Q16);
  - lanzador (Q20);
  - altura del personaje (Q24);
  - tormentas (JL-375);
  - nombres y nieve de Navidad.

## Lo que ya estoy arreglando sin preguntarte

Son incumplimientos de reglas que tú ya fijaste, así que no necesitan decisión:
- **Archivos de trabajo en Git.** Hay 93 archivos de `work/` y los planes de Junie (`.junie/`) dentro de Git. Se sacan, aunque se quedan en el disco. La causa era una instrucción de la cola de Junie que mandaba usar `git add -f`; ya está corregida.
- **Archivos gigantes.** `src/main.ts` y `src/sim/world.ts` se triplicaron. No se tocan por ahora, porque refactorizarlos es D-43 y no está autorizado. Lo anoto para después de la rebanada.
- **Una letra rusa en un id.** Falsa alarma: ya estaba corregido desde DATA-01, con alias para las partidas guardadas.
- **Una canción para la Fonda del camino.** La rebanada añade un pueblo nuevo en las Sabanas, y tú pediste el 2026-11-23 una canción distinta por pueblo. Claude la compone desde cero con el mismo método que las otras cinco y queda como `PROPUESTA` hasta que la escuches.
