# Guía: modelar con Blender por MCP

Para el agente que tenga que crear o tocar un modelo 3D del juego. Recoge lo que costó descubrir al hacer las monturas voladoras (2026-11-07). Las reglas generales siguen siendo las de [AGENTS](../AGENTS.md) y la [guía de integración](GUIA_INTEGRACION_ARTE_AUDIO.md).

## 1. Conectar el MCP de Blender

El servidor vigente es `blender-mcp-ultra==3.2.0` del proyecto
[`carlosh7/blender-mcp`](https://github.com/carlosh7/blender-mcp), fijado al
commit `7a1538c432e8382732ade4db65cadb8999918805`. El gateway se lanza con `uvx`
y habla con el addon `blender_mcp_ultra` por `localhost:9876`, con token local.
Expone 248 herramientas tipadas para escena, malla, materiales, rig, animación,
render y exportación. La configuración antigua `mcp-for-blender@2.2.7` es
incompatible con el addon nuevo y no debe quedar activa a la vez.

Las integraciones de assets externos (PolyHaven, Sketchfab, AmbientCG,
Hyper3D), generación remota y proveedores de IA **no se usan** en este
proyecto: violarían el flujo clean-room y el registro previo en
`PROCEDENCIA.md`. Para arte productivo se mantienen los scripts reproducibles
de `scripts/blender/`, el editable final y los validadores del proyecto.

Excepción del creador (2026-11-28, encargo ASSET-FACTORY-01; ver
[00_DECISIONES](diseno/00_DECISIONES.md)): se admiten modelos base CC0 o de
licencia permisiva verificada, descargados a mano con permiso y registrados en
`PROCEDENCIA.md` antes de usarlos, y herramientas de IA **sin conexión**
(generación y rig) ejecutadas por el creador en su PC. Ninguna IA corre dentro
del juego, nada se compra y nada sale de juegos. Detalle en §8.

### 1a. Mac (migrado el 2026-11-16)

| Pieza | Valor en este Mac |
|---|---|
| Blender | 5.2.3 LTS, `/Applications/Blender.app/Contents/MacOS/Blender` |
| uv/uvx | Homebrew (`brew install uv`), `/opt/homebrew/bin/uvx` |
| Servidor | `blender-mcp-ultra==3.2.0`, lanzado de forma aislada por `uvx` |
| Addon | extensión `bl_ext.user_default.blender_mcp_ultra` 3.2.0, activada en `userpref.blend` |
| Codex | `.codex/config.toml`, servidor de proyecto `blender` |
| Claude Code / clientes compatibles | `.mcp.json`, servidor de proyecto `blender` |
| Junie Free | `.junie/mcp/mcp.json` y `~/.junie/mcp/mcp.json`, gateway `--lite` (26 herramientas), `timeout` 120000 |
| OMP / Qwen Flash Next | Dos modos. **Programador** (perfil por defecto, `scripts/mac/omp_programador.sh`): `~/.omp/agent/mcp.json` vacío, sin Blender. **Blender** (perfil `blender`, `scripts/mac/omp_blender.sh`): `~/.omp/profiles/blender/agent/mcp.json` con el catálogo completo. Contexto 180K, salida 16K, compactación al 80 % |

Configuración de los clientes. Las rutas son absolutas porque las apps gráficas no heredan el `PATH` de la terminal:

```sh
claude mcp add -s project blender -- /opt/homebrew/bin/uvx --from blender-mcp-ultra==3.2.0 blender-mcp-server
```

```json
// .mcp.json (Claude y clientes compatibles)
{ "mcpServers": { "blender": { "command": "/opt/homebrew/bin/uvx", "args": ["--from", "blender-mcp-ultra==3.2.0", "blender-mcp-server"] } } }
```

```json
// .junie/mcp/mcp.json
{ "mcpServers": { "blender": { "command": "/opt/homebrew/bin/uvx", "args": ["--from", "blender-mcp-ultra==3.2.0", "blender-mcp", "--lite"], "timeout": 120000 } } }
```

```json
// ~/.omp/agent/mcp.json (OMP modo programador: sin Blender)
{ "mcpServers": {} }

// ~/.omp/profiles/blender/agent/mcp.json (OMP modo Blender: catálogo completo)
{ "mcpServers": { "blender": { "command": "/opt/homebrew/bin/uvx", "args": ["--from", "blender-mcp-ultra==3.2.0", "blender-mcp"] } } }
```

En Junie, las herramientas se llaman `mcp_blender_<herramienta>` (para
`--allowed-tools`); OMP las monta como `mcp__blender_<herramienta>`. Las rutas
actuales son las del Mac de producción; Windows
debe sustituir el `command` por la ruta absoluta de `uvx.exe` en sus archivos
de cliente locales.

Después de cambiar la configuración hay que reiniciar Claude, OMP o Junie. Una sesión abierta no carga servidores nuevos.

- **Uso normal:** abre Blender y el addon arranca el servidor solo. Para comprobarlo: `lsof -nP -iTCP:9876 -sTCP:LISTEN`, y después `scene_get_info`.
- **Si no escucha en 9876** (primera vez, addon desactivado o preferencias perdidas), cierra Blender y ábrelo con el script del repo, que activa el addon, guarda las preferencias y arranca el servidor:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --python scripts/mac/arrancar_blender_mcp.py &
```

  Lanza el ejecutable directamente. Con `open -na Blender --args --python …` el script no se ejecutó en la prueba del 2026-11-09.
- **Reinstalar el addon fijado:** descarga el tarball del commit indicado,
  comprueba SHA-256 `8819f829c8a32034052ae61b80da35a5f6ba8c91e7747365f493425a5504d869`,
  ejecuta su `scripts/build_extension.py` y luego, con Blender cerrado,
  `Blender --background --python scripts/mac/migrar_blender_mcp_ultra.py -- <zip>`.
  No actualices sólo el gateway o sólo el addon.
- **Diagnóstico general del Mac:** `sh scripts/mac/check.sh`.
- **Verificado el 2026-11-16:** gateway 3.2.0 con protocolo MCP
  `2025-06-18` y 248 herramientas; registro del addon en Blender 5.2.3; extensión
  instalada y activada. El catálogo completo ocupa ~20k tokens. Junie Free usa
  el gateway lite porque su cliente admite como máximo 100 herramientas y su
  sesión observada (Qwen3.6-27B-FP8) agotó el contexto al acumular documentos y
  resultados. OMP usa Qwen3.8-Flash-Next en Skynet con 180K de contexto. El 2026-11-17 se
  bajó por error a 8192: los rechazos «8192 tokens» de ese día venían del modelo
  local de LM Studio (gemma), no de Skynet. Medido ese día: Skynet aceptó una
  petición real de 152.569 tokens. La sesión de cliente ya abierta no recarga MCP:
  hay que abrir un chat/proceso nuevo.

### 1c. Perfil por agente

- **Junie Free:** gateway lite, una tarea y un asset por sesión, referencia más
  contrato en el primer mensaje, lecturas por rangos y renders pequeños. Abrir
  una sesión nueva al empezar el asset; no arrastrar el historial de otra tarea.
- **OMP / Qwen Flash Next:** el agente preferido para modelar, por inferencia
  ilimitada. Tiene dos modos, cada uno en su propio perfil de OMP (sesiones e
  historial separados; `models.yml` compartido por enlace):

  | Modo | Lanzador | Blender MCP | Prompt fijo medido |
  |---|---|---|---|
  | Programador | `scripts/mac/omp_programador.sh` o `omp` | Ninguno | ~9.400 tokens |
  | Blender | `scripts/mac/omp_blender.sh` | Catálogo completo (~240 herramientas, esculpido, multires, remesh, bake) | ~17.600 tokens |

  Los dos ignoran el `.mcp.json` del repo y `~/.claude.json`
  (`mcp.enableProjectConfig: false`, `disabledProviders: [claude]`), que
  cargaban Blender completo por duplicado. OMP llama a cada herramienta como
  `xd://mcp__blender_<herramienta>`; no son archivos. Los roles
  main/plan/slow/smol apuntan a `skynet-qwen` por Tailscale: nunca LM Studio ni
  Ollama, para no cargar el Mac del creador. El proveedor `lm-studio` sigue
  declarado en `models.yml` solo para uso manual.

```sh
scripts/mac/omp_blender.sh @/ruta/referencia.png "Modela este asset y cumple el contrato de calidad"
```

El lanzador de Blender piensa en `medium` y añade al prompt la metodología
(hitos, escultura, render comparativo). No impone duración máxima ni debe
envolverse en `timeout`: una entrega compleja puede durar horas. El `timeout`
de 120 s del gateway limita una llamada MCP individual, no la sesión; las
operaciones largas se dividen en hitos guardados y llamadas observables.
- **Claude:** gateway completo y ventana de compactación de 250k. Debe existir
  un solo servidor `blender`; el endpoint global antiguo
  `mcp-for-blender@2.2.7` entra en conflicto con el endpoint de proyecto Ultra.
- **Codex:** gateway completo en `.codex/config.toml`; usar inspección visual y
  renders durante el trabajo, no sólo generar un script y exportar.

Tener 248 herramientas no añade criterio artístico ni convierte una imagen en
geometría. La referencia aporta silueta, proporciones, materiales y detalle
visible; con una sola vista, los lados ocultos son inferencias. Una hoja con
frente, perfil, trasera y piezas separadas reduce mucho esa ambigüedad.

### 1b. Windows

Blender 5.2 está en `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`.
Instala el mismo zip fijado como extensión `blender_mcp_ultra`; escucha sólo en
localhost:9876 y comparte el token local con el gateway.

- **Síntoma:** una herramienta responde que no puede conectar con Blender.
- **Causa habitual:** Blender está abierto, pero el servidor del addon no arrancó. Compruébalo en PowerShell: si `Get-NetTCPConnection -LocalPort 9876` no devuelve nada, el servidor no está escuchando.
- **Arreglo, sin pedírselo al creador:** abre una instancia de Blender con un script que active el addon, guarde las preferencias y arranque el servidor:

```python
# arrancar_mcp.py (en tu carpeta temporal, no en el repo)
import bpy, addon_utils
addon_utils.enable('bl_ext.user_default.blender_mcp_ultra', default_set=True, persistent=True)
bpy.ops.wm.save_userpref()
def go():
    import importlib
    addon = importlib.import_module('bl_ext.user_default.blender_mcp_ultra')
    addon._axsock.start_socket_server()
bpy.app.timers.register(go, first_interval=2.0)
```

Lánzalo con `blender.exe --python arrancar_mcp.py`, en segundo plano. Desde el 2026-11-07 el addon queda activado y con arranque automático, así que normalmente basta con abrir Blender.

- **Arreglo manual:** Preferences → Add-ons → `blender-mcp-ultra` → Save Preferences. Después, en la vista 3D, pulsa N → pestaña MCP → Start Server.

## 2. Reglas para trabajar en el Blender abierto

- **Nunca llames a `bpy.ops.wm.read_factory_settings` ni a `fg.reset()` por MCP.** Descargan los addons y tumban el servidor. Usa `fg.fresh_scene('Nombre')`, que en Blender con ventana solo vacía su propia escena.
- **Los scripts reproducibles se ejecutan con Blender CLI, no por MCP Ultra.**
  `execute_blender_code` bloquea deliberadamente `exec`, `compile`, `open`,
  `pathlib`, `os` y `sys`; por tanto no puede cargar un archivo del repo. Usa:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/diostede.py
```

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --python scripts/blender/diostede.py
```
- **MCP se usa para inspección y retoque tipado:** `scene_get_info`,
  `scene_query`, `io_import_gltf` mediante `tool_execute`, materiales, cámara,
  luces y render. Junie, en modo lite, descubre el resto del catálogo con `tools_search`.
- **Limpia los datos huérfanos al repetir.** Si no, Blender renombra las mallas a `.001` y se exportan con ese nombre. `diostede.py` borra al empezar sus colecciones, mallas, materiales y acciones `DIOS_`/`montura_`.
- **Guarda el `.blend` con `save_as_mainfile(..., copy=True)`.** Sin `copy`, la sesión del creador pasaría a ser ese archivo.
- **Revisa visualmente siempre.** Usa `inspect_view`/`render_preview` por MCP y
  `scripts/blender/revisar.py` o los revisores específicos para láminas y clips.
  Un número verde no sustituye a mirar.

## 3. Pipeline de un modelo

### Contrato de calidad visual (obligatorio)

No se acepta como modelo detallado una composición de primitivas con materiales
planos, aunque exporte y pase el validador. Antes de modelar, el agente debe
extraer de la referencia una tabla breve de proporciones, silueta, materiales,
capas, detalles primarios/secundarios y vistas que faltan. Después trabaja en
estas pasadas, guardando captura o render en `work/<agente>-<tarea>/`:

1. **Referencia y cámaras:** cargar la imagen sólo como referencia de trabajo,
   fijar escala, suelo y cámaras equivalentes. Para un personaje u objeto
   asimétrico, pedir o construir vistas adicionales antes del detalle fino.
2. **Blockout:** resolver volumen y silueta desde frente, perfil y tres cuartos.
   No avanzar mientras la comparación de contorno falle.
3. **Forma primaria y secundaria:** usar topología editable, curvas, booleanos,
   bevel, subdivision, shrinkwrap, multires o voxel remesh según corresponda.
   La escultura sirve para planos, pliegues, desgaste y transiciones; no para
   esconder proporciones incorrectas.
4. **Detalle:** separar piezas reales cuando cambie el material o la lectura de
   silueta. El microdetalle repetitivo va a normal/height/roughness; no se llena
   el GLB de geometría que no cambia la forma a la distancia de juego.
5. **Retopología y UV:** conservar un high-poly de trabajo cuando haya bake;
   producir una malla de juego limpia, UV sin solapes accidentales y texel
   density coherente. Revisar normales, tangentes y escala aplicada.
6. **PBR:** base color, roughness, metallic y normal deben explicar materiales
   distintos bajo luz neutra. No hornear sombras pintadas como sustituto de
   volumen. Para metal antiguo, combinar variación de rugosidad, golpes y pátina
   localizada, no sólo color dorado.
7. **Comparación:** renderizar al menos frente, perfil, tres cuartos y una vista
   de detalle con iluminación neutra. Comparar referencia y render lado a lado;
   anotar las tres diferencias más visibles y corregirlas. Repetir al menos dos
   ciclos después del blockout.
8. **Entrega:** ejecutar validador, abrir el GLB exportado, comprobarlo dentro
   del juego y documentar límites reales. Un export correcto no sustituye la
   aprobación visual.

### Telas, capas y piezas que se mueven (creador, 2026-11-23)

Todo lo que cuelga (capas, faldas, pañuelos, cintas, pelo largo, colas, flecos) se
anima con huesos propios, sin simulación de tela. La simulación completa atraviesa
el cuerpo en cuanto el personaje se mueve y explota con cualquier temblor.

1. **Concepto en dos vistas** (frente y perfil) fijado antes de modelar.
2. **Modelado por piezas:** cuerpo, ropa, capa y accesorios separados. Cada pieza
   que se mueve sola es su propia malla o su propio grupo de vértices.
3. **Texturas pintadas a mano** en la estética del juego (anime pulido,
   escalones suaves). Nada de PBR genérico que rompa el estilo.
4. **Cadena de huesos independiente** para cada tela, de 3 a 6 huesos de la
   raíz a la punta. La raíz va emparentada al hueso del cuerpo que la sostiene
   (hombros, cadera, cabeza).
5. **Medio tiempo de retraso:** cada hueso de la cadena repite el giro del
   cuerpo con un desfase que crece hacia la punta (en idle y walk, alrededor de
   medio paso en la punta). Ese desfase da peso e inercia. Se hornea en cada clip.
6. **Sin atravesar el cuerpo:** se revisa cada clip de perfil y de espaldas. Si
   la tela entra en el cuerpo, se corrige el giro del hueso o el peso del vértice,
   nunca se añade física.
7. **Pulido antes de entregar:** un personaje se entrega acabado y en la
   estética del juego, con láminas de frente, perfil, espaldas y un bucle de
   idle y walk en `work/<agente>-<tarea>/`.

En piezas de relieve como monedas, el flujo preferido es un disco o polígono
base con canto real, relieve high-poly (curvas/malla o displacement controlado),
bake a normal/height para el modelo de juego y material metálico con rugosidad
variable. En criaturas, empezar por masas anatómicas y silueta, luego remesh o
multires, retopología, UV y bake; las plumas, pelo o placas se agrupan por capas
y lectura, no como conos repetidos sin dirección.

| Paso | Dónde |
|---|---|
| Script reproducible, geometría por código | `scripts/blender/<modelo>.py` (ayudas en `fg.py` y `fg_rig.py`) |
| Exportación GLB con clips en pistas NLA | `fg.export()` → `assets/models/<modelo>.glb` |
| Archivo editable | `arte/blender/<modelo>.blend` |
| Pruebas, láminas, vídeos, variantes y reportes del agente | `work/<agente>-<tarea>/` (ignorado; nunca `arte/omp-*`) |
| Validador sin interfaz | `scripts/blender/validar_<modelo>.py` |
| Foto rápida de un GLB | `scripts/blender/revisar.py -- <glb> <png>` |
| Registro obligatorio antes de añadirlo | `PROCEDENCIA.md` (si falta, `tests/data/assets.test.ts` falla) |

- **Ejes:** el modelo mira a −Y, con +Z arriba y los pies en z=0. Babylon lo recibe mirando a +Z y `MountView`/`characterModel` lo giran.
- **Animación:** cada modelo lleva sus clips dentro del GLB (memoria del proyecto). Usa una acción por clip y una pista NLA por acción (`fg.to_tracks`).
- **Antes de seguir una referencia, busca su origen:** `grep -ri dofus docs/REPARTO_CODEX.md docs/TAREAS.md`. Si una lámina copia una criatura de otro juego, la regla clean-room manda: idea general sí; nombre, silueta, paleta y detalles, no. Pararse y avisar al creador antes de modelar. Las láminas que el creador generó y aprobó como diseño propio (por ejemplo la «Falcopama», creador 2026-11-17) se modelan fieles a la lámina.
- **Referencias:** las láminas de `reference_assets/` solo se miran. No se cargan, no se recortan y no se copian (AGENTS, regla 2). Las texturas del creador recortadas en `assets/textures/personajes/` sí se pueden usar, y ya están registradas.
- **Desglose modular:** si la lámina trae un «desglose modular», modela pieza por pieza siguiéndolo, y compara proporciones con las vistas antes que con la ilustración principal.

## 4. Probar en el juego

- **Pruebas sin ventana:** `npx tsc --noEmit` y `npx vitest run`. Un objeto nuevo necesita una fuente (botín, tienda, misión…) o una exención de desarrollo (`DEV_ONLY_ITEM_IDS`), además de su texto en `data/i18n/en.content.json`.
- **Prueba visual:** usa el panel del navegador con Vite. Cuando otros agentes editan el repo, Vite recarga la página y corta las pruebas a mitad. Arranca entonces un servidor sin recarga, con un archivo de configuración en `work/` (ignorado):

```ts
// work/<tarea>/vite.estatico.config.ts
import base from '../../vite.config';
export default { ...base, server: { port: 5199, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } };
```

  Añade una entrada temporal en `.claude/launch.json` y quítala al terminar. Si el panel está oculto, los FPS no sirven como medida.
- **Desde la consola:** `__game.world`, `__game.session` y `__game.view.scene` dan acceso a todo. Para comprobar clips de una sola vez, escucha `onAnimationGroupPlayObservable` en vez de muestrear.
- **Nombres de personaje:** letras, números, espacios, apóstrofo o guion (2–16 caracteres). Los símbolos, como «@», hacen que «Empezar» no haga nada.

## 5. Monturas con variantes: el Diostedé

El Diostedé es un tucán montable con diseño propio. Sirve de plantilla para la próxima montura con variantes, como la «Falcopama» (lámina generada por el creador con ChatGPT; el creador confirmó el 2026-11-17 que es diseño propio y autorizó modelarla fiel a su desglose modular).

- **Archivos:** `scripts/blender/diostede.py` (con `-- --capturas` también renderiza las láminas en `work/diostede/`), `scripts/blender/capturas_montura.py` (genérico), `scripts/blender/validar_diostede.py`, `assets/models/diostede.glb` y `arte/blender/diostede.blend`. Capturas de revisión en `work/capturas/diostede/`.
- **Piezas:** `body`, `head` (con el pico), `crest` (remolino), `wing_L`, `wing_R`, `tail`, `leg_L`, `leg_R`, `saddle` (manta en capas con borde en zigzag), `reins` y `accessories` (bolsas laterales). Los anclajes son `mount_seat` y `rider_root`, colgados del hueso `hips`.
- **Clips:** `idle_ground`, `walk`, `run`, `takeoff`, `fly_idle`, `fly_forward` y `land`. `src/render/mountView.ts` elige paso o carrera según la velocidad, y reproduce el despegue y el aterrizaje una sola vez en el cambio suelo↔aire. También acepta los nombres de la arpía (`Reposo`, `Trotar`, `Volar`, `Planear`).
- **Jinete:** sube a la altura animada de `rider_root` y va con la pose `ride`, sin animación de caminar.
- **Colores:** cualquier modelo con materiales `montura_<region>` y una paleta `data/art/<modelo>_variantes.json` se tiñe sin tocar código. El render y la interfaz encuentran la paleta por el nombre del modelo.
- **Añadir una variante:** añádela a la paleta y al array `mount.variants` del objeto en `data/rpg/items.json`.
- **Cambiar apariencia:** botón del menú contextual del objeto en el inventario (`src/ui/menus/itemContextMenu.ts`). Guarda `ItemInstance.look` mediante `GameSession.setItemLook` y se conserva en la partida.
- **Disponibilidad:** de momento solo en desarrollo. `npm run dev` deja `mount_dev_diostede` en la mochila (`src/rpg/devMount.ts`). Venderlo o soltarlo como botín necesita una decisión de contenido y balance que no se ha tomado.

## 6. Entregas aisladas del agente local OMP

OMP puede usar el mismo MCP, pero sus entregas de arte empiezan aisladas en
`work/omp-<tarea>/`: script reproducible, `.blend`, `.glb`, captura y reporte.
No toca `src/`, `data/`, documentación activa ni Git. El coordinador revisa la
captura y el contrato, copia sólo lo aceptado a las rutas del paso 3, regenera
el GLB desde el script y ejecuta el validador antes de integrarlo.

Primer caso aceptado: `naturaleza_suelo`. El catálogo final está en
`assets/models/naturaleza_suelo.glb`; se reproduce con
`scripts/blender/naturaleza_suelo.py` y se acredita con
`scripts/blender/validar_naturaleza_suelo.py`. Contiene 18 nodos con origen en
el centro de su huella y apoyo en Z=0; el total validado es de 1.320 triángulos.
Los nombres son contrato de datos: no renombrarlos sin migrar
`data/vegetation.json` y sus pruebas.

## 7. Esculpido orgánico sin interfaz (método de MOD-01, águila arpía)

Método con el que Claude pasó de modelos de bloques a una criatura esculpida. Los scripts de trabajo están en `work/claude-mod01/`: `arpia_gigante.py` (alta), `render_lamina.py` (lámina) y `bake_juego.py` (versión de juego). Pasan a `scripts/blender/` cuando el creador apruebe el modelo. Úsalos como plantilla para otras criaturas.

**Ejecución.** Siempre sin interfaz, sin tocar la escena viva del MCP:
`/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python <script> -- --render`. Lanza en segundo plano lo que tarde (un render Cycles de cinco vistas tarda varios minutos) y no lances duplicados.

**Orden de trabajo** (el de una escultora, no el de un modelador de cajas):
1. **Referencias reales primero.** Busca fotos y medidas del animal y anota los 5–6 rasgos que lo identifican. En la arpía: penacho doble, disco facial gris, banda negra en el pecho, vientre blanco, «pantalones» barrados, tarsos amarillos muy gruesos y cola con tres bandas. Si un rasgo falta, el modelo se lee como otro animal.
2. **Masas con metaballs.** Cada volumen es un elipsoide o una cápsula (`Meta.ell/cap/ball`). Los metaballs se funden solos, sin costuras. Dos detalles:
   - Multiplica el radio por **1,19**: con umbral 0,6 y rigidez 2, la isosuperficie queda así cerca del radio pedido.
   - Bloquea de grande a pequeño: tórax, vientre, rabadilla, cuello corto, cabeza y muslos.
3. **Malla limpia.** Convierte a malla, aplica un remallado por vóxeles de 0,010 m y unas pasadas de suavizado Laplaciano. Ya hay una superficie orgánica continua.
4. **Relieve procedural** (sin pincel). Desplaza los vértices por su normal con un campo calculado en numpy (`scallop_field`): filas de plumas en escama solapadas, borde curvo y surco del raquis. Escala la pluma a la zona: pequeña en la cabeza, grande en el dorso.
5. **Color por vértice** (atributo FLOAT_COLOR `Col`) con máscaras suaves (`smoothstep`) por altura, normal y distancia. Limita cada máscara por zona: la de la cabeza va con `z > 2.02` porque, sin ese corte, tapaba la banda del pecho.
6. **Piezas finas como tubos con sección** (`loft`): plumas sueltas (perfil `vane`, con raquis), pico ganchudo, garras y penacho. Las plumas grandes **no** se esculpen en la masa: son piezas aparte que se solapan.
7. **Ojos anime.** Un shader procedural con iris en rampa, pupila y dos brillos emisivos. Al hornear, los brillos se mezclan en el color base para que sobrevivan.
8. **Silla que abraza el cuerpo.** Lanza rayos con BVH desde arriba sobre la malla (`conform_patch`) y súbela 2 cm. *Shrinkwrap* falló aquí: dejaba una tira vertical en el cuello y el asiento flotaba. Limita la altura (`zmax`) para no subir al cuello.
9. **Lámina de revisión.** Cinco vistas (frente, ¾, perfil, detalle de la cabeza y dorso) con un humano de 1,7 m como escala, Cycles con 64 muestras y eliminación de ruido. **Mira cada vista**: los errores solo se ven ahí.
10. **Versión de juego.** Duplica cada pieza y redúcela con Decimate, con una proporción por pieza (cuerpo 0,028; plumas 0,45…). Después une las piezas, desenvuelve con `smart_project` y hornea DIFFUSE (solo color) y NORMAL de alta a baja (*cage* 0,03, rayo máximo 0,08), con imágenes de 2048. Exporta el GLB. Objetivo de una montura: 18 000 triángulos como máximo.

**Errores que ya se cometieron y cómo se corrigieron:**
- *Parecía una gallina*: el cuello era una salchicha larga y el relieve formaba anillos. Se corrigió con un tórax masivo, un cuello corto y ancho y escamas curvas solapadas.
- *Parecía una cacatúa*: tenía la cabeza blanca y el penacho vertical. Se corrigió con la cabeza gris y el penacho barrido hacia atrás.
- *Plumas de canto en cámara*: el vector `up` del `loft` debe apuntar hacia fuera del ala (`(s, 0, 0.25)`).
- *Cola como una hoja lisa con una espina*:
  - con 12 secciones, las bandas no se ven; con 28 sí;
  - la pluma de cola es una pala, más ancha hacia la punta, y su punta debe ser roma (`w[-1]` > 0);
  - el abanico se abre inclinando `up` según la posición, con la pluma central encima.
- *Primarias que tapan la cola*: en un ala plegada, las primarias llegan a unos ⅔ de la cola.
- *«Muy flaca, alas pequeñas»* (creador): para que una montura imponga, ensancha el tórax, sube la muñeca del ala por encima del lomo y engorda muslos y tarsos.

**Rig y clips** (`scripts/blender/aguila_arpia/rig_arpia.py`):
- **Pesos.** Cada pieza pesa solo a sus huesos candidatos, por distancia inversa a los segmentos de hueso (`1/(d+0.04)^6`), normalizados, con los pesos menores de 0,03 a cero. El pico, los ojos y la mandíbula van enteros a `head`; cada primaria va a su propio hueso. Sin esto, el ala arrastraba el lomo.
- **Abrir un ala esculpida plegada.** Es una rotación rígida desde el hombro, con `slerp` por apertura. El lado derecho es la matriz del izquierdo reflejada (`S @ M @ S`). Las primarias llevan un hueso cada una para abrirse en abanico; sin él, el ala abierta parecía una tabla.
- **Apoyo.** Tras animar, `plant()` evalúa la malla con piel y mueve la raíz para que lo más bajo toque z = 0. En los clips de suelo se aplica a todos los fotogramas; en el despegue y el aterrizaje, a los de suelo, y al resto solo «hacia arriba», para que nunca atraviese el suelo. El validador mide la z mínima por clip.
- **Claves.** `key()` convierte rotaciones del espacio de la armadura al del hueso (`rest⁻¹ @ r @ rest`).
- **Datos.** Las imágenes horneadas se cargan desde el PNG: en el `.blend` de piezas quedaban sin usuarios y desaparecían.

## 8. Fábrica de assets (ASSET-FACTORY-01)

Pasos reproducibles para auditar, revisar, limpiar, reducir y validar cualquier modelo. Todo corre en el Mac sin interfaz:

```bash
python3 -I scripts/art/auditar_glb.py assets --json work/<agente>-<tarea>/auditoria.json --md work/<agente>-<tarea>/auditoria.md
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup --python scripts/blender/fabrica.py -- laminas <modelo.glb> work/<agente>-<tarea>/laminas/<id> [--ref retrato.png] [--nodo obj_x]
$B -b --factory-startup --python scripts/blender/fabrica.py -- limpiar <entrada> <salida.glb>
$B -b --factory-startup --python scripts/blender/fabrica.py -- lod <entrada> <carpeta> --ratios 0.5,0.25
$B -b --factory-startup --python scripts/blender/fabrica.py -- validar <modelo.glb> --familia criatura
```

- **`auditar_glb.py`**: sin dependencias. Por GLB cuenta triángulos, primitivas, materiales, tamaño de texturas, huesos, clips y peso, y qué entradas de `data/assets.json` lo usan.
- **`laminas`**: frente, perfil, espalda, tres cuartos y primer plano de la cabeza en la pose de reposo, con la referencia de cara a la izquierda si se pasa `--ref`. Es la revisión de fidelidad facial: el retrato debe estar aprobado por el creador.
- **`limpiar`** y **`lod`**: nunca sobrescriben la entrada. Lo que producen es candidato, no sustituye al original hasta que el creador lo vea.
- **`validar`**: compara con los presupuestos por familia de `data/art/fabrica.json` (`PROPUESTA`) y sale con código 1 si alguno se pasa.

**Medir en el juego**: `electron . --bench=humans --asset=<id de assets.json> --counts=1,10,25,50,100` imprime una línea `BENCH` con FPS y draw calls por ronda. Con 100 entidades pesan más los draw calls por entidad que los triángulos.

**Límite conocido**: el teñido por paleta va por nombre de material (`gltfCharacter.applyPalette`): skin, cloth, trim, hair, gear, brillo_*. Un atlas de materiales rompería las variantes. Bajar a 1–2 draw calls por entidad pide una tarea de render aparte (PAL-ATLAS, propuesta).

**Herramientas de IA estudiadas** (2026-11-28; comparativa y fuentes en `work/claude-assetfactory01/HERRAMIENTAS.md`):
- *Descartadas*: TRELLIS y TRELLIS.2 (dependencias NVIDIA solo para investigación, 16–24 GB de VRAM).
- *Pendiente del creador*: Hunyuan3D 2.x. Su licencia excluye la UE, el Reino Unido y Corea del Sur.
- *Legales pero pobres para personajes*: TripoSR (MIT) y Stable Fast 3D (comunitaria de Stability).
- *Rig automático*: UniRig y SkinTokens (MIT, CUDA), solo en el PC de Windows.
- Rig propio y Rigify siguen siendo el camino en el Mac.
