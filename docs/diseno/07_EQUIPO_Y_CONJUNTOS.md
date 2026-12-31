# 07 · Equipo y conjuntos

Dirección del creador (2026-11-15): el equipo debe ofrecer elecciones completas por franja, elemento y región; las armas no pueden comprar todo su poder con daño base mientras casi no aportan características. Los conjuntos parten del mundo propio de Panamá del juego. Todas las cifras de este documento son `PROPUESTA` hasta medirlas con T01.

Las capturas de otro juego aportadas por el creador se usaron únicamente para abstraer una idea general: **al subir de nivel aumenta la variedad de líneas útiles, no solo una cifra grande**. No se copian objetos, nombres, iconos, siluetas, combinaciones exactas ni valores.

## Propuesta 2026-12-29: el equivalente a PA y PM (EQ-PUNTOS-01, paso 1 en prueba)

Idea del creador: «jugar con la punteria o recurso, osea en vez de un pa seria algo como 50 de punteria, y seria algo escaso que no de cualquier parte»; «cualquier parte puede dar alcance pero hay que jugar con las piezas para ponerte las que den alcance, tampoco vas a poner que todo de alcanse». Sustituye a la primera versión: se quitan los puntos de Ritmo. **En el juego, a prueba:** las cifras redondas y el paso 1 (recurso escaso, abajo). Alcance, límites y objetos de prueba no están.

### Lo que había antes del paso 1 (medido en `data/rpg/`)

- 1058 piezas equipables. Dan recurso máximo 49, y casi todas entre 20 y 50.
- Reducción de enfriamiento: 68 piezas, con 1–6 % cada una, y una huaca con 8 %. El tope total es 50 %.
- Alcance no da ninguna pieza, y ninguna resta ni limita nada.
- El coste de los hechizos sube con el nivel, y la bolsa también. Sin equipo, la bolsa llena da unos cinco hechizos corrientes en cualquier nivel. Un hechizo corriente al rango máximo cuesta 50 al nivel 60, 69 al 100 y 117 al 200; el más caro del 200, 359.
- Por eso un «PA» equivale a **un hechizo más por bolsa**: 50 de recurso al nivel 60, y unos 100 al 200.
- **El problema:** cada punto de Espíritu da 2 de recurso, y 225 piezas dan Espíritu, hasta 65. Una sola de esas piezas ya da 130 de recurso. Con eso, 50 o 100 de puntería no sería escaso.

### Propuesta

| Línea | Equivale a | Cuánto | Dónde sale |
|---|---|---|---|
| **Recurso** (Vigor, Maná o Puntería) | PA | 50 por pieza hasta el nivel 100 y 100 en el 200, siempre cifra redonda | Pocos amuletos y anillos, alguna capa y el bono final de algunos conjuntos |
| **Velocidad** | PM | +0,5 m/s | Botas, y pocas capas y anillos |
| **Alcance** | Alcance | +1 m en hechizos a distancia | Cualquier ranura, pero solo en objetos elegidos: no más de 1 de cada 10 por nivel |

1. **Que el recurso sea escaso de verdad.** El Espíritu deja de dar recurso máximo y se queda con la regeneración. Las 49 piezas actuales que dan recurso se revisan: lo conservan solo las elegidas.
2. **El enfriamiento sigue como está**, en porcentaje y con su tope. No se añade otra línea que haga lo mismo: el recurso dice cuántos hechizos lanzas y el enfriamiento, cada cuánto repites uno.
3. **Objetos únicos de nivel 200 que obligan a elegir:** dan algo escaso y a cambio ponen un límite a otra cosa.
4. **Piezas con recurso, sin daño fijo.** Traen vida, sabiduría o potencia, pero el daño se busca en otra ranura.

### Objetos de prueba (nombres y cifras provisionales)

| Nivel | Objeto | Da | A cambio |
|---:|---|---|---|
| 60 | Anillo | 50 de recurso y hasta 50 de vida | Sin daño fijo; no se llevan dos iguales |
| 200 | Anillo | 100 de recurso, hasta 300 de vida y 50 de potencia | Sin daño fijo |
| 200 | Capa A | 100 de recurso | Tu velocidad no puede llegar al tope |
| 200 | Capa B | +0,5 m/s | Tu recurso no puede llegar al tope |
| 200 | Sombrero | +1 m de alcance | Menos vida que los otros sombreros de su nivel |

Los topes de recurso y velocidad que usan las dos capas se fijan midiendo con equipo completo.

### Orden si se aprueba

