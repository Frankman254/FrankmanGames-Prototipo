# Optimizar el juego en Windows

Para el agente que trabaje en el PC con Windows. Escrita el 2027-01-01 por el coordinador a petición del creador: «deja un md para que un agente en windows lo lea y trate de optimizar el juego alla (si es necesario claro)».

**Tarea WIN-06.** Esa frase la autoriza dentro de lo que dice esta guía. Antes de empezar, lee [AGENTS.md](../AGENTS.md) y [GUIA_PC_WINDOWS](GUIA_PC_WINDOWS.md) §1 y §6.

## 1. Mide primero, decide después

```powershell
git pull origin master
npm ci
npm start
```

1. Anota el equipo: tarjeta, procesador, resolución, hercios de la pantalla. El creador habló de una RTX 2080; la medida del 2026-12-31 salió de una RTX 3080. Pueden ser dos equipos: **no mezcles sus cifras**.
2. En Opciones › Gráficos, apunta el límite de fps y la distancia de visión. Usa los mismos ajustes en todas las medidas.
3. Abre Opciones › Gráficos › «Qué frena el juego en este equipo» y pulsa **Medir**. Tarda unos 45 segundos sin tocar nada. Pulsa Copiar.
4. Repite en tres sitios, parado y a mediodía: la plaza de Villa Raspadura, el campo fuera del pueblo y el salón del castillo.
5. Guarda los textos en `work/claude-win-06/`.

**Cuándo parar.** Si los tres sitios aguantan 60 fps con la interfaz encendida, no toques código. Anota la medida y termina. El creador aspira a 120 fps («me es imposible correrlo a 120 fps como en la mac», 2026-12-29); eso sigue abierto, pero se busca con medidas, no a ciegas.

## 2. Lo que ya se sabe

Medida del creador en Windows, 2026-12-31 (RTX 3080, D3D11, 3440×1369), **antes** de WIN-04, WIN-05 y WIN-07:

| Qué se apaga | ms por fotograma |
|---|---|
| Nada | 22,1 |
| **La interfaz** | **11,3** |
| Dibujar el mundo | 16,5 |
| Sombras | 20,6 |
| Animaciones | 20,9 |
| Partículas | 21,1 |
| Faroles | 21,2 |
| Mitad de resolución | 21,8 |

- **La interfaz costaba la mitad del fotograma.** En el Mac no pasa. La sospecha es que Chromium tarda al juntar las capas de la página con el lienzo del juego. **No está demostrado.**
- **No es la tarjeta.** Bajar la resolución a la mitad casi no cambia nada.
- **No es la falta de servidor.** En el Mac, calcular el mundo cuesta 0,07–0,09 ms de unos 10 ms.

Ya hecho; no lo repitas:

| Tarea | Qué cambió |
|---|---|
| WIN-02 | Plantas y piezas de los pueblos agrupadas |
| WIN-03 | Mismo camino gráfico que en el Mac (`src/render/gpuPath.ts`) y el medidor (`src/dev/pcProbe.ts`) |
| WIN-04 | La interfaz solo escribe lo que cambia (`src/ui/menus/dom.ts`); el medidor la apaga pieza a pieza |
| WIN-05 | El pasto lejano se dibuja ralo y no entra en el pase de profundidad: de 7,1 a 4,1 millones de triángulos por fotograma en Villa Raspadura, en el Mac |
| WIN-07 | Los vecinos de otros pueblos seguían animándose apagados (15 de unos 20 en Villa Raspadura), y las capas del editor se repasaban con él cerrado. Con la CPU del Mac a la cuarta parte: de 34,5 a 27,8 ms |

**La distancia de visión casi no ayuda.** En el Mac, con el zoom normal: 200 m, 9,6 ms; 120 m, 8,6 ms; 60 m, 9,4 ms y una neblina fea. No bajes el mínimo de 100 m sin una medida de Windows que lo justifique.

## 3. Qué probar, según lo que salga

Un cambio cada vez. Se mide antes y después en el mismo sitio, tres veces, y se usa la del medio. Si no gana al menos 0,5 ms, o si gana menos de lo que varían las tres medidas, **se deshace**.

### A. Si manda la interfaz

El medidor dice qué pieza pesa: minimapa, barra y vida, chat, menú y sitio, o los datos de desarrollo.

