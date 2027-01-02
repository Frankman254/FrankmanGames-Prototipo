# 08 · Ajustes de recurso, enfriamientos y pociones (BAL-RECURSO)

Detalle de cada ajuste hecho el 2026-12-09 en BAL-RECURSO, con la cifra de antes, la de después y su justificación. La tarea y su evidencia están en [TAREAS](../TAREAS.md) y en `work/claude-balance/`.

**Estado de las cifras:**
- **Enfriamientos de hechizos:** cifras finales, aprobadas por el creador el 2026-12-09: «estan bien los enfriamientos dejalos como cifras finales».
- **Pociones sin enfriamiento:** orden del creador del 2026-12-09.
- **Lo demás** (recurso, tónico, botín, comercios y partidas de prueba): sigue siendo `PROPUESTA`.

## 0. Regla vigente del recurso (RECURSO-FIJO-01, 2027-01-01, `PROPUESTA`)

Sustituye a las cifras de recurso y de coste de las secciones 2 y 3, que quedan como historia.

- **Las tres clases iguales:** 300 de máximo y 20 por segundo. Al nivel 100, 50 más de máximo y 3 más por segundo (`resourceMilestones` en `data/rpg/progression.json`). Nada más sube con el nivel.
- **Coste fijo:** de 20 a 140 según la potencia, siempre múltiplo de 5 e igual a cualquier nivel y rango.
- **Para comparar:** 1 punto = 50 de recurso. Un turno son unos 15 s, lo que tarda la barra en llenarse sin equipo.

| Equipo | Máximo por nivel |
|---|---|
| Sin conjunto | 300; 350 desde el 100 |
| 3 piezas | De 300 a 400 |
| 4 piezas | De 350 a 450 |
| 5 piezas | De 350 a 500 |
| 8 piezas | 400 del 12 al 32; 450 del 52 al 92; 500 del 100 al 112; 600 del 132 al 200 |

- **Lo que se sale:** cuatro piezas de Espíritu regeneran de 10 a 18 puntos por turno con una barra de 8 a 10. Mezcladas con otros conjuntos llegan a 650 de máximo y 19 puntos por turno. Espera al creador.
- **Hechizos en turnos:** 3 puntos tres veces por turno son 150 de recurso cada 5 s; 4 puntos dos veces, 200 cada 7,5 s; 7 puntos cada cuatro turnos, 350 cada 60 s. Hoy el más caro cuesta 140 (menos de 3 puntos): no hay ninguno de los que se cargan.
- Informe completo: `work/claude-lote29/qa/recurso_por_tramos.html`.

## 1. Por qué se tocó

El creador, el 2026-12-09, dijo de la regeneración de recurso: «la regeneracion de recurso esta muy baja a niveles bajos inclusive a niveles altos por lo que lanzar una rafaga de hechizos me deja sin recurso y no puedo pegar, debe estar equilibrado».

Subir el recurso hizo fallar el duelo espejo de HZ-04c (la Vanguardia a nivel 200 debe tardar más de 10 s en matarse a sí misma). El creador no quiso bajar ese umbral y respondió: «son 2 cosas a nivelar, la cantidad de recurso (ya sea mana, punteria o vigor) y el tiempo de enfriamiento de los hechizos ya que algunos muy potentes deben tardar mas es poder lanzarse».

## 2. Recurso por clase (`data/rpg/classes.json`, PROPUESTA)

| Clase | Recurso | Máximo antes → después | Regeneración/s antes → después |
|---|---|---|---|
| Vanguardia de Brasa | Vigor | 60 → 100 | 1,5 → 5 |
| Tejedora de Tormenta | Maná | 140 → 160 | 3 → 6 |
| Cazador del Manglar | Puntería | 100 → 120 | 2,5 → 4,5 |

Además, cada nivel suma 0,4 de máximo (`statsPerLevel`); antes no sumaba nada.

**Justificación.** Antes, el máximo no llegaba para una ráfaga de cinco hechizos: al nivel 1 la Vanguardia tenía 68 y una ráfaga costaba 72. La regeneración del Vigor (1,5/s) tardaba unos 10 s en pagar un solo hechizo.

**Criterio, comprobado en `tests/rpg/resourceBalance.test.ts` a los niveles 1, 10, 50, 100 y 200 y sin el Espíritu ni el equipo:**
- el máximo es al menos 5 veces el coste medio más 10;
- el máximo cubre los cinco hechizos más caros;
- la regeneración paga el coste medio en 3,5 s como mucho.

**Resultado, como máximo y regeneración por segundo:**