1. Espíritu sin recurso máximo y repaso de las 49 piezas, midiendo cuántos hechizos lanza cada clase antes de quedarse seca.
2. Alcance como característica, visible en Características y en las fichas de hechizo.
3. Límites por objeto («tu velocidad no puede pasar de…»).
4. Los cinco objetos de prueba, en duelo contra el mismo equipo sin ellos. Después, el resto por franjas de nivel.

### Paso 1: recurso escaso (en el juego a prueba, `PROPUESTA`)

Creador, 2026-12-29: «Sí, pruébalo», a quitar al Espíritu el recurso máximo.

- **Espíritu:** solo da regeneración, +0,05 % por punto. No se ha tocado esa cifra, que viene de una queja suya del 2026-12-24.
- **Piezas:** pierden la línea 46 de 49. Quedan tres, con cifra fija: Collar de perlas negras (75) y Túnica de istmo (135), 50; Túnica de cromo (175), 100.
- **Conjuntos:** con cuatro piezas, los de Ánimo dan 50 (niveles 41–140) o 100 (141–200). Bocas del Vendaval baja de 70 a 50 y la Pollera sigue en 30.
- **Bolsa base por nivel:** sube a 2,8 / 3 / 2,9 (antes 2,6 / 2,7 / 2,5). Sin eso, al nivel 200 no cabían cinco hechizos medios.
- **Esperas:** Estero helado, 13,5 → 15,5 s, y Flecha de niebla, 6,5 → 7 s, por la regla de daño ÷ 60.

| Nivel 200 | Bolsa con equipo de daño | Hechizos medios por bolsa | Lo más que añade el equipo |
|---|---|---|---|
| Vanguardia | 785 → 657 | 6,1 → 5,1 | 1.000 → 150 en piezas sueltas |
| Tejedora | 1.021 → 757 | 6,9 → 5,1 | igual |
| Cazador | 828 → 697 | 6,0 → 5,1 | igual |

**Por decidir:** el Espíritu queda flojo. 100 puntos dan un 5 % más de regeneración, 1,2 por segundo al nivel 200.

### Cifras redondas (ya en el juego)

«los maximos que dan los items son cifras redondas ejemplo 350 de vida, o 270 de vida pero nunca unos 257». Desde 20, los máximos van de 5 en 5, y la vida desde 100, de 10 en 10. Donde el redondeo pasaba de la curva de equipo (187 líneas) se redondea hacia abajo. El 2026-12-30 se redondearon igual los mínimos (1351 líneas, al valor redondo más cercano: la media no cambia) y la carga de cinco cinturones. La tirada sigue pudiendo caer en 347. Se guarda en `tests/rpg/cifrasRedondas.test.ts`.

### Huecos del catálogo (EQ-HUECOS-01, 2026-12-30, `PROPUESTA`)

El creador preguntó si había piezas «cada 5 lvl», «de cada elemento», «de potencia» y de «bi, tri, cuadra y quintuple elemento». Faltaban y dijo «Sí, créalos». Se añadieron 355 piezas sin tocar ninguna anterior: 1.419 equipables. Repartidas primero en 41 conjuntos y luego en 86 (EQ-CONJ-02): 224 en total.

| Familia | Niveles | Qué da y qué cede |
|---|---|---|
| Bloques intermedios | 105, 125, 145, 165 y 185 | Seis elementos con ocho prendas cada uno, doce armas y escudo. Cifras entre las de las dos rutas vecinas; ceden un 15 % de vida por crítico en los guantes |
| Potencia | 65, 85, 105… 185 | Anillo, amuleto, cinturón y capa. Sirve a cualquier elemento, con la mitad de lo que daría la primaria y la mitad de daño fijo, a todos los elementos (EQ-07). Combina con las armaduras de Ánimo, Precisión o de varios elementos |
| Cuatro y cinco elementos | 160 y 200 | Cinco prendas. Cada primaria al 50 % (cuatro) o 40 % (cinco) de la de un solo elemento; daño fijo y vida completos, y Hallazgo por ser también de agua, como pide EQ-07 |
| Recurso | 125 y 185 | Faja del aguatero (+50) y Capa del campanario (+100). Poca potencia y sin daño fijo |

**Medido** con un jugador simulado contra cinco enemigos de su nivel, seis peleas por caso. El simulado usa hechizos de varios elementos, así que favorece la Potencia:

