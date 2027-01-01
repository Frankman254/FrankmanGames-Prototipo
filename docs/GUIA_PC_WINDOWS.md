# Guía para la sesión de Claude en el PC con Windows

Escrita el 2026-12-19 por el coordinador, a petición del creador: «ve comiteando para probar en la pc con windows… deja un md de guía para que el agente en windows lo haga».

El PC de Windows tiene una RTX 3080 de 10 GB. Se usa para tres cosas:
1. probar el juego en su plataforma real;
2. el trabajo pesado de GPU que el Mac no puede hacer: hornear texturas, el rig automático y el estudio de audio;
3. los modelos locales que solo corren con CUDA.

Antes de nada, lee [AGENTS.md](../AGENTS.md), [TAREAS](TAREAS.md) (la parte «Ahora») y esta guía. Todas sus reglas valen aquí igual que en el Mac.

## 1. Poner el repositorio al día y probar el juego

```powershell
git pull origin master
npm ci
npm test
npm run typecheck
npm run dev        # o: npm run build; npm run package
```

- **Node:** 20.x. El `package-lock` fija las versiones; no las actualices ([CONTINUIDAD_MAC](CONTINUIDAD_MAC.md)).
- **No reutilices `node_modules` del Mac.** `npm ci` baja el binario de Electron para Windows.
- **Si sale «Failed to fetch dynamically imported module»:** un adaptador de red que se reinicia corta las cargas (eventos NDIS 10400 en el Visor de eventos). `npm run dev` ya lo evita (`electron/devProxy.ts`); `npm run dev:web`, no.
- **Qué probar:** el recorrido de nivel 1 de [ACCIONES_CREADOR](ACCIONES_CREADOR.md) y lo que diga «Esperan al creador» en TAREAS.
- **Rendimiento (WIN-01):** sigue su contrato en TAREAS, con fps, p95 y uso de GPU y CPU en el Administrador de tareas. Con dos GPU, comprueba que Electron va en «alto rendimiento» y el monitor está en la 3080.
- **Optimizar (WIN-06):** lee [OPTIMIZAR_WINDOWS](OPTIMIZAR_WINDOWS.md): qué se sabe, qué medir primero y qué probar según lo que salga.
- **Evidencia** en `work/claude-win-<tarea>/`.

### Qué pasa al jugar en este PC (2026-12-19)

Resumen para el coordinador; el detalle y la tabla de medidas están en [BITACORA](BITACORA.md).

