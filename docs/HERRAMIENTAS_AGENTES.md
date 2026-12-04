# Herramientas de los agentes: qué hay y qué usar

Inventario comprobado en el Mac el 2026-12-03 (Claude A, a petición del creador). Sirve para elegir herramienta según el encargo. Las reglas siguen siendo las de [AGENTS](../AGENTS.md): todo asset que entre al juego se registra antes en `PROCEDENCIA.md`, y nada de `work/` ni de herramientas de terceros se empaqueta.

Leyenda de estado: **✅ listo** en el Mac · **⏸️ instalado pero sin servidor** · **🖥️ solo en el PC con Windows** · **❓ instalado sin evaluar** · **⛔ descartado**.

## 1. Qué usar según lo que te pidan

| Encargo | Herramienta | Estado | Notas |
|---|---|---|---|
| Código, pruebas, refactors | Repositorio + `npm test`, `npm run typecheck` | ✅ | Ver AGENTS «Validación antes de commit» |
| Modelar, esculpir, materiales, rig, exportar | Blender 5.2.3 + **blender-mcp-ultra 3.2.0** (MCP) | ✅ | Abrir Blender y el addon. Contrato de calidad en [GUIA_BLENDER_MCP](GUIA_BLENDER_MCP.md) |
| Blender sin interfaz (auditar, láminas, LOD, validar) | `scripts/blender/fabrica.py` y `scripts/art/auditar_glb.py` | ✅ | `B=/Applications/Blender.app/Contents/MacOS/Blender` (no hay `blender` en el PATH). Órdenes en GUIA_BLENDER_MCP §8 |
| Rig de humanoides y cuadrúpedos | Rig propio `scripts/blender/fg_rig.py` y Rigify | ✅ | Es el camino en el Mac. Para una malla generada de una pieza: esqueleto y clips del original con pesos por calor de Blender (`work/claude-assetfactory02/pipeline/refinar.py --pesos auto`; 0 vértices sin peso en las pruebas) |
| **Rig automático de esqueletos raros** (insectos, serpientes, aves) | **UniRig** / **SkinTokens** (VAST, MIT) | 🖥️ **no instalado** | Necesitan CUDA de más de 8 GB: no corren en el Mac (M5, sin CUDA). Esperan a que el PC esté en Tailscale y a la respuesta del creador (ACCIONES_CREADOR, «Fábrica de assets», punto 2) |
| Modelo 3D desde imagen | TripoSR (MIT), Stable Fast 3D | 🖥️ no instalados | Legales pero pobres para personajes: solo borrador de silueta u objetos simples |
| Modelo 3D desde imagen, mejor calidad | Hunyuan3D 2.x | 🖥️ pendiente del creador | Licencia con exclusión territorial (UE, Reino Unido, Corea del Sur) |
| Modelo 3D desde imagen | TRELLIS / TRELLIS.2 | ⛔ | Dependencias NVIDIA solo para investigación; no cabe en la 3080 |
| **Modelo 3D desde imagen en el Mac** (ASSET-FACTORY-02) | **pixal3d.cpp** (raven38, MIT; C++/GGML con Metal) + pesos **Pixal3D** una vista (MIT, 7,6 GB, sha256 comprobadas) | ✅ prueba, sin asset aprobado | En `work/claude-assetfactory02/` (ignorado por Git), con su `PIPELINE.md`. Falcolomba: 1 017 s y 6,05 GB de pico en el M5; refinada en Blender pasa `fabrica.py validar --familia montura`. Copia los defectos de la imagen de entrada: solo sirve con una referencia buena aprobada. El rig original solo encaja si la pose de reposo coincide (`pruebas.md`) |
| Modelo 3D desde imagen en el Mac | TRELLIS.2 (pesos GGUF q8) con pixal3d.cpp | ⛔ | Probado el 2026-12-03: una vista y multivista dan una tarjeta plana con el fondo |
| Bases de personaje y animación | Quaternius CC0 (Universal Base Characters, Universal Animation Library 1 y 2, Modular Character Outfits Fantasy, animales) | ✅ | Copias en `work/claude-cc0/descargas/`; filas en `PROCEDENCIA.md` |
| Texturas y HDRI | Poly Haven, ambientCG (CC0) | sin descargar | Pedir permiso de descarga (archivo, página y tamaño) |
| Captura de movimiento, retarget o generación con IA dentro de Blender | **Higgsfield** 1.5.61 (extensión de Blender, GPL-3.0) | ❓ | Instalado en `~/Library/Application Support/Blender/5.2/extensions/user_default/higgsfield_blender`. Funciona con la nube de Higgsfield y una cuenta. No usar para assets del juego hasta que el creador revise los términos de uso de lo que genera |
| Iconos | `scripts/art/render_*_icons.py`, `validar_*`, `revisar_*` | ✅ | Blender sin interfaz |
| Imágenes 2D (retratos, portada, fondos) | Codex (generación de imágenes de la app) | ✅ | Ver [REPARTO_CODEX](REPARTO_CODEX.md) |
| **Música orquestal desde cero** | mido / music21 → **sfizz_render 1.2.3** + **VSCO 2 CE** (CC0) → **pedalboard** + salas propias → pyloudnorm | ✅ | `work/recursos-audio/` (licencias en su `LICENCIAS.md`); venv en `work/claude-aud-libre/.venv`. `sfizz_render` está en `work/recursos-audio/bin/`, no en el PATH (x86_64, con Rosetta) |
| Música con IA (texto a música, repintado, stems) | **ACE-Step Studio 4.0.1** / ACE-Step 1.5 (MIT), por MCP `acestep` en `127.0.0.1:8792` | 🖥️ ⏸️ | Va en el PC con la 3080 por túnel SSH. El túnel y el PC no responden hoy; el piloto AUD-IA-01 sigue sin hacer. Ver [GUIA_AUDIO_MCP](GUIA_AUDIO_MCP.md) |
| Música y ambiente sintéticos de respaldo | `scripts/audio/render_original_music.py` y `render_original_ambience.py` | ✅ | Deterministas, sin muestras |
| Validar audio | `scripts/audio/validar_audio_generado.py`, `validar_musica_original.py` | ✅ | |
| Posproceso de audio | FFmpeg (Homebrew) | ✅ | sox y fluidsynth **no** están instalados; no hacen falta |
| Sintetizador | Surge XT 1.3.4 (GPL-3.0) | sin instalar | El instalador pide la contraseña del Mac: lo instala el creador (`brew install --cask surge-xt`) |
| QA visual en Electron | `scripts/qaElectron.mjs`, `scripts/qa-manual/` | ✅ | [HERRAMIENTAS_QA](HERRAMIENTAS_QA.md) |
| Medir balance | `npm run balance:v3`, `balance:fiel`, bot de `scripts/balance/bot.ts` | ✅ | |
| Medir la rebanada 1–10 | `npm run rebanada:medir` (REB-05) | en curso | |