- Los bloques intermedios pegan como la ruta siguiente, entre un 8 % menos y un 16 % más según la clase, con menos vida.
- Al 200, armadura de Precisión con joyas de Potencia pega entre un 7 y un 17 % más que con joyas de un elemento. Con el primer borrador llegaba al 33 % y se bajó. La armadura de Precisión ya era la que más pegaba (57–85 % sobre la ruta) y no se tocó.
- Cinco elementos con Potencia pega entre un 14 y un 59 % más que la ruta completa del 192, y menos que Precisión.
- La regla de enfriamiento ≥ daño ÷ 60 se cumple sin cambiar hechizos, pero justa: Estuario helado va en 15,43 de 15,5. Con los premios de EQ-CONJ-02 ya no cabía: subió a 16 s, y Flecha de niebla de 7 a 7,5 s.
- Con todas las piezas de recurso se suman 300 puntos: 957 en la Vanguardia, 997 en el Cazador y 1.057 en la Tejedora.

**Dónde se consiguen:** el herrero las vende todas. Las de nivel 105 o más caen también en la isla de Navidad; la probabilidad de que caiga equipo es la misma, repartida entre más piezas. Hasta que Codex haga los suyos (CDX-ICO-17), usan el icono de una pieza parecida. Puestas en el héroe se ven con el modelo 3D de esa misma pieza.

**Sigue faltando:** entre un bloque y otro (por ejemplo, 116–124) hay muy pocas piezas.

### Tamaños y premios de conjunto (EQ-CONJ-02, 2026-12-30, `PROPUESTA`)

El creador pidió conjuntos de varios tamaños, para llevar dos o tres a la vez, con el premio grande al completarlos ([decisión](00_DECISIONES.md)). Con una pieza no hay premio. La ficha enseña el total de cada escalón.

| Piezas | Dónde | Qué da al completarlo |
|---|---|---|
| 2 | Potencia 65, 105 y 145 (alhajas y abrigo) y las parejas sueltas de 145 y 165 | Algo leve: 10 o 15 de Potencia, o 5 de resistencia fija, y 100 de vida |
| 3 | Bloque 105: faena (arma, guantes, anillo), camino (pecho, cinturón, botas) y fiesta (sombrero, amuleto, capa) | 50 de recurso y todo lo anterior. Se llevan los tres a la vez |
| 3, 4 y 5 | Bloques 125, 145 y 165, y Potencia 85, 125, 165 y 185 | 50 de recurso; los de 5 suman velocidad |
| 8 | Bloque 185 (gala) | 100 de recurso, 200 de vida, 8 de resistencia fija y 5 % de velocidad |
| 6 y 8 | Rutas por elemento, que ya existían | A las 6, resistencia de su elemento y fija; a las 8, vida y recurso |

- **Armas:** cuentan como parte en la faena. Dos armas del mismo conjunto cuentan una vez.
- **Recurso** (nuestro PA): solo se da al completar. Las cifras de la tabla de arriba se sustituyeron el 2026-12-31 por las de «Conjunto completo».
- **Resistencia fija** (`ward`), nueva: resta su cifra a cada golpe, después del porcentaje y sin quitar más de la mitad. La dan escudos, cinturones, pechos y conjuntos.
- **Alcance:** no existe todavía como característica (EQ-PUNTOS-01).
- **Sin tocar:** los conjuntos con historia propia (Darién, Tulivieja y otros).
- **Generadores**, en este orden: `scripts/balance/setLadders.mjs` y `scripts/balance/generateGapSets.mjs`.
- **Esperas:** Estuario helado, 15,5 → 16 s, y Flecha de niebla, 7 → 7,5 s, por la regla de daño ÷ 60.

### Conjunto completo = personaje optimizado (EQ-FULL-01, 2026-12-31, `PROPUESTA`)

El creador pidió que los conjuntos completos den lo que en otros juegos es un personaje «full optimizado» ([decisión](00_DECISIONES.md)). Cada PA de más es un hechizo medio más por bolsa: 20 de recurso al nivel 12, 60 al 100 y 100 al 200.

| Partes | PA de más | Recurso al 100 / 200 | Velocidad: antes del 50 / 50–119 / desde el 120 |
|---:|---:|---|---|
| 2 | 0 | — | — |
| 3 | 1 | 60 / 100 | — |
| 4 | 2 (Ánimo, 3) | 120 / 200 | — |
| 5 | 2,5 | 150 / 250 | 3 / 8 / 12 % |
| 8 | 5 | 300 / 500 | 5 / 15 / 25 % |

- Cada 100 de recurso traen además 2 por segundo de regeneración, porque los PA vuelven cada turno. Ánimo suma 2 más.
- Vale para todos los conjuntos desde el nivel 10, también los que tienen historia propia. Los de Aprendizaje siguen dando solo experiencia.
- El generador es `scripts/balance/setLadders.mjs`.

## Revisión 2026-11-18 (EQ-07)