- **No son las dependencias.** Los 533 paquetes instalados tienen la versión exacta del `package-lock`, `npm ls --all` no da errores, y Node (20.19.1) y Electron (33.2.1, binario de Windows) son los previstos.
- **No abría:** lo cortaba el adaptador Ethernet, que se reinicia solo. Resuelto en `npm run dev`.
- **Va lento:** limita la CPU, no la 3080 (30–60 % de uso). Hay tres arreglos, con +33–40 % de fps en el pueblo e Iguanera, pero **aún no llega a 60 fps**.
- **Lo siguiente:** en el pueblo hay 2.238 piezas encendidas y solo se dibujan 275; repasarlas cuesta aún unos 6,4 ms por fotograma. Después, el pase de profundidad (8–10 % de la CPU). Ya están arregladas la rejilla de vecinos y las piezas apagadas.
- **Memoria:** unos 3,2 GB el juego y 2 GB el proceso gráfico, jugando quieto unos minutos. El pico de 17 GB lo causó una sonda de medición, no el juego. Faltan sesiones largas.
- **`npm test` no sale en verde aquí.** Fallan estos archivos, igual sin los cambios de hoy; no se ha tocado ninguno:
  - `tests/ui/data01_asciiIds.test.ts`: falla siempre. Parece que quita la ruta con `/`, y en Windows es `\`, así que no excluye `i18n/`.
  - `tests/balance/loopLimits.test.ts`, `tests/junie/jl42_compPreview.test.ts`, `tests/world/nav03_navidad.test.ts` y `tests/world/pn1_22_flora.test.ts`: agotan su tiempo máximo, con otros juegos abiertos.
  - `tests/render/jl70_secondaryIntegration.test.ts` mide milisegundos: falla a ratos con el equipo cargado y solo pasa.
- **Arranque:** en desarrollo tarda 35–50 s en llegar al menú. Sin investigar.

## 2. Qué se puede hacer ya y qué espera al creador

| Trabajo | Estado | Dónde está el detalle |
|---|---|---|
| Probar el juego y medir rendimiento (WIN-01) | Autorizada | TAREAS, contrato de WIN-01 |
| Hornear texturas en Blender con la 3080 (§3) | Se puede, dentro de las tareas de modelado ya autorizadas; no hace falta instalar nada nuevo | [GUIA_BLENDER_MCP](GUIA_BLENDER_MCP.md) §1b y el método de la versión de juego |
| Estudio de música ACE-Step (AUD-IA-01) | Autorizada (creador, 2026-11-19) | [GUIA_AUDIO_MCP](GUIA_AUDIO_MCP.md) §1, §3 y §8 |
| Rig automático UniRig o SkinTokens (MIT, CUDA) | **Espera al creador.** Es la pregunta 2 de ASSET-FACTORY-01 en ACCIONES_CREADOR | §4 |
| Hunyuan3D 2.x (modelo 3D desde imagen) | **Espera al creador.** Su licencia excluye la UE, el Reino Unido y Corea del Sur | [HERRAMIENTAS_AGENTES](HERRAMIENTAS_AGENTES.md) |
| TripoSR o Stable Fast 3D | Legales pero pobres: solo borradores de silueta u objetos simples. No se instalan sin tarea | ídem |
| TRELLIS o TRELLIS.2 | Descartados (licencia NVIDIA solo para investigación; no caben en 10 GB) | ídem |

Si una tarea necesita algo marcado «Espera al creador», no la improvises: anótalo en ACCIONES_CREADOR y sigue con otra.

## 3. Hornear texturas con la 3080

Hornear en el Mac es lento. En Windows se usa Cycles con OptiX.

1. **Blender:** 5.2, en `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`.
2. **Servidor MCP:** se arranca como dice GUIA_BLENDER_MCP §1b.
3. **Dispositivo de render, una vez:** Preferencias → Sistema → Cycles Render Devices → **OptiX**, con la 3080 marcada. Guarda las preferencias. Por script, antes de hornear:
   ```python
   import bpy
   p = bpy.context.preferences.addons['cycles'].preferences
   p.compute_device_type = 'OPTIX'; p.get_devices()
   for d in p.devices: d.use = (d.type == 'OPTIX')
   bpy.context.scene.cycles.device = 'GPU'
   ```
4. **Método:** el de la «Versión de juego» de GUIA_BLENDER_MCP.
   - Se conserva la malla alta, se reduce y se desenvuelve la baja.
   - Se hornean DIFFUSE (solo color) y NORMAL de alta a baja (*cage* 0,03, rayo máximo 0,08), con imágenes de 2048.
   - No se hornean sombras pintadas como sustituto de la luz.
   - Las imágenes horneadas se guardan como PNG y el material las carga desde el PNG.
5. **Scripts reproducibles:** van con Blender en modo CLI, no por MCP:
   `blender.exe --background --python scripts\blender\<modelo>.py`. Las rutas se escriben relativas a `__file__`, nunca `C:\…` fijas.
6. **Entrega** en `work/<agente>-<tarea>/`:
   - el `.blend` de trabajo;
   - los PNG horneados;
   - una captura del antes y el después;
   - los tiempos de horneado con la 3080.

   Un modelo entregado no es un asset aprobado: entra en `assets/` y `data/` solo con la revisión del creador, y lo integran las sesiones Claude.

## 4. Rig automático (solo si el creador lo autoriza)

Si el creador responde que sí a la pregunta 2 de ASSET-FACTORY-01:

1. **Elección:** UniRig o SkinTokens, uno solo, con licencia MIT. Anota la versión, el commit y el SHA-256 de lo descargado en la bitácora antes de usarlo.
2. **Instalación:** en un entorno aislado (`python -m venv` o conda) fuera del repo, por ejemplo `C:\herramientas\unirig\`. Nada de eso se versiona.
3. **Piloto:** un modelo propio ya entregado (no de terceros).
   - Compara pesos y huesos con el rig hecho a mano o con Rigify.
   - Prueba los cinco clips del juego y mide el tiempo y la VRAM con `nvidia-smi -l 1`.
4. **Herramienta en PROCEDENCIA:** si el resultado entra en el juego, la herramienta va en PROCEDENCIA.md como medio de producción.
5. **Estado:** al terminar, actualiza HERRAMIENTAS_AGENTES (estado 🖥️).

## 5. Modelos locales

- **Qué se considera modelo local aquí:** solo los de §2 (audio, rig y 3D desde imagen), cada uno con su autorización. Corren en la 3080 y sin red: telemetría apagada y acceso de red apagado.
- **Agentes de código:** no usan modelos locales. OMP usa Skynet, y los agentes de código usan sus propios servicios.
- **Lo que sale de una IA:** borrador o base. Pasa por Blender, el contrato de calidad y la revisión del creador, como cualquier asset.

## 6. Reglas que se olvidan en Windows

- **Clean-room:** nada leído de `C:\Program Files (x86)\WildGames\…` ni de `%LOCALAPPDATA%\Ankama\` se carga, copia ni adapta.
- **Assets:** cada asset nuevo, con autor y licencia en PROCEDENCIA.md antes de añadirlo.
- **Commits:**
  - solo tus rutas: `git commit -- <rutas>`;
  - antes de publicar, `git fetch` y revisa `origin/master..master`;
  - nunca `push --force` ni `git add -f`.
- **Finales de línea:** no conviertas los archivos a CRLF. Si Git avisa, usa `git config core.autocrlf false` en este repo.
- **Al entregar:** actualiza la fila de TAREAS, una entrada breve en BITACORA y, si cambió el comportamiento, ESTADO_ACTUAL.