| Clase | Nivel 1, antes | Nivel 1, ahora | Nivel 200, antes | Nivel 200, ahora |
|---|---|---|---|---|
| Vanguardia | 68 y 1,5 | 108 y 5,1 | 922 y 3,1 | 1.042 y 10,4 |
| Tejedora | 146 y 3,0 | 166 y 6,0 | 988 y 6,2 | 1.088 y 12,4 |
| Cazador | 104 y 2,5 | 124 y 4,5 | 986 y 5,3 | 1.086 y 9,5 |

## 3. Enfriamientos de hechizos (`data/rpg/spells.json`, cifras finales)

**Qué se midió.** Se midió a nivel 200, contra el grupo de HZ-04c, con 12 semillas, con y sin reacciones:
- El daño de cada golpe lo pone sobre todo la característica: la escala por estadística pesa mucho más que la base del hechizo. Por eso, la potencia de un hechizo es, en la práctica, cuántos enemigos alcanza.
- El golpe básico pone el 24–30 % del daño.
- Las peleas duran 11–20 s y en ese tiempo se lanza la barra entera (unos 25 hechizos) una vez. Ni el recurso ni el enfriamiento propio de cada hechizo cambiaban el resultado, porque ninguno volvía a estar listo dentro de la pelea.

**Reglas:**
1. **Enfriamiento proporcional a la potencia.** El enfriamiento es al menos el daño medio por lanzamiento a nivel 200 dividido entre 60, redondeado hacia arriba al medio segundo. Solo sube cifras; nunca baja ninguna. Es la idea del creador: los golpes más potentes tardan más en volver.
2. **Enfriamiento global de al menos 1 s** en todo hechizo con enfriamiento propio (antes, de 0,5 a 0,8 s). Es lo que de verdad limita la apertura que lanza toda la barra, porque marca el ritmo: un hechizo por segundo.
3. **Los hechizos de relleno sin enfriamiento propio** (Chispa y Flecha del cazador) conservan 0,8 s. Su límite es el recurso: el coste dividido entre el enfriamiento global debe superar la regeneración.
   - **Cambio del creador (2026-12-24):** Flecha de caza (`hunter_arrow`) deja de ser relleno. Con las reglas 1 y 2 le tocan 6 s de enfriamiento (345 de daño por lanzamiento) y 1 s de global. Su Carga pasa de 6 a 10 s para que se siga acumulando. Solo Chispa queda sin enfriamiento.
   - **Cambio del creador (2026-12-27):** ningún efecto debe acabarse antes de poder aprovecharlo (HZ-EFECTOS-01, cifras `PROPUESTA`):
     - La Carga de Flecha de caza y de Tajo sísmico dura 30 s.
     - La carga estática de Mazo de trueno, Tejido de trueno y Flecha de relámpago pasa de 3–4 s a 14 s, para que se junte con sus 10–11 s de enfriamiento.
     - Cinco potenciadores que estaban activos solo del 20 al 27 % del tiempo suben a un tercio: `steady_aim`, `anvil_rhythm`, `charged_loom`, `gale_tempo` y `hunt_drum`, a 10 s. `macabre_shot` se queda en 8 s: es un estallido de crítico y con 12 s el duelo entre dos Cazadores de nivel 200 bajaba de 10 s.
     - Flecha de relámpago (`lightning_arrow`) sube de 10 a 11 s de enfriamiento: al acumular carga pega más, y así cumple la regla 1.

   - **Cambio del creador (2026-12-29)** (PULIDO-0129; coste y bloqueo, `PROPUESTA`):
     - El bloqueo común (regla 2) baja de 1 s a 0,5 s. Chispa conserva 0,8 s.
     - La espera de cada hechizo baja un 4 % por rango (`cooldownPercent`). Flecha de caza va de 4 s en el rango 1 a 1 s en el rango 6.
     - El coste sube por rango (`costPercent`): 16 % los de daño más alto, 11 % los fuertes, 6 % el resto de daño y 3 % los que no hacen daño.
     - Los que daban mucho daño por poco recurso suben más: Salto de garza 30 %, Lluvia de flechas y Flecha de caza 28 %, Estero helado, Disparo perforante y Vendaval de plomo 22 %. Sin esto, con el bloqueo de 0,5 s el duelo espejo del Cazador caía de 10,2 a 7 s; ahora la media es de 12,9 s y el mínimo, 10,4 s (12 peleas).
     - Lluvia de flechas pasa de 16 a 17,5 s de espera por la regla 1.
     - EQ-PUNTOS-01, paso 1: Estero helado pasa de 13,5 a 15,5 s y Flecha de niebla de 6,5 a 7 s, por la misma regla. Detalle en [07_EQUIPO_Y_CONJUNTOS](07_EQUIPO_Y_CONJUNTOS.md).
     - Con equipo a nivel 200, un hechizo medio gasta el 14–16 % del recurso (antes, el 8,5–9,6 %) y los más fuertes, hasta el 44 %. Lo vigila `tests/rpg/resourceBalance.test.ts`.

   - **Cambio del creador (2026-12-31)** (HZ-RITMO-01; cifras `PROPUESTA` salvo los 0,1 s):
     - El bloqueo común pasa a 0,1 s en todos. Chispa pasa sus 0,8 s a enfriamiento propio.
     - Se guardan hasta tres hechizos en cola.
     - Suben de coste 19 hechizos de la Tejedora. Lanzando todo sin parar, el maná se agota a los 4–6 s; antes, a los 15–20 s. **Corregido el mismo día** (EQ-FULL-01): ese ritmo no es humano y los costes bajaron a un cuarto de la subida. A un hechizo cada 0,9 s dura 11–20 s sin conjunto y 43–46 s con uno completo.
     - Ningún otro enfriamiento cambia. Seis se quedan cortos según la regla 1; están en `ACCIONES_CREADOR.md`.