Respuesta a la queja del creador del 2026-11-18 ([decisión](00_DECISIONES.md)). Esta sección manda sobre las reglas de presupuesto de más abajo donde choquen: el tope de crítico de 4 % por pieza, el daño elemental hasta 30 y la Vida de nivel alto. Todo lo que no son cifras del creador es `PROPUESTA`.

### Lo que se midió (`work/claude-items1118/medicion.txt`)

1. **«Nada da Agilidad al 40» era sobre todo el filtro.** El filtro de elemento de la mochila, el banco y la tienda solo miraba el elemento del arma y el daño implícito; nunca la Agilidad ni las tiradas. Las piezas del set de aire de nivel 32 existían, pero no salían. Corregido el 2026-11-18 (`getElementsOf` en `src/ui/menus/itemFilters.ts`, prueba `tests/ui/itemFiltersPrimaries.test.ts`).
2. **Aun así la oferta es pobre.** Entre los niveles 30 y 45 hay 5 piezas no arma de Agilidad, todas del 32–33, con Agilidad 9–13. Solo hay **14 anillos, 18 amuletos, 12 cinturones y 34 capas** en todo el juego. Las rutas por elemento cubren sombrero, pechera, guantes y botas, y nada más.
3. **60 armas repiten su primaria.** De la 115 a la 195, cada arma de metal suma la primaria una vez como línea fija y otra como tirada. El Arco de renio, por ejemplo, da Agilidad +92, +37 y +92–140 a la vez. No es trielemental, es el mismo elemento tres veces. Además, el daño fijo de varias no coincide con su primaria: la Espada de renio da Fuerza con daño de fuego.
4. **Escala de nivel 181–200 actual**: primaria hasta 81 en armaduras y 140 en armas; Vida hasta 269; Espíritu hasta 96; crítico 4 %; daño elemental 28.

### Estructura de referencia, como idea

Se toma de DOFUS 3 solo la forma general, sin objetos, nombres ni tablas:

- cada ranura tiene un peso: las piezas grandes llevan el grueso y los anillos menos;
- cada objeto tiene líneas fijas con una horquilla min–máx;
- una pieza multielemental da elementos **distintos**, cada uno algo menor que en una pieza de un solo elemento;
- las piezas «de todos los elementos» cambian primarias por Potencia;
- las secundarias dependen de la ranura y de la identidad del objeto;
- los conjuntos premian por número de piezas puestas.

De FATE se toma solo el azar: rarezas que añaden líneas aleatorias de un catálogo de la ranura.

### Curva de una pieza principal

Línea recta entre el nivel 1 (`PROPUESTA`) y el 200 (cifras del creador). Cada celda da «mínimo / máximo»; cada uno es un intervalo del que el generador elige el extremo de la tirada. Por ejemplo, en nivel 200 una pieza podría tirar Agilidad 58–104.

| Línea | 1 | 20 | 40 | 60 | 100 | 150 | 200 |
|---|---|---|---|---|---|---|---|
| Primaria elemental | 2–3 / 4–6 | 7–9 / 11–17 | 11–16 / 19–28 | 16–23 / 27–40 | 26–36 / 42–63 | 38–53 / 61–91 | **50–70 / 80–120** |
| Vida | 10–15 / 20–30 | 40 / 70 | 70 / 118 | 98 / 165 | 155 / 262 | 228 / 380 | **300 / 500** |
| Daño fijo por elemento | 1–2 | 2–4 | 3–6 | 3–7 | 5–11 | 7–15 | **9–20** |
| Resistencia % por línea | 1–3 | 2–4 | 2–4 | 3–5 | 4–6 | 5–8 | **7–10** |
| Espíritu | 1–2 / 3–4 | 4–7 / 7–10 | 7–11 / 12–17 | 10–16 / 17–24 | 15–26 / 26–37 | 23–38 / 38–53 | **30–50 / 50–70** |
| Potencia (solo seis elementos) | como primaria | | | | | | **50–70 / 80–120** |
| Crítico % | 1 / 1–2 | 1 / 1–3 | 1–2 / 2–4 | 2 / 2–4 | 2–3 / 3–6 | 2–4 / 5–8 | **3–5 / 6–10** |
| Hallazgo | **2–5** | 3–7 | 4–5 / 8–10 | 4–6 / 10–12 | 6–8 / 13–17 | 8–12 / 17–24 | **10–15 / 21–30** |

### Peso por ranura

