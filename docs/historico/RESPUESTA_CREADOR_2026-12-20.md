# Respuesta del creador del 2026-12-20

Texto íntegro, sin cambios, de la respuesta del creador a las preguntas 1–40 de [ACCIONES_CREADOR_HASTA_2026-12-20](ACCIONES_CREADOR_HASTA_2026-12-20.md). Lo que deciden está resumido en [diseno/00_DECISIONES](../diseno/00_DECISIONES.md#actualización-del-creador-2026-12-20-rumbo-de-la-rebanada-1-10) y repartido en [TAREAS](../TAREAS.md).

---

Claudio, quiero que reorganices el rumbo de FrankmanGames.
He revisado el estado del proyecto y las 40 decisiones pendientes. Estamos avanzando, pero necesitamos concentrar los esfuerzos en una sola meta: una rebanada jugable del nivel 1 al 10, completa, divertida, visualmente agradable y con profundidad.
No quiero que sigamos creando contenido de nivel 200, nuevos sistemas o modelos sin terminar lo que un jugador experimenta durante su primera hora.
1. Historia y propósito — preguntas 1 a 4
1. Elegimos A como dirección narrativa provisional: las seis cuentas del Socio y la búsqueda de alguien perdido. Debe respetar el lore existente del Pulso, las Piedras Pintadas, la Compañía del Atajo y las seis regiones de la historia.
2. Por ahora será un compañero o compañera de travesía vinculado al naufragio. No añadas otro selector al creador de personajes. Primero escribe una propuesta breve de esa persona, su relación con el protagonista y cómo afecta la historia sin quitar libertad a otros jugadores.
3. Sí a introducir la historia desde el nivel 1: escena breve del naufragio, primera pista del Socio y una dirección narrativa comprensible. El panel «Rumbo» debe ser sencillo y reutilizar el seguimiento de objetivos existente. No quiero más elementos redundantes en el HUD.
4. Sí al tutorial opcional, pero con una condición: saltarlo nunca debe impedir conseguir equipo esencial ni bloquear la progresión. Las recompensas fundamentales deben poder obtenerse mediante misiones o recuperarse después. El jugador tiene que aprender a equiparse antes de su primer combate peligroso.
2. Ritmo, hechizos y oficios — preguntas 5 a 11
5. Apruebo probar la distribución de siete hechizos hasta nivel 10, con nuevos desbloqueos en 3, 5, 7, 9 y 10. Primero compara los tres personajes y evita entregar hechizos demasiado poderosos al principio. Conserva los hechizos de partidas existentes.
6 y 7. Mantén el corte de 60 niveles para XP de oficio y el máximo provisional de nivel 20.
8. Sí, acerca el tiempo de progresión del pescador a los demás oficios, pero conserva el ritmo de pesca y su interacción.
9. Pospuesto. No necesitamos nuevos recursos de nivel 3, 7 y 9 para terminar la rebanada.
10. Prioridad alta. Corrige el vacío entre nivel 9 y 10 mediante dos o tres misiones con contexto, personajes, recompensas y consecuencias. No quiero simplemente aumentar la XP de todos los enemigos.
11. Divide los seis duendes en dos grupos de tres, con distancias de agresión razonables. Comprueba que un jugador de nivel 4–6 pueda resolver el encuentro sin morir inevitablemente.
3. Zonas, jefe y combate — preguntas 12 a 17
12. Quiero al Comejenal Mayor como culminación memorable de la rebanada. Objetivo inicial: unos 60–90 segundos de combate bien jugado, dependiendo de la clase y el equipo. No aumentes únicamente la vida para alargarlo; aprovecha sus fases, invocaciones, avisos y mecánicas. Muéstrame las mediciones antes de activarlo en el juego normal.
13. Aleja al lobo alfa del camino principal. Los caminos entre misiones deben ser seguros para el nivel previsto, con peligros opcionales claramente señalizados.
14. Conserva la greca de zigzag de la Cocuyera. Para el audio, utiliza primero los ambientes que ya tenemos; si no encajan, prepara una muestra original de 30 segundos para escuchar.
15. Mantén provisionalmente Monte de Pedasol, Sabana de los Gallotes y El Comejenal.
16. Mantén a Luz Vergara en el muelle por ahora.
17. No añadas muros a Estero helado ni Flecha de brea; que mantengan sus zonas de daño y control.
4. Modelos y dirección artística — preguntas 18 a 20
18. Los seis personajes VRoid quedan como base actual de prueba, NO como aprobación visual definitiva.
Quiero revisar hombre y mujer de cada clase dentro de Electron, con ropa básica, colores personalizados, cuatro caras, cuatro peinados, ojos, cejas, contextura, movimiento y equipamiento.
La identidad de clase debe reconocerse incluso sin arma equipada. Los colores de piel, pelo, ojos y prendas son completamente configurables por el jugador. No deben quedar colores obligatorios en los materiales.
No vuelvas a generar seis personajes nuevos sin demostrar primero una mejora visual clara.
19. Falcopama queda como candidata. No la apruebes automáticamente: quiero comparar su aspecto real dentro del juego antes de sustituirla.
20. Mi casa queda fuera de la rebanada. Conserva todo lo realizado, pero no dediques más trabajo a esa zona de momento.
5. Arquitectura y sistemas secundarios — preguntas 21 a 33
21. Aplaza ARQ-07 a ARQ-14 hasta cerrar la rebanada, salvo que un problema técnico concreto esté bloqueando el trabajo.
22 y 23. No descargues bases adicionales ni instales UniRig, SkinTokens o Hunyuan3D ahora. Ya tenemos seis personajes VRoid; concentremos el esfuerzo en su integración y pulido.
24. PAL-ATLAS puede realizarse después de disponer de una medición de rendimiento verificable, conservando colores y personalización.
25. El modelo 3D aprobado será la referencia para rehacer los retratos, pero todavía no apruebo todos los modelos.
26. Para la rebanada, mide peleas contra enemigos normales, élites y jefes. No quiero enemigos comunes que mueran sin poder hacer nada, ni enemigos básicos convertidos en esponjas de vida.
27. Git pull y recompilación automática solamente para máquinas de desarrollo, no como sistema definitivo de actualización pública.
28 a 30. Congelamos cambios de nivel 200, Vida de equipo y Reforja.
31. Mantén los límites actuales de altura para no romper el equipamiento.
32. Clima avanzado después de la rebanada.
33. Archiva el arte anterior descartado sin eliminar originales ni procedencia. No dediques tiempo a revisarlo salvo que sea relevante para los modelos utilizados del nivel 1 al 10.
6. Fallos nuevos que sí debemos corregir — preguntas 34 a 40
34. Sí. Añade una indicación muy clara para equipar el arma y la ropa recibidas. Debe desaparecer cuando el jugador lo haga.
35. Sí. Cuando una misión principal exija nivel 5 u 8, debe seguir apareciendo en el diario con su requisito y orientar hacia secundarias apropiadas. Nunca debe parecer que la historia se terminó.
36. Mantén a Aurelio en la Fonda y corrige los diálogos y marcadores para que coincidan.
37. Prioridad alta. Eliminar la posibilidad de obtener decenas de miles de XP por derrotar monstruos muy superiores al jugador. Diseña dos o tres alternativas de límite utilizando la XP real del jugador y del enemigo, compara sus resultados y conserva incentivos razonables para desafíos difíciles. No quiero que alguien salte varios niveles mediante un solo combate.
38. No apruebo subir todavía Flecha de caza de 8 a 14. Eso reduce demasiado la duración de Puntería en una clase que depende de atacar a distancia. Mide rotaciones reales, recuperación, ataques básicos y experiencia entre niveles 1–10 antes de proponer un coste nuevo.
39. Sí a un guardián original para la Cueva de los Cocuyos, de aproximadamente nivel 7, con ataque de área avisado y una mecánica distintiva. Preséntame primero sus cifras y comportamiento. No quiero un sato gigante con más vida y nada nuevo que aprender.
40. Sí a consumir la llave al entrar correctamente, pero la primera entrada debe tener una forma garantizada de conseguirla mediante misión. Para las repeticiones, mide el 20 % propuesto y añade protección contra una racha excesiva sin obtener llave. No quiero obligar a matar decenas de enemigos por mala suerte.
7. Nuevo orden de trabajo
A partir de ahora quiero esta prioridad:
P0 — Experiencia inicial. Historia y propósito claros, tutorial opcional sin bloqueos, aviso de equipamiento, transición entre misiones y corrección de la XP exagerada.
P1 — Rebanada jugable. Completar Iguanera → lancha → Pedasol → Sabanas → Comejenal Mayor. Añadir las misiones de nivel 8–10 y comprobar que todas tengan un propósito narrativo y recompensas útiles.
P2 — Calidad visual y jugabilidad. Validación de los seis personajes VRoid, modelos de monstruos utilizados, animaciones, caminos, colisiones, sonidos, diálogos y controles.
P3 — Balance y pruebas. Las tres clases desde nivel 1 sin trucos, sin equipo de desarrollo y sin teletransportes; medir XP, muertes, duración de combate, uso de hechizos y posibles bloqueos.
Todo lo ajeno a esta experiencia se mantiene documentado, pero deja de competir por prioridad.
8. Regla para aceptar trabajos
No consideres completada una función solo porque compila o pasa pruebas unitarias.
Quiero evidencia en Electron cuando se trate de una interacción visual o jugable.
Al cerrar cada bloque, informa:

* Qué cambió realmente.
* Qué experimenta ahora el jugador.
* Qué pruebas pasaron.
* Qué se observó en Electron.
* Qué falta y qué necesita mi aprobación.

No dupliques tareas ya asignadas a Junie o Codex ni modifiques archivos compartidos sin coordinación.
Y no modifiques sistemas grandes por aprovechar tiempo de inferencia disponible.
La meta no son más commits: es que una persona nueva juegue del nivel 1 al 10, entienda el mundo, disfrute del combate, recuerde a sus personajes y tenga ganas de continuar.
Organiza las tareas existentes alrededor de este objetivo, reutilizando cuanto ya está hecho y sin comenzar otra expansión de contenido.
Quiero que me devuelvas un tablero reducido de prioridades reales y el siguiente trabajo ejecutable, no otras 40 preguntas nuevas.