**Hechizos que suben** (potencia = daño medio por lanzamiento a nivel 200):

| Clase | Hechizo | Potencia | Enfriamiento antes → después |
|---|---|---|---|
| Vanguardia | Pisotón entumecedor (`numbing_stomp`) | 1.234 | 16 → 21 s |
| Vanguardia | Embestida (`charge`) | 557 | 6 → 9,5 s |
| Vanguardia | Fuelle (`bellows`) | 374 | 6 → 6,5 s |
| Vanguardia | Tajo sísmico (`fiery_slash`) | 353 | 2,5 → 6 s |
| Tejedora | Vendaval de plomo (`leaden_gale`) | 826 | 7 → 14 s |
| Tejedora | Lanza glacial (`glacial_lance`) | 812 | 5 → 14 s |
| Tejedora | Nova de escarcha (`frost_nova`) | 754 | 12 → 13 s |
| Tejedora | Arco voltaico (`voltaic_arc`) | 453 | 6 → 8 s |
| Cazador | Estrella de vendaval (`gale_star`) | 1.364 | 7 → 23 s |
| Cazador | Salto de garza (`heron_leap`) | 686 | 10 → 11,5 s |

La tabla completa por clase, con todos los hechizos, está en `work/claude-balance/enfriamientos-antes-despues.md`.

**Cambio del creador (2026-12-24, HZ-POTENCIA).** El coste sube un 2 % por nivel (`spellCostPerLevel`, `PROPUESTA`), porque a nivel 200 el recurso ya no se gastaba. Al sumar la Potencia como puntos, la regla 1 sube cinco enfriamientos del Cazador: Estuario helado 13,5 s, Flecha de pólvora 7, Flecha de bruma 6,5, Disparo perforante 6,5 y Salto de garza 12.

**Costes sin cambios.** Se probó a escalar el coste con la potencia. A nivel bajo daba cifras imposibles: Estrella de vendaval costaría 228. Se descartó (`work/claude-balance/potencia-K6-B60.txt`).

**Resultado en HZ-04c**, sin tocar la prueba. Duelo espejo a nivel 200 con la semilla 1:

| Clase | Antes | Ahora |
|---|---|---|
| Vanguardia | 11,4 s | 13,9 s |
| Tejedora | 14,6 s | 16,8 s |
| Cazador | 12,4 s | 12,4 s |

De 36 combinaciones (6 semillas y 3 clases, con y sin reacciones), 35 quedan por encima de 10 s; antes eran 30. La única por debajo es la del Cazador con la semilla 5, con 9,5 s, que antes daba 8,05 s.

### Daño base, dos elementos y robo de vida (HZ-BASE-01, 2026-12-30, `PROPUESTA`)

Daño base a nivel 200 y rango 6, sin equipo:

| Grupo | Tope |
|---|---|
| Rápidos (enfriamiento de 4 s o menos) | 90 |
| Normales | 120 |
| Caros, lentos o de nivel 135 en adelante, y Chispa | 150 |
| Los de nivel 200 | 200 |

El redondeo puede pasar el tope hasta un 5 %. Las zonas que siguen pegando suman aparte, como en Estero helado. Los enfriamientos no bajan aunque baje el daño.