1. Mira la línea de Chromium en el texto copiado. Si «juntar capas», «pintar» o «lienzo» no dicen `enabled`, empieza por ahí: el equipo está haciendo a mano lo que debería hacer la tarjeta. Mira el controlador y qué tarjeta usa Electron.
2. Con DevTools (Performance y Layers), cuenta las capas sobre el lienzo y las que ocupan la ventana entera. En el Mac había dos a pantalla completa más el minimapa.
3. Reduce lo que cubre el lienzo: contenedores del tamaño de su contenido, sin sombras ni filtros sobre el juego en movimiento, y el minimapa redibujado solo cuando cambie.
4. Prueba los interruptores de Chromium **desde la línea de comandos**, uno a uno, sin tocar `electron/main.ts`: `npx electron . --use-angle=d3d11on12`, `--use-angle=gl`, `--disable-direct-composition`. Uno solo entra en el código si gana en los tres sitios y no rompe nada al cambiar de ventana, minimizar y pasar a pantalla completa.

### B. Si manda la CPU al dibujar

1. **Personajes lejos o fuera de pantalla.** Siguen animando huesos: en la plaza del pueblo había 589 grupos de animación y 43 en marcha. Con la CPU frenada tres veces en el Mac, apagar las animaciones subía de 34–37 a 44 fps. Opciones: animar a la mitad de ritmo a partir de cierta distancia y no animar lo que no se ve.
2. **Vecinos.** Se muestran hasta 90 m, sin mirar el ajuste (`SHOW_RANGE` y `HIDE_RANGE` en `src/render/npcView.ts`). Pueden seguir a la distancia de visión.
3. **Repaso de piezas.** En la plaza había 2.290 mallas y 294 a la vista. Lo que no se mueve puede quedar fuera del repaso de cada fotograma.
4. **Las monedas del banco por fuera** gastan 70.000 triángulos de adorno. Un modelo nuevo es trabajo de Codex: anótalo en la fila, no lo hagas.

### C. Si manda la tarjeta

Solo si «mitad de resolución» baja mucho. Mira las sombras (`src/render/`), el pase de profundidad (`src/render/depthPass.ts`) y el pasto (`src/render/grassBlocksView.ts`, `plantStand.ts`).

## 4. Qué puedes tocar

- **Sí:** `src/render/`, `src/ui/`, `src/dev/pcProbe.ts`, `src/app/frameLoop.ts`, `electron/main.ts` y sus pruebas.
- **No:** `src/sim/`, `src/rpg/`, `src/world/`, `src/audio/`, `data/`, `assets/`.
- **No se cambia cómo se ve el juego.** El pasto sigue tupido cerca, la neblina tapa los bordes y el marco adornado queda solo en lo importante. Si una mejora se nota a simple vista, para y pregunta al creador con dos fotos.
- **Nada de reescribir** la interfaz, el motor ni la simulación. Si crees que hace falta, anótalo en la fila con la medida que lo demuestra.
- **No actualices** Electron, Babylon ni otra dependencia.
- **No relajes una prueba.** GUIA_PC_WINDOWS §1 lista las que ya fallaban en Windows. Cualquier otra que falle es tuya.

## 5. Entrega

1. **Evidencia** en `work/claude-win-06/`: los textos del medidor antes y después, y una foto igual de cada sitio antes y después.
2. **Comprobaciones:** `npm test`, `npm run typecheck`, `npm run build`, `npm run docs:check`, y el juego abierto: caminar, pelear, abrir el mapa, entrar al castillo y salir.
3. **Commit pequeño por mejora**, con sus milisegundos en el mensaje: `git commit -- <rutas>`, `git fetch`, revisar `origin/master..master` y `git push origin master`. Nunca `--force`.
4. **Documentos:** la fila WIN-06 de [TAREAS](TAREAS.md), una entrada breve en [BITACORA](BITACORA.md) y las líneas de rendimiento de [ESTADO_ACTUAL](ESTADO_ACTUAL.md).

**Aceptado** cuando los tres sitios tienen medida antes y después en el mismo equipo, cada cambio publicado gana lo que dice, el juego se ve igual y las comprobaciones pasan.

**Para y anota** si dos mejoras seguidas no ganan nada, si hace falta tocar algo prohibido o si el fallo es del controlador o de Windows.

**Si la sesión se corta:** lee la fila WIN-06, `git log --grep WIN-06` y `work/claude-win-06/`, y sigue desde la última medida guardada.