## 2. Agentes: modelo, MCP y skills

| Agente | Modelo y esfuerzo | MCP | Skills y extras | Estado |
|---|---|---|---|---|
| **Claude** (coordinador) | Opus 5.5 | blender (`.mcp.json`: `uvx blender-mcp-ultra==3.2.0 blender-mcp-server`), navegador integrado, terminal | mattpocock-skills (diagnóstico, TDD, revisión, diseño de módulos, investigación), frontend-design | ✅ |
| **Junie** (CLI 26.11.3) | `junie-lite` (por debajo, `gpt-6-luna`); gratis e ilimitado hasta el 2026-12-31 | blender `--lite` (`.junie/mcp/mcp.json`) | Planes en `.junie/plans/` (no versionados); bucle `scripts/mac/junie_continuo.sh` | ✅. Ver §3 |
| **OMP programador** | Skynet `Qwen3.8-Flash-Next`, contexto 180K, razonamiento `low` | ninguno | Agentes reviewer, scout, security-reviewer, sonic y task; skills de mattpocock | ⏸️ Skynet no responde desde el Mac (2026-12-03) |
| **OMP Blender** | igual | blender-mcp-ultra 3.2.0 (perfil `blender`) | igual | ⏸️ igual |
| **OMP Audio** | igual | `acestep` por HTTP (perfil `audio`) | igual | ⏸️ Skynet y el PC caídos |
| **Codex** (app) | **GPT-6.2** (creador, 2026-12-04). `~/.codex/config.toml` aún dice `gpt-5.6-sol` y los registros muestran también `gpt-6.1-sol`: el modelo se elige en la app | node_repl, computer-use; blender por `.codex/config.toml` del repo (timeouts de 120 s) | Plugins: documentos, hojas de cálculo, presentaciones, PDF, visualize, navegador | ✅. No hay `codex` en el PATH |
| **Repo** | — | — | `.agents/skills/`: codebase-design, domain-modeling, improve-codebase-architecture, setup-matt-pocock-skills, to-spec, to-tickets | ✅ |