| Grupo | Ranuras | Factor | Secundarias propias |
|---|---|---:|---|
| Principal | sombrero, pechera, botas, capa, amuleto | 1,0 | sombrero: Espíritu, recurso, enfriamiento; pechera: Vida y dos resistencias; botas: velocidad, Huida, Templanza; capa: resistencias y Hallazgo; amuleto: recurso, regeneración, crítico |
| Media | guantes, cinturón, escudo | 0,8 | guantes: crítico y Concentración; cinturón: Vida, carga y Placaje; escudo: resistencias altas y Vida |
| Anillo | anillo | 0,6 | crítico o Hallazgo, una resistencia |
| Arma | arma | 0,7 en características, más su daño base | primaria de su elemento y crítico |

El factor multiplica todas las líneas de la curva. Las secundarias de identidad de cada elemento se conservan: Placaje en tierra, Huida en aire, curación en fuego, Templanza en hielo, Hallazgo en agua y Concentración en rayo.

### Elementos por pieza

| Tipo | Primarias | Daño fijo | Regla |
|---|---|---|---|
| Mono | 1 al 100 % | 1 línea | — |
| Bi | 2 distintas, 80 % cada una (`PROPUESTA`, entre mono y tri) | 2 líneas en el rango completo | — |
| Tri | 3 distintas, 60–70 % cada una (creador: «70, 70 y 70» frente a 100 de la mono) | 3 líneas en el rango completo (creador) | — |
| Seis elementos | ninguna; Potencia | 9–20 a todos los elementos | — |

Las primarias de una pieza nunca se repiten, ni entre líneas fijas y tiradas.

### Crítico y versión dorada (creador, 2026-11-18)

- **Crítico**: cualquier ranura puede darlo, pero dentro de un conjunto no todas las piezas. En uno de tres, por ejemplo, dos sí y una no. El generador lo reparte así y la prueba de contenido lo comprueba.
- **Sin azar al caer.** Las líneas del catálogo son fijas, con su horquilla.
- **Versión dorada, experimento**:
  - algunos objetos tienen una variante dorada, más rara;
  - la variante trae **una** línea excepcional de una lista propia de ese objeto, del tamaño de media línea de la curva;
  - la ficha la pinta aparte, para que se lea claramente como algo ajeno a lo normal;
  - se prueba primero en pocos objetos.

### Implementado (2026-11-18)

- Generador `scripts/balance/eq07Equipment.mjs` (`npm run balance:eq07` audita; `-- --write` aplica). Corre después de los generadores anteriores y es idempotente. La curva y los factores viven en `data/balance/equipmentCurve.json`, que el juego no carga.
- Curva lineal de nivel 1 a 200; en 200 alcanza las cifras del creador. Factor por ranura: sombrero, pechera, botas, capa y amuleto 1; guantes, cinturón y escudo 0,8; anillo 0,6; arma 0,7. Primarias de bi al 80 % y de tri al 65 %.
- **Propuestas mías** (`PROPUESTA`): la Vitalidad de las piezas pasa a Vida; las armas solo dan Vida si ya la daban; solo llevan daño elemental las piezas que ya lo tenían o las de conjuntos de ruta, bi y tri; cada familia especializada conserva su línea propia (aguante: Vida; espíritu: Espíritu y recurso; precisión: crítico, daño crítico y Potencia con daño a todos los elementos; apoyo: curación y enfriamiento); el bastón de la Tulivieja queda fuera por ser patrón.
- Cobertura nueva: anillo, amuleto, cinturón y capa en cada conjunto de ruta (240 piezas) y tres armas de nombre provisional: Bastón de niebla fría (50), Arco de guayacán (70) y Arco de nazareno (90).
- Unidades corregidas en los bonos de conjuntos especializados: el crítico salía a 0,04 % y el daño crítico a +1100 %; ahora 1–4 % y 3–11 %. El enfriamiento de apoyo se topa en 4 %.
- Las partidas guardadas recortan al cargar las tiradas que quedan fuera del nuevo rango.
- Prueba: `tests/rpg/eq07Contract.test.ts` (9).

### Reforja (EQ-08)

Idea del creador del 2026-11-18. Un objeto que sueltan jefes y monstruos especiales, de nombre provisional «Sello de reforja», desbloquea una pieza para modificarla. Es una mezcla propia, sin copiar las piedras de FATE ni la forjamagia de DOFUS. Propuesta para discutir, `PROPUESTA` entera:

1. **Desbloqueo.** El sello se consume en una pieza y le abre **ranuras de reforja**: 1 en común y poco común, 2 en raro y épico, 3 en legendario. La pieza queda marcada como reforjada.
2. **Piedras dirigidas, no al azar.** Cada piedra la fabrica un oficio con botín de la zona y lleva **una** estadística. Solo encaja si esa estadística está en la lista permitida de la pieza: sus líneas propias y las secundarias de su ranura. Nunca da una primaria de otro elemento ni repite una que la pieza ya tiene en otra línea.
3. **Efecto.** La piedra en la ranura empuja la tirada de esa línea hacia su máximo o añade una línea nueva de la lista permitida, al 25–50 % de la curva. Nunca supera el máximo de la curva × la ranura.
4. **Coste.** Piedra, más Briznas que crecen con el nivel de la pieza y con cada ranura ya usada. Quitar una piedra la rompe, y la ranura queda libre.
5. **Riesgo (elegir uno).** A: sin riesgo; el coste es el freno. B: probabilidad de éxito, y si falla, la piedra se pierde pero la pieza no empeora nunca.

Preguntas: ¿A o B? ¿Las ranuras dependen de la rareza o del nivel? ¿Las piedras las fabrica un oficio nuevo o uno de los actuales?

### Cobertura mínima

Cada 20 niveles y cada elemento: una pieza por ranura principal y media, un anillo y un arma. Así ningún elemento queda sin camino a ningún nivel.

### Respuestas del creador

Q-EQ1–Q-EQ4, respondidas el 2026-11-18 y recogidas en [00_DECISIONES](00_DECISIONES.md): tri al 60–70 %, crítico en cualquier ranura pero no en todo el conjunto, sin azar al caer salvo la versión dorada y la Vida directa que se suma también a la vida actual.

## Estado medido del catálogo

La base heredada de 2026-11-15 llegaba sólo a nivel 100. El 2026-11-16 se abrió el contrato de objetos hasta 200 y `generateEquipmentRoutes.mjs` añadió una matriz determinista por encima de esa base.

| Franja | Piezas | Armas | Mediana de líneas | Problema principal |
|---|---:|---:|---:|---|
| 1–20 | 65 | 18 | 2 | Cuatro armas tienen una sola línea; el daño por nivel de algunas piezas iniciales domina todo lo demás |
| 21–40 | 24 | 12 | 3 | Poca variedad dentro de cada elemento |
| 41–60 | 23 | 12 | 3 | Falta identidad secundaria y elección defensiva |
| 61–80 | 27 | 12 | 4 | Mejor base, pero solo dos conjuntos cubren la franja |
| 81–100 | 27 | 12 | 4 | Los sets existentes son útiles, pero no hay alternativa para todos los elementos |

Los diez conjuntos productivos anteriores se conservan. La matriz nueva añade **60 conjuntos mono-elementales** (seis elementos × diez franjas) y **10 conjuntos de aprendizaje**, todos con cuatro piezas y adquisición en mercader. Los bielementales y trielementales regionales de la tabla inferior siguen siendo la siguiente capa de variedad, no un sustituto de estas rutas base.

### Aprendizaje a cambio de poder

`experienceGain` («Aprendizaje») es una secundaria separada de Espíritu. Espíritu mantiene la regeneración (el recurso máximo, no, desde el 2026-12-29); Aprendizaje aumenta únicamente la XP de personaje, con tope global de +100 %. Cada franja tiene un conjunto de cuatro piezas que sólo tira Aprendizaje: no da primarias, Vida, Potencia, daño, resistencia, crítico ni utilidad táctica. Por tanto, quien lo vista progresa más rápido pero necesita ayuda o acepta combates mucho más lentos; no obtiene progreso y poder de la misma inversión.

## Reglas de presupuesto

### Contrato productivo 1–100 (integrado 2026-11-15)

`scripts/balance/rebalanceEquipment.mjs` audita ahora las 446 piezas equipables. Mantiene el rebalance de las 160 piezas heredadas no montura, preserva las seis monturas y deja las 280 piezas de rutas bajo su generador propio para no contaminar los conjuntos de aprendizaje. Es determinista y `npm run balance:equipment` audita sin escribir:

- el daño declarado por un arma es **daño base**, antes de característica elemental, Potencia, afinidad, daño plano, crítico y resistencia;
- las armas 1–100 usan una curva propia pequeña y ajustada por cadencia; el Bastón de la quebrada de nivel 96 fija el patrón en **16–25 de rayo**, no 164–256;
- una línea de resistencia llega como máximo a 10 % y una de crítico a 4 % por pieza; el daño elemental plano llega a 7 en nivel 96 y la curva reserva hasta 30 para nivel 200;
- casi todas las características equipables son tiradas min–máx redondeadas. La interfaz muestra sólo el valor real y revela la horquilla al mantener `Alt` o `⌥ Option`;
- las líneas siguen un orden único: primarias, vida, Espíritu/recurso, Potencia/crítico, táctica, daño elemental y resistencias;
- los bonos acumulables de conjunto tienen topes propios inferiores a una pieza completa.