- **Dos elementos:** el primero se queda el 60 % y el segundo el 40 %.
- **Robo de vida (la mitad de lo que pega):** Vanguardia: Marca abrasadora (fuego), Tajo sísmico (tierra), Molinete (aire), Baldazo de guarapo (agua), Golpe aturdidor (rayo) y Sereno (hielo). Tejedora: Brasa del mediodía (fuego), Aguja de arcilla (tierra), Silbido de vértigo (aire), Remolino de agua (agua y hielo), Arco voltaico (rayo) y Lanza glacial (hielo). Cazador: Carga de pólvora (fuego), Flecha de enredadera (tierra), Estrella de vendaval (aire), Disparo perforante (agua), Flecha de relámpago (rayo) y Flecha de rocío (hielo).
- **Vendaje de luz:** 20 s y 2 acumulaciones. A nivel 200 y rango 6, con 500 de Inteligencia, unos 65 de vida por segundo cada una: unos 1.300 por lanzamiento. Antes duraba 6 s y daba 2 o 3 por segundo.

### Coste a la mitad y preparación (HZ-COSTE-01, 2026-12-30, `PROPUESTA`)

Medido con el bot lanzando sin parar 40 s y el equipo que más pega, a nivel 200. «Seco» es tener menos del 12 % del recurso.

| Clase | Hechizos por segundo, antes → ahora | Primera vez seco, antes → ahora | Tiempo seco, antes → ahora |
|---|---|---|---|
| Vanguardia | 0,72 → 1,24 | 1,6 → 5,1 s | 93 → 74 % |
| Tejedora | 0,82 → 1,12 | 2,0 → 19,5 s | 81 → 38 % |
| Cazador | 0,61 → 0,96 | 1,5 → 10,8 s | 90 → 57 % |

- Con la bolsa llena salen unos 10 hechizos medios a nivel 200; antes, unos 5.
- **Preparación:** 1,2 s Furia volcánica, Corona de tempestad y Carcaj final; de 0,4 a 1,1 s los otros 27. Nova de escarcha sigue instantánea porque es para escapar.
- **Helada del surco:** de 9 a 9,5 s de enfriamiento.

## 4. Pociones y tónico (`data/rpg/items.json`)

| Objeto | Antes | Después | Justificación |
|---|---|---|---|
| Tónico de recurso: efecto (PROPUESTA) | +25 | +20 y 25 % del máximo | Una cifra fija no sirve a nivel 200, donde el máximo pasa de 1.000; el porcentaje escala con el nivel |
| Tónico de recurso: enfriamiento | 20 s (12 s en la primera entrega de BAL-RECURSO) | 0 s | Orden del creador (2026-12-09): «no deberia tener enfriamiento tomarse una posima para curarse ni para recuperar recurso» |
| Pociones de vida (menor, media, mayor y suprema): enfriamiento | 4 s | 0 s | La misma orden |
| Color del tónico | Rojo, igual que las de vida | Ámbar dorado (242, 182, 50) | Orden del creador: «los colores de las posimas de vida y de recurso no pueden ser iguales, por lo general las de vida son rojas». El ámbar se distingue del rojo y no coincide con el color de ningún recurso: Vigor naranja, Maná azul, Puntería verde |
| Color de las pociones de vida | Rojo | Rojo | Sin cambio |

El límite de las pociones pasa a ser lo que se lleva en la mochila y su precio. Los demás consumibles que recuperan vida o recurso, como el pescado, la raspadura y el café, conservan su enfriamiento, porque no son pociones.

**Dónde está el color:**
- El icono del tónico: `assets/icons/items/resource_tonic.png`, regenerado desde `scripts/art/icon_primitives.py` con `liquid_for`.
- El icono vectorial de respaldo: `liquidOf` en `src/ui/menus/itemIcons.ts`.
- El botín en el suelo usa el color de la rareza, no el de la poción, así que en el mundo no cambia nada.

## 5. Botín, comercios y partidas de prueba (PROPUESTA)

| Ajuste | Antes | Después | Justificación |
|---|---|---|---|
| Tónico en el botín de monstruos | Solo lo soltaban los lanzadores (30–48 %) | Todos: ≈12 % por muerte bajo el nivel 25 y ≈15 % desde el 25 | El creador: «los mounstruos no sueltan posimas de recurso» |
| Llave de la cripta | No se vendía; valía 5 | La vende la botica; vale 30 | El creador: «hay npcs que no venden recursos y objetos como llaves». Chalo no la vende, porque está dentro de la cripta (CLA-CRIPTA2) |
| Comercios | Surtido corto | La botica vende curas, café, seco y materiales; la herrería, mineral y madera; Chalo, curas mayores, supremas, café y seco; el Buhonero de pruebas, todos los consumibles y materiales básicos | La misma petición |
| Partidas de prueba | ~348 | 33, cada una con oro y consumibles de su nivel | El creador: «hay demasiadas y estan mal calibradas» |