Addons de Blender 5.2 instalados: «MCP for Blender» 1.8 (`blender_mcp.py`, antiguo), **blender-mcp-ultra 3.2.0** (el que usan los MCP) y Higgsfield 1.5.61.

## 3. Junie: razonamiento sin salir del plan gratuito

- `junie list-models` ofrece para `junie-lite` un único esfuerzo: **`high`**, que además es su valor por defecto.
- `~/.junie/settings.json` tiene `"effortPerModel": "{\"junie-lite\":\"none\"}"`. «none» no es un valor válido para `junie-lite`. En los logs, el esfuerzo sale casi siempre `null` y a veces `high`: no se sabe qué aplica el servidor.
- **Cómo forzar que piense** sin cambiar de modelo:
  - En el bucle: `MODELO=junie-lite ESFUERZO=high scripts/mac/junie_continuo.sh` (el script ya pasa `--model` y `--effort`).
  - O, una vez para todas las sesiones, cambiar en `settings.json` `none` por `high`.
- Otras palancas gratuitas: `--plan` (modo plan interactivo) y `--goal` (modo orquestado paso a paso) para tareas largas, y `subagentsMode: Auto` (ya activo).
- Cualquier otro modelo de la lista (Claude, GPT, Gemini o Grok) consume créditos de pago: no se usa sin decisión del creador.

## 4. Lo que falta para tener todo

1. **PC con Windows en Tailscale.** Hoy solo aparece el Mac. Sin el PC no hay UniRig, SkinTokens, TripoSR, Hunyuan3D ni ACE-Step.
2. **Skynet**: no responde. OMP está parado hasta que vuelva.
3. **Decisión del creador** sobre UniRig/SkinTokens y Hunyuan3D (ACCIONES_CREADOR) y sobre Higgsfield.
4. **Surge XT**: lo instala el creador si se quiere.
5. Retirar el addon antiguo `blender_mcp.py` si no lo usa nadie, para que no compita con ultra (decisión del creador).

## 5. Directorio de sesiones de Claude (quién pule qué)

Creador, 2026-12-03: cada encargo de pulido va a la sesión que ya tiene el contexto de su especialidad, no a una sesión nueva que tenga que releerlo todo. Las sesiones viven en la app de escritorio (pestaña Code) con el prefijo «FG ·».

| Especialidad | Sesión | Qué le llega |
|---|---|---|
| Audio | «FG · Audio: música, efectos y pasos» (`local_7fb90bdc`) | Música, ambiente, efectos, pasos, mezcla. Cadena de §1 (sfizz + VSCO 2 CE + pedalboard) |
| Modelado 3D | «FG · Modelado 3D: Blender y generación» (`local_773dba16`) | Modelos, rig, materiales, pixal3d.cpp, iconos |
| VFX | «FG · VFX y audio reactivo» (`local_6c6199c5`) | Efectos visuales, partículas, análisis de audio solo visual |
| Interfaz | «FG · Interfaz: ventanas y menús» (`local_78bb5f61`) | Ventanas, menús, HUD, diálogos |
| Rebanada y sistemas | «FG · Rebanada, sistemas y herramientas» (`local_eecab126`) | Rebanada 1–10, medidor, sistemas RPG, inventario de herramientas |
| Imágenes 2D y referencias | **Codex** (app, cola `work/prompts-noche/COLA_CODEX.md`) | Láminas de referencia para modelar (criaturas, caras, peinados), conceptos de lugares, pantallas de carga, retratos e iconos. También auditorías independientes de código |
| Coordinación | «FG · Coordinador: dirección y tablero» (`local_9928dce0`) | `TAREAS.md`, revisión de entregas, publicar en master |

- Quien recibe una orden de otra especialidad la reenvía a su sesión en vez de hacerla.
- **Antes de modelar** una criatura o una cara, Codex dibuja la lámina de referencia, el creador la aprueba y Modelado 3D trabaja sobre ella. pixal3d.cpp copia los defectos de la imagen, así que sin referencia aprobada no hay modelo.
- Junie, Codex y OMP siguen con sus colas de `work/prompts-noche/`.
- Cada sesión hace commit solo de sus rutas (`git commit -- <rutas>`). No toca archivos de otra especialidad sin acordarlo.