Pieza patrón: Bastón de la quebrada — Intelecto 46–70, Potencia 11–20, crítico 2–4 %, Vida 51–100, Espíritu 21–30, Placaje 2–5 y daño de rayo 3–7. El crítico solicitado se redujo deliberadamente frente a 6–10 % porque doce huecos equipables volverían trivial alcanzar 100 %.

1. El daño del arma y sus características comparten presupuesto. Un arma de daño alto recibe menos utilidad, pero **nunca queda sin identidad**: desde nivel 20 tendrá al menos una primaria, Vitalidad o Espíritu y una línea secundaria coherente.
2. Una pieza normal se centra en un elemento; una bielemental reparte sus primarias y daño sin alcanzar el máximo mono-elemental; una trielemental sacrifica pico de daño por flexibilidad.
3. Vitalidad o Espíritu aparecen en la mayoría del equipo medio y tardío. No todas las piezas dan ambos.
4. Crítico, reducción de enfriamiento, velocidad, regeneración y resistencias son líneas caras. No se apilan todas en una pieza.
5. Una penalización solo existe si cambia una decisión real y queda visible en la ficha; no sirve para inflar estadísticas positivas.
6. El bono completo del conjunto es una recompensa, no una obligación. Con dos o tres piezas ya debe existir una combinación útil con equipo de otro set.
7. Cada franja ofrece daño, supervivencia y una opción de apoyo. Ningún elemento queda ligado para siempre a una sola clase.

### Amplitud por franja

“Líneas” cuenta estadísticas individuales de la pieza, no el daño base del arma. Es un objetivo de diseño, no un permiso para llenar objetos con estadísticas irrelevantes.

| Nivel | Líneas por pieza | Primarias objetivo | Vida/recursos | Especialización esperada |
|---|---:|---|---|---|
| 1–20 | 2–3 | una | ocasional | Enseña una identidad clara |
| 21–40 | 3–4 | una; dos en piezas híbridas | frecuente | Primera secundaria: resistencia, daño plano o función táctica |
| 41–60 | 4–5 | una o dos | frecuente | Elección ofensiva/defensiva visible |
| 61–80 | 5–6 | una o dos | casi siempre | Una línea táctica propia del elemento |
| 81–100 | 6–7 | una o dos | siempre salvo piezas de riesgo | Primeros bonos fuertes de set y compensaciones reales |
| 101–120 | 7–8 | una o dos | siempre | Bielementales completos y mono-elementales especializados |
| 121–140 | 7–9 | una o dos | siempre | Resistencias cruzadas y utilidad regional |
| 141–160 | 8–10 | dos; tres en híbridos | siempre | Trielementales de flexibilidad, sin superar el pico mono |
| 161–180 | 9–11 | dos o tres | siempre | Identidad de zona y mecánica secundaria marcada |
| 181–200 | 10–12 | una a tres | siempre | Equipo final con amplitud, no con daño base descontrolado |

El generador y las pruebas traducirán esta tabla a un **presupuesto normalizado por nivel y ranura**. Antes de fijar números, T01 medirá tiempo de combate, supervivencia y daño por recurso. No se extrapolan directamente las cifras de otro juego porque la escala de vida, cadencia y combate en tiempo real es distinta.

## Identidad de los seis elementos

| Elemento | Primaria | Identidad secundaria de equipo |
|---|---|---|
| Tierra | Fuerza | carga, Placaje, resistencia a tierra, estabilidad frontal |
| Fuego | Intelecto | curación, daño plano, riesgo/recompensa |
| Aire | Agilidad | Huida, movimiento, crítico moderado |
| Agua | Caudal | Hallazgo, recursos, resistencia a agua |
| Hielo | Calma | Templanza, control y resistencia a hielo |
| Rayo | Voluntad | Concentración, recurso y ráfagas espaciadas |

## Línea de conjuntos 1–200

Los nombres son originales del proyecto y `PROPUESTA`, salvo los que el creador nombró expresamente. Cada conjunto tiene entre cuatro y seis piezas; arma y escudo no son obligatorios en todos.

| Nivel | Conjunto | Región o historia | Elementos | Función |
|---:|---|---|---|---|
| 8–16 | **del Compa del Campo** | Los Santicos; herramientas remendadas y trabajo de parcela | Tierra | Vida, Fuerza, carga y Placaje |
| 18–28 | **del Fogón de Antón** | Coclé; barro cocido, cobre y humo | Fuego | Intelecto, curación y daño de fuego |
| 28–38 | **del Diablico Sucio** | tradición fantástica propia de los Diablicos del juego | Agua + Rayo | Caudal, Voluntad, recurso y Concentración |
| 38–48 | **del Diablico Espejo** | línea de la máscara y el disfraz | Tierra + Fuego | Fuerza, Intelecto, Placaje y ruptura ofensiva |
| 44–56 | **de la Cresta de Campana** | altura, roca y corrientes de Coclé | Aire | Agilidad, Huida y movimiento |
| 52–64 | **del Mangle Rojo** | Darién; raíces, lodo y mareas | Tierra + Agua | Fuerza, Caudal, resistencia y Hallazgo |
| 64–72 | **de Bocas del Vendaval** | Bocas; tormenta costera | Agua + Rayo | recurso, daño dual y crítico moderado; ya existe una primera versión |
| 72–84 | **de la Nube del Barú** | Chiriquí; altura y sereno | Aire + Hielo | Agilidad, Calma, Huida y Templanza |
| 84–96 | **del Aguacero de Bayano** | Panamita oriental; lluvia eléctrica | Rayo | Voluntad, Concentración y ráfaga |
| 92–100 | **de la Tulivieja** | Cripta y relato propio del juego | Hielo + Rayo | Calma, Voluntad y control; el set actual se reequilibra sin perder identidad |
| 94–100 | **de Mareas Altas** | istmo y dos costas | Agua + Tierra | Caudal, Fuerza y aguante; ya existe una primera versión |
| 104–118 | **del Sereno de Volcán** | Chiriquí; madrugada fría | Hielo | Calma, Templanza y control sostenido |
| 116–130 | **de las Campanas de Portobelo** | Colona; metal, sal y fortaleza | Fuego + Rayo | Intelecto, Voluntad y apoyo de grupo |
| 128–142 | **del Camino de Cruces** | tránsito histórico reinterpretado en el mundo propio | Tierra + Aire | Fuerza, Agilidad, carga y movilidad |
| 140–154 | **de la Perla de Coiba** | Veraguas insular | Agua + Aire | Caudal, Agilidad, Hallazgo y Huida |
| 152–166 | **de las Tres Corrientes** | encuentro de montaña, río y tormenta | Agua + Hielo + Rayo | flexibilidad de control y recurso; menor pico elemental |
| 164–178 | **del Tambor de Azuero** | Azuero; cuero, madera y resonancia | Tierra + Fuego + Aire | combate cercano móvil; daño repartido |
| 176–188 | **de los Dos Mares** | Canal y costas del mundo del juego | Agua + Tierra + Rayo | aguante, Hallazgo y Concentración |
| 188–200 | **del Compás del Istmo** | cierre de la progresión 1–200 | elección de tres elementos por variante | amplitud final; ninguna variante supera a un mono-set en su elemento |

### Cobertura mínima de cada franja

Además de los conjuntos, cada bloque de 20 niveles debe contener al menos una pieza suelta por ranura y por rol relevante. Al terminar 1–200 deben existir:

- una ruta mono-elemental completa para cada uno de los seis elementos;
- al menos una ruta bielemental para cada pareja que aparezca en una clase o zona;
- tres rutas trielementales tardías con funciones distintas;
- alternativas defensivas y de apoyo que no dependan del crítico;
- obtención verificable: misión, jefe, familia de botín, oficio o mercader; ningún objeto huérfano.

## Plan ejecutable

1. **EQ-01 · Auditoría y presupuesto:** prueba que lista daño por segundo normalizado, número de líneas y objetos fuera del presupuesto. No cambia datos.
2. **EQ-02 · Rebalance 1–20:** integrado con el contrato determinista; ninguna arma queda con una sola línea.
3. **EQ-03 · Rebalance 21–100:** integrado en las 160 piezas no montura; mantiene nombres, elementos, rasgos funcionales fijos, sets y rutas de obtención.
4. **EQ-04 · Contrato 101–200:** integrado para objetos, parser, mercaderes, presets dinámicos y pruebas. Zonas y familias de botín 101–200 continúan como trabajo territorial; no se sube `maxLevel` a 400.
5. **EQ-05 · Conjuntos regionales:** las 60 rutas mono-elementales y 10 de aprendizaje ya están activas. Faltan los bielementales/trielementales regionales, iconos individuales y reparto final entre jefes, oficios y misiones.
6. **EQ-06 · Arte de objetos:** segundo pase individual a los iconos deterministas. El PNG ocupa toda el área útil de la casilla; marco, nivel, cantidad y rareza siguen siendo CSS.
