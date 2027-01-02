# Registro de procedencia

Cada asset, dependencia con licencia relevante o texto de terceros se anota aquí
**antes** de añadirlo. Nada de FATE, DOFUS Retro o DOFUS 3 puede aparecer.

| Fecha | Archivo / paquete | Origen | Autor | Licencia | Notas |
|---|---|---|---|---|---|
| 2027-01-01 | `assets/models/arena_roca_chame.glb`, `arte/blender/arena_roca_chame.blend`, `assets/models/arena_retablo_espeja.glb`, `arte/blender/arena_retablo_espeja.blend`, `assets/models/arena_altar_baru.glb`, `arte/blender/arena_altar_baru.blend`, `assets/models/arena_nido_darien.glb`, `arte/blender/arena_nido_darien.blend` | CDX-ARENA-01: piezas de fondo de las salas de Chame, La Espeja, Barú y Darién. Entrega en `work/codex-cdx-arena-01/guardianes-cripta/` | FrankmanGames y Codex | Propia del proyecto | Integradas por Claude el 2027-01-01 (creador: «ve integrando lo que deja codex»); aspecto por aprobar por el creador |
| 2026-12-30 | `assets/art/carga/escenas/pedestal.webp`, `assets/art/carga/escenas/cristal.webp`, `assets/art/carga/escenas/rosa.webp` | Render por capas en Blender del modelo propio `assets/models/piedra_viaje.glb` (pedestal y cristal, `work/codex-identidad-carga/cinematicas/piedra.py`) e insignia propia de la rosa de los vientos (`work/codex-identidad-carga/insignias.blend`); convertidos a WebP con `cwebp` | FrankmanGames + Codex | Propia del proyecto | Escenas de carga Piedra Pintada y Carta de los Dos Mares, y marca de las seis pantallas. Pantallas aprobadas por el creador el 2026-12-30; el nombre público y el icono de la aplicación siguen por elegir |
| 2026-12-29 | `assets/audio/music/navidad/paseo_navidad.ogg` (nuevo) | Composición propia escrita en `work/claude-aud-estudio/completas21.py`, todavía sin nombre. De un mp3 que mandó el creador se midieron solo velocidad, duración, volumen por tramos y entrada de cada familia de instrumentos; melodía, acordes, figuras y sonidos son propios y no se usa nada de ese audio. Mezcla con `estudio.py`; exportada con `work/claude-aud-integrar/exportar7.py` (Ogg/Opus 160 kb/s 48 kHz, mismo volumen que `nochebuena_en_el_portal.ogg`). Motor sfizz 1.2.3 (BSD-2), sintetizadores y salas de convolución propios. Mismos bancos que la fila de `pelea_navidad.ogg`, con el coro epic-choir 1.0 | FrankmanGames + Claude; muestras: Versilian Studios, FreePats, Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro, **CC BY 4.0 con crédito obligatorio** (ya visible en Opciones › Sonido) | ESTUDIO-01: el creador la aprobó («ambas ya me gustan») y pidió «Turnarla en la isla» el 2026-12-29 |
| 2027-01-01 | `assets/models/sets/compas/cazador.glb`, `assets/models/sets/compas/cazador_f.glb`, `assets/models/sets/compas/centinela.glb`, `assets/models/sets/compas/centinela_f.glb`, `assets/models/sets/compas/oraculo.glb`, `assets/models/sets/compas/oraculo_f.glb` | CDX-ICO-12, ajuste de mangas de Codex sobre los mismos seis archivos: la manga cubre codo y antebrazo al correr y disparar. Editables en `work/codex-iconos/cdx-ico-12/ajuste-compas-mangas/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-30 («Sí, síguelas») |
| 2027-01-01 | `assets/models/perlas_shark.glb`, `arte/blender/jefe_perlas_shark.blend`, `assets/models/fortuna_titan.glb`, `arte/blender/jefe_fortuna_titan.blend`, `assets/models/bocas_captain.glb`, `arte/blender/jefe_bocas_captain.blend`, `assets/models/boquete_foreman.glb`, `arte/blender/jefe_boquete_foreman.blend`, `assets/models/ancon_driver.glb`, `arte/blender/jefe_ancon_driver.blend` | CDX-JEFE-01: cinco jefes de mazmorra modelados en Blender, sobre los esqueletos y clips propios de la plantilla anterior. Entrega en `work/codex-cdx-jefe-01/`. `bocas_captain`, `boquete_foreman` y `ancon_driver` son la segunda versión de Codex (`work/codex-cdx-jefe-01/monstruos-v2/`), aligerada con `scripts/blender/aligerar_glb.py` a menos de 10.000 triángulos; los editables conservan el detalle entero. | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2027-01-01 («y codex esta dejando modelos nomas de integrar»); aspecto por aprobar por el creador |
| 2027-01-01 | `assets/models/arena_costillar_perlas.glb`, `arte/blender/arena_costillar_perlas.blend`, `assets/models/arena_compuerta_fortuna.glb`, `arte/blender/arena_compuerta_fortuna.blend`, `assets/models/arena_proa_bocas.glb`, `arte/blender/arena_proa_bocas.blend`, `assets/models/arena_beneficio_boquete.glb`, `arte/blender/arena_beneficio_boquete.blend`, `assets/models/arena_frente_diablo_rojo.glb`, `arte/blender/arena_frente_diablo_rojo.blend`, `assets/models/arena_agua_perlas.glb`, `arte/blender/arena_agua_perlas.blend` | CDX-ARENA-01: piezas de fondo para la sala de cinco jefes y agua decorativa de Perlas. Entrega en `work/codex-cdx-arena-01/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2027-01-01 («y codex esta dejando modelos nomas de integrar»); aspecto por aprobar por el creador |
| 2027-01-01 | `assets/models/cangrejo.glb`, `arte/blender/cangrejo.blend`, `assets/models/calamar.glb`, `arte/blender/fauna_calamar.blend`, `assets/models/ostra.glb`, `arte/blender/fauna_ostra.blend`, `assets/models/mono_titi.glb`, `arte/blender/fauna_mono_titi.blend`, `assets/models/jaguar_anciano.glb`, `arte/blender/fauna_jaguar_anciano.blend` | CDX-ENE-02: cangrejo, jaguar anciano, calamar, ostra y mono tití rehechos en Blender; sustituyen a los modelos anteriores con el mismo nombre. Entrega en `work/codex-cdxene02/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2027-01-01 («y codex esta dejando modelos nomas de integrar»); aspecto por aprobar por el creador |
| 2026-12-29 | `assets/icons/conjuntos/agua.png`, `assets/icons/conjuntos/aire.png`, `assets/icons/conjuntos/botin.png`, `assets/icons/conjuntos/carga.png`, `assets/icons/conjuntos/critico.png`, `assets/icons/conjuntos/curacion.png`, `assets/icons/conjuntos/dano.png`, `assets/icons/conjuntos/defensa.png`, `assets/icons/conjuntos/escarcha.png`, `assets/icons/conjuntos/experiencia.png`, `assets/icons/conjuntos/fuego.png`, `assets/icons/conjuntos/jefe.png`, `assets/icons/conjuntos/oficio.png`, `assets/icons/conjuntos/rayo.png`, `assets/icons/conjuntos/recurso.png`, `assets/icons/conjuntos/tierra.png`, `assets/icons/conjuntos/velocidad.png`, `assets/icons/conjuntos/vida.png`, `assets/icons/spells/call_crab.png`, `assets/icons/spells/call_diablico.png`, `assets/icons/spells/call_heron.png`, `assets/icons/spells/hearth_ember.png`, `assets/icons/spells/hearth_ring.png`, `assets/icons/spells/make_way.png`, `assets/icons/spells/trick_totuma.png`, `assets/icons/spells/wind_pestle.png`, `assets/icons/items/scroll_call_crab.png`, `assets/icons/items/scroll_call_diablico.png`, `assets/icons/items/scroll_call_heron.png`, `assets/icons/items/scroll_hearth_ember.png`, `assets/icons/items/scroll_hearth_ring.png`, `assets/icons/items/scroll_make_way.png`, `assets/icons/items/scroll_trick_totuma.png`, `assets/icons/items/scroll_wind_pestle.png`, `arte/blender/iconos_conjuntos_y_hechizos.blend` | CDX-ICO-16: 18 emblemas de «Mis conjuntos», ocho hechizos generales y sus ocho pergaminos, modelados y renderizados en Blender. Sustituyen a los provisionales. Las tres invocaciones se renderizaron desde modelos propios del juego. Fuentes en `work/codex-iconos/cdx-ico-16/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/icons/items/bi_nube_baru_back.png`, `assets/icons/items/bi_nube_baru_chest.png`, `assets/icons/items/bi_nube_baru_feet.png`, `assets/icons/items/bi_nube_baru_hands.png`, `assets/icons/items/bi_nube_baru_head.png`, `assets/icons/items/locks_belt.png`, `assets/icons/items/locks_boots.png`, `assets/icons/items/locks_helm.png`, `assets/icons/items/locks_plate.png`, `assets/icons/items/locks_shield.png`, `arte/blender/iconos_esclusas_baru.blend` | CDX-ICO-12, quinta parte: diez iconos de Guardián de las Esclusas y Nube del Barú. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-30 | `assets/icons/items/apprentice_cowl.png`, `assets/icons/items/apprentice_robe.png`, `assets/icons/items/apprentice_sandals.png`, `assets/icons/items/bi_bocas_back.png`, `assets/icons/items/bi_bocas_chest.png`, `assets/icons/items/bi_bocas_feet.png`, `assets/icons/items/bi_bocas_hands.png`, `assets/icons/items/bi_bocas_head.png`, `assets/icons/items/bi_mareas_altas_back.png`, `assets/icons/items/bi_mareas_altas_chest.png`, `assets/icons/items/bi_mareas_altas_feet.png`, `assets/icons/items/bi_mareas_altas_hands.png`, `assets/icons/items/bi_mareas_altas_head.png`, `assets/icons/items/bocas_gale_cape.png`, `assets/icons/items/bocas_gale_cuirass.png`, `assets/icons/items/bocas_gale_gauntlets.png`, `assets/icons/items/bocas_gale_helm.png`, `assets/icons/items/bocas_gale_ring.png`, `assets/icons/items/explorer_boots.png`, `assets/icons/items/explorer_gloves.png`, `assets/icons/items/explorer_hood.png`, `assets/icons/items/explorer_jerkin.png`, `assets/icons/items/istmo_tideplate_amulet.png`, `assets/icons/items/istmo_tideplate_belt.png`, `assets/icons/items/istmo_tideplate_boots.png`, `assets/icons/items/istmo_tideplate_cuirass.png`, `assets/icons/items/istmo_tideplate_shield.png`, `assets/icons/items/tri_compas_aire_hielo_rayo_back.png`, `assets/icons/items/tri_compas_aire_hielo_rayo_chest.png`, `assets/icons/items/tri_compas_aire_hielo_rayo_feet.png`, `assets/icons/items/tri_compas_aire_hielo_rayo_hands.png`, `assets/icons/items/tri_compas_aire_hielo_rayo_head.png`, `assets/icons/items/tri_compas_tierra_aire_rayo_back.png`, `assets/icons/items/tri_compas_tierra_aire_rayo_chest.png`, `assets/icons/items/tri_compas_tierra_aire_rayo_feet.png`, `assets/icons/items/tri_compas_tierra_aire_rayo_hands.png`, `assets/icons/items/tri_compas_tierra_aire_rayo_head.png`, `assets/icons/items/tri_compas_tierra_fuego_agua_back.png`, `assets/icons/items/tri_compas_tierra_fuego_agua_chest.png`, `assets/icons/items/tri_compas_tierra_fuego_agua_feet.png`, `assets/icons/items/tri_compas_tierra_fuego_agua_hands.png`, `assets/icons/items/tri_compas_tierra_fuego_agua_head.png`, `assets/icons/items/tri_dos_mares_back.png`, `assets/icons/items/tri_dos_mares_chest.png`, `assets/icons/items/tri_dos_mares_feet.png`, `assets/icons/items/tri_dos_mares_hands.png`, `assets/icons/items/tri_dos_mares_head.png`, `assets/icons/items/tri_tres_corrientes_back.png`, `assets/icons/items/tri_tres_corrientes_chest.png`, `assets/icons/items/tri_tres_corrientes_feet.png`, `assets/icons/items/tri_tres_corrientes_hands.png`, `assets/icons/items/tri_tres_corrientes_head.png`, `arte/blender/iconos_conjuntos_cierre.blend` | CDX-ICO-12, cierre: 52 iconos de Explorador, Aprendiz de Tormenta, Bocas del Vendaval, Mareas Altas, Tres Corrientes, Dos Mares y Compás del Istmo. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-30 («integra lo que esta dejando codex al juego») |
| 2026-12-30 | `assets/icons/items/diablica_espeja_chest.png`, `assets/icons/items/diablica_espeja_amulet.png`, `arte/blender/iconos_diablica_espeja_retoque.blend` | CDX-ICO-12: retoque de la blusa y el collar de la Diablica Espeja | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-30 («integra lo que esta dejando codex al juego») |
| 2026-12-30 | `assets/models/sets/compas/cazador.glb`, `assets/models/sets/compas/cazador_f.glb`, `assets/models/sets/compas/centinela.glb`, `assets/models/sets/compas/centinela_f.glb`, `assets/models/sets/compas/oraculo.glb`, `assets/models/sets/compas/oraculo_f.glb` | CDX-ICO-12, ajuste sobre los héroes: sombrero, casaca y mochila de las tres variantes del Compás del Istmo. Editables en `work/codex-iconos/cdx-ico-12/ajuste-compas/editables/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-30 («Sí, síguelas») |
| 2026-12-30 | `assets/models/sets/istmo/cazador.glb`, `assets/models/sets/istmo/cazador_f.glb`, `assets/models/sets/istmo/centinela.glb`, `assets/models/sets/istmo/centinela_f.glb`, `assets/models/sets/istmo/oraculo.glb`, `assets/models/sets/istmo/oraculo_f.glb`, `assets/models/armas/baston-quebrada.glb` | CDX-ICO-12, ajuste sobre los héroes: velo, sayo y bastón de la Tulivieja, sombrero y mochila de la Perla de Coiba y mochila del Tambor de Azuero. Editables en `work/codex-iconos/cdx-ico-12/tulivieja-coiba-azuero/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-30 («integra lo que esta dejando codex al juego») |
| 2026-12-29 | `assets/icons/spells/hearth_ring.png`, `assets/icons/spells/make_way.png`, `assets/icons/spells/hearth_ember.png`, `assets/icons/spells/wind_pestle.png`, `assets/icons/spells/trick_totuma.png`, `assets/icons/spells/call_diablico.png`, `assets/icons/spells/call_crab.png`, `assets/icons/spells/call_heron.png`, `assets/icons/pets/mirror_diablico.png`, `assets/icons/pets/shore_crab.png`, `assets/icons/pets/mending_heron.png`, `assets/icons/items/scroll_hearth_ring.png`, `assets/icons/items/scroll_make_way.png`, `assets/icons/items/scroll_hearth_ember.png`, `assets/icons/items/scroll_wind_pestle.png`, `assets/icons/items/scroll_trick_totuma.png`, `assets/icons/items/scroll_call_diablico.png`, `assets/icons/items/scroll_call_crab.png`, `assets/icons/items/scroll_call_heron.png` | Iconos provisionales de ocho hechizos generales, de sus pergaminos y de sus tres aliados. Cinco dibujados por código en `scripts/art/render_hechizos_generales.py` sobre `scripts/art/relieve.py`; los tres de aliados, renderizados con `scripts/art/render_aliados_icono.py` desde los modelos propios `diablico_sucio.glb`, `cangrejo.glb` y `garza.glb`. El papel sale de los diez pergaminos anteriores del proyecto | FrankmanGames y Claude | Propia del proyecto (los modelos y pergaminos de partida: la licencia de sus filas) | Los definitivos son de CDX-ICO-16 |
| 2026-12-29 | `assets/models/heroes_vroid/cazador.glb`, `assets/models/heroes_vroid/cazador_f.glb`, `assets/models/heroes_vroid/centinela.glb`, `assets/models/heroes_vroid/centinela_f.glb`, `assets/models/heroes_vroid/oraculo.glb`, `assets/models/heroes_vroid/oraculo_f.glb`, `arte/blender/heroes_vroid/cazador.blend`, `arte/blender/heroes_vroid/cazador_f.blend`, `arte/blender/heroes_vroid/centinela.blend`, `arte/blender/heroes_vroid/centinela_f.blend`, `arte/blender/heroes_vroid/oraculo.blend`, `arte/blender/heroes_vroid/oraculo_f.blend` (sustituyen a los anteriores) | MARCHA-02: `Caminar` y `Correr` rehechos y cinco estilos más (`Caminar_A`, `Caminar_C`, `Correr_A`, `Correr_C`, `Correr_D`), animados por código en `work/claude-marcha/marcha.py` e `integrar.py` a partir de medidas publicadas de marcha humana; en `Reposo` solo cambia el giro de las manos. Mallas, materiales, huesos y las demás acciones no cambian | FrankmanGames y Claude | Propia del proyecto (cuerpos base: la licencia de sus filas) | Estilos aprobados por el creador el 2026-12-29 |
| 2026-12-29 | `assets/audio/music/navidad/nochebuena_en_el_portal.ogg` (sustituye al anterior con el mismo nombre) | La misma composición propia de la fila del 2026-12-24, con el tiempo y la afinación de cada instrumento corregidos en `work/claude-aud-estudio/navidad_ajustes.py`; exportada con `work/claude-aud-integrar/exportar6.py` (Ogg/Opus 160 kb/s 48 kHz, mismo volumen). Mismos bancos y sala que esa fila | FrankmanGames + Claude | Propia del proyecto; mismas licencias de muestras que la fila del 2026-12-24 | ESTUDIO-01: el creador la aprobó («ambas ya me gustan») y pidió el cambio («Sí, cámbiala») el 2026-12-29 |
| 2026-12-29 | `assets/icons/items/ancon_moon_gem.png`, `assets/icons/items/bajareque_coffee.png`, `assets/icons/items/body_draught.png`, `assets/icons/items/charm_archivist_owl.png`, `assets/icons/items/charm_ash_fox.png`, `assets/icons/items/charm_moss_turtle.png`, `assets/icons/items/corn_bollo.png`, `assets/icons/items/cotton_boll.png`, `assets/icons/items/crab_eye_gem.png`, `assets/icons/items/crypt_key.png`, `assets/icons/items/cueva_key.png`, `assets/icons/items/dye_draught.png`, `assets/icons/items/essence.png`, `assets/icons/items/fairy_jar.png`, `assets/icons/items/fang.png`, `assets/icons/items/fiber_bijao.png`, `assets/icons/items/fish_lantern.png`, `assets/icons/items/fish_moon_snook.png`, `assets/icons/items/fish_moss_carp.png`, `assets/icons/items/fish_night_snapper.png`, `assets/icons/items/fish_silver_perch.png`, `assets/icons/items/fish_storm_eel.png`, `assets/icons/items/greater_health_potion.png`, `assets/icons/items/haste_elixir.png`, `assets/icons/items/health_potion.png`, `assets/icons/items/hide.png`, `assets/icons/items/huaca_aguila.png`, `assets/icons/items/huaca_caiman.png`, `assets/icons/items/huaca_jaguar.png`, `assets/icons/items/huaca_murcielago.png`, `assets/icons/items/huaca_rana.png`, `assets/icons/items/huaca_tortuga.png`, `assets/icons/items/iron_nugget.png`, `assets/icons/items/minor_health_potion.png`, `assets/icons/items/mount_dev_crestalba.png`, `assets/icons/items/mount_dev_diostede.png`, `assets/icons/items/mount_dev_falcopama.png`, `assets/icons/items/mount_dev_falcopama_v2.png`, `assets/icons/items/mount_dev_falcopama_v3.png`, `assets/icons/items/mount_dev_harpy.png`, `assets/icons/items/mount_falcopama_air.png`, `assets/icons/items/mount_falcopama_brio.png`, `assets/icons/items/mount_falcopama_earth.png`, `assets/icons/items/mount_falcopama_fire.png`, `assets/icons/items/mount_falcopama_frost.png`, `assets/icons/items/mount_falcopama_lightning.png`, `assets/icons/items/mount_falcopama_water.png`, `assets/icons/items/mount_horse.png`, `assets/icons/items/mount_mule.png`, `assets/icons/items/mount_tapir.png`, `assets/icons/items/old_boot.png`, `assets/icons/items/ore.png`, `assets/icons/items/ovillo_de_regreso.png`, `assets/icons/items/pulse_draught.png`, `assets/icons/items/q_campanita_cura.png`, `assets/icons/items/q_dentadura_tito.png`, `assets/icons/items/q_dibujo_duendes.png`, `assets/icons/items/q_estrella_navidad.png`, `assets/icons/items/q_pesa_chabela.png`, `assets/icons/items/raspadura_block.png`, `assets/icons/items/reed_anklets.png`, `assets/icons/items/rename_draught.png`, `assets/icons/items/resource_tonic.png`, `assets/icons/items/scroll_bramble_snare.png`, `assets/icons/items/scroll_gust.png`, `assets/icons/items/scroll_light_bandage.png`, `assets/icons/items/scroll_rime_shard.png`, `assets/icons/items/scroll_seer_dust.png`, `assets/icons/items/scroll_still_aegis.png`, `assets/icons/items/scroll_stone_skin.png`, `assets/icons/items/scroll_time_echo.png`, `assets/icons/items/scroll_weapon_mastery.png`, `assets/icons/items/scroll_wolf_spirit.png`, `assets/icons/items/seco_del_regreso.png`, `assets/icons/items/supreme_health_potion.png`, `assets/icons/items/wood_cedar.png`, `assets/icons/items/wood_guayacan.png`, `arte/blender/iconos_biblioteca.blend`, `arte/blender/iconos_cierre.blend`, `arte/blender/iconos_correcciones.blend`, `arte/blender/iconos_falcopamas.blend`, `arte/blender/iconos_objetos_01.blend`, `arte/blender/iconos_objetos_02.blend`, `arte/blender/iconos_objetos_03.blend`, `arte/blender/iconos_pergamino.blend` | CDX-ICO-10: 77 iconos de objetos sueltos modelados y renderizados en Blender, acabado 04 · Esmalte elegido por el creador. Entrega en `work/codex-iconos/cdx-ico-10/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/icons/items/bi_perla_coiba_back.png`, `assets/icons/items/bi_perla_coiba_chest.png`, `assets/icons/items/bi_perla_coiba_feet.png`, `assets/icons/items/bi_perla_coiba_hands.png`, `assets/icons/items/bi_perla_coiba_head.png`, `assets/icons/items/bi_tulivieja_back.png`, `assets/icons/items/bi_tulivieja_chest.png`, `assets/icons/items/bi_tulivieja_feet.png`, `assets/icons/items/bi_tulivieja_hands.png`, `assets/icons/items/bi_tulivieja_head.png`, `assets/icons/items/tri_tambor_azuero_back.png`, `assets/icons/items/tri_tambor_azuero_chest.png`, `assets/icons/items/tri_tambor_azuero_feet.png`, `assets/icons/items/tri_tambor_azuero_hands.png`, `assets/icons/items/tri_tambor_azuero_head.png`, `assets/icons/items/tulivieja_amulet.png`, `assets/icons/items/tulivieja_ring.png`, `assets/icons/items/tulivieja_robe.png`, `assets/icons/items/tulivieja_staff.png`, `assets/icons/items/tulivieja_veil.png`, `arte/blender/iconos_tulivieja_coiba_azuero.blend` | CDX-ICO-12, cuarta parte: 20 iconos de Tulivieja, Perla de Coiba y Tambor de Azuero. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/icons/items/bi_camino_cruces_back.png`, `assets/icons/items/bi_camino_cruces_chest.png`, `assets/icons/items/bi_camino_cruces_feet.png`, `assets/icons/items/bi_camino_cruces_hands.png`, `assets/icons/items/bi_camino_cruces_head.png`, `assets/icons/items/bi_campanas_portobelo_back.png`, `assets/icons/items/bi_campanas_portobelo_chest.png`, `assets/icons/items/bi_campanas_portobelo_feet.png`, `assets/icons/items/bi_campanas_portobelo_hands.png`, `assets/icons/items/bi_campanas_portobelo_head.png`, `assets/icons/items/bi_mangle_rojo_back.png`, `assets/icons/items/bi_mangle_rojo_chest.png`, `assets/icons/items/bi_mangle_rojo_feet.png`, `assets/icons/items/bi_mangle_rojo_hands.png`, `assets/icons/items/bi_mangle_rojo_head.png`, `arte/blender/iconos_mangle_portobelo_cruces.blend` | CDX-ICO-12, tercera parte: 15 iconos de Mangle Rojo, Campanas de Portobelo y Camino de Cruces. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/icons/items/darien_boots.png`, `assets/icons/items/darien_bow.png`, `assets/icons/items/darien_cape.png`, `assets/icons/items/darien_gloves.png`, `assets/icons/items/darien_hood.png`, `assets/icons/items/diablica_espeja_amulet.png`, `assets/icons/items/diablica_espeja_back.png`, `assets/icons/items/diablica_espeja_chest.png`, `assets/icons/items/diablica_espeja_feet.png`, `assets/icons/items/diablica_espeja_hands.png`, `assets/icons/items/diablica_espeja_head.png`, `assets/icons/items/diablica_espeja_staff.png`, `assets/icons/items/diablica_espeja_waist.png`, `arte/blender/iconos_diablica_espeja_darien.blend` | CDX-ICO-12, segunda parte: 13 iconos de Diablica Espeja y Cazador del Darién. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/icons/items/bi_diablico_espejo_back.png`, `assets/icons/items/bi_diablico_espejo_chest.png`, `assets/icons/items/bi_diablico_espejo_feet.png`, `assets/icons/items/bi_diablico_espejo_hands.png`, `assets/icons/items/bi_diablico_espejo_head.png`, `assets/icons/items/bi_diablico_sucio_back.png`, `assets/icons/items/bi_diablico_sucio_chest.png`, `assets/icons/items/bi_diablico_sucio_feet.png`, `assets/icons/items/bi_diablico_sucio_hands.png`, `assets/icons/items/bi_diablico_sucio_head.png`, `assets/icons/items/diablo_bells.png`, `assets/icons/items/diablo_knife.png`, `assets/icons/items/diablo_mask.png`, `assets/icons/items/diablo_suit.png`, `assets/icons/items/machetero_blade.png`, `assets/icons/items/machetero_cutarras.png`, `assets/icons/items/machetero_hat.png`, `assets/icons/items/machetero_shirt.png`, `assets/icons/items/pollera_chain.png`, `assets/icons/items/pollera_gown.png`, `assets/icons/items/pollera_slippers.png`, `assets/icons/items/pollera_tembleques.png`, `arte/blender/iconos_diablicos.blend`, `arte/blender/iconos_machetero_pollera_diablo.blend` | CDX-ICO-12, primera parte: 22 iconos de Machetero, Pollera, Diablo Danzante, Diablico Sucio y Diablico Espejo. Fuentes en `work/codex-iconos/cdx-ico-12/NOTAS.md` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve integrando lo que deja codex») |
| 2026-12-29 | `assets/audio/music/navidad/pelea_navidad.ogg` (nuevo) | Composición propia escrita en `work/claude-aud-estudio/completas17.py` y `completas18.py`, todavía sin nombre. Mezcla con `estudio.py`; exportada con `work/claude-aud-integrar/exportar5.py` (Ogg/Opus 160 kb/s 48 kHz, mismo volumen que `nochebuena_en_el_portal.ogg`). Motor sfizz 1.2.3 (BSD-2), sintetizadores y salas de convolución propios. Mismos bancos que la fila siguiente, con el coro epic-choir 1.0 | FrankmanGames + Claude; muestras: Versilian Studios, FreePats, Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro, **CC BY 4.0 con crédito obligatorio** (ya visible en Opciones › Sonido) | ESTUDIO-01: el creador la aprobó y pidió ponerla «en las peleas» de la isla de Navidad (2026-12-29). Sin melodías tradicionales ni de otros juegos |
| 2026-12-29 | `assets/audio/music/titulo/portada_istmo_despierta.ogg`, `assets/audio/music/pueblo/iguanera_muelle.ogg`, `assets/audio/music/region/los_santos.ogg`, `assets/audio/music/region/tierras_altas.ogg` (sustituyen a los anteriores con el mismo nombre) | Composiciones propias escritas en `work/claude-aud-estudio/ganchos.py` y `completas12.py` a `completas16.py`. En el orden de los archivos: «El Istmo despierta», «Redes al sol», «Polvo y sombrero» y «Café y neblina», con melodía, ritmo y bajo elegidos por el creador. Mezcla con `estudio.py`; exportadas con `work/claude-aud-integrar/exportar4.py` (Ogg/Opus 160 kb/s 48 kHz, volumen del archivo sustituido). Motor sfizz 1.2.3 (BSD-2), sintetizadores y salas de convolución propios. Mismos bancos que la fila siguiente; epic-choir 1.0, solo en la portada: `tierras_altas.ogg` ya no lo lleva | FrankmanGames + Claude; muestras: Versilian Studios, FreePats, Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro de la portada, **CC BY 4.0 con crédito obligatorio** | ESTUDIO-01: el creador marcó las cuatro completas en «PONLA / ME GUSTAN» (2026-12-29). Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-29 | `assets/models/jaguar.glb`, `arte/blender/fauna_jaguar.blend` | CDX-ENE-02: jaguar remodelado en Blender, con torso y patas en una sola superficie y pelaje propio; mismo esqueleto y clips que el anterior. Entrega en `work/codex-cdxene02/jaguar/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-29 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/vecinos/brunilda_yunque.glb`, `assets/models/vecinos/odila_brezo.glb`, `assets/models/vecinos/tobias_cardo.glb`, `assets/models/vecinos/marina_junco.glb`, `assets/models/vecinos/celso_musgo.glb`, `assets/models/vecinos/chelo_yute.glb`, `assets/models/vecinos/berto_candado.glb`, `assets/models/vecinos/la_espeja.glb`, `arte/blender/vecinos/brunilda_yunque.blend`, `arte/blender/vecinos/odila_brezo.blend`, `arte/blender/vecinos/tobias_cardo.blend`, `arte/blender/vecinos/marina_junco.blend`, `arte/blender/vecinos/celso_musgo.blend`, `arte/blender/vecinos/chelo_yute.blend`, `arte/blender/vecinos/berto_candado.blend`, `arte/blender/vecinos/la_espeja.blend` | CDX-PNJ-01: ocho vecinos de Villa Raspadura con ropa y utilería de su oficio, modelados en Blender sobre los cuerpos ya registrados (`assets/models/heroes_h/`, `assets/models/heroes_m/` y `assets/models/diablica_espejo.glb`), con sus mismos huesos y clips. Entrega en `work/codex-cdxpnj01/` | FrankmanGames y Codex | Propia del proyecto (cuerpos base: la licencia de sus filas) | Láminas aprobadas por el creador el 2026-12-28; integrados por Claude. Falta su revisión en el juego |
| 2026-12-28 | `assets/models/heroes_vroid/cazador.glb`, `assets/models/heroes_vroid/cazador_f.glb`, `assets/models/heroes_vroid/centinela.glb`, `assets/models/heroes_vroid/centinela_f.glb`, `assets/models/heroes_vroid/oraculo.glb`, `assets/models/heroes_vroid/oraculo_f.glb`, `arte/blender/heroes_vroid/cazador.blend`, `arte/blender/heroes_vroid/cazador_f.blend`, `arte/blender/heroes_vroid/centinela.blend`, `arte/blender/heroes_vroid/centinela_f.blend`, `arte/blender/heroes_vroid/oraculo.blend`, `arte/blender/heroes_vroid/oraculo_f.blend` (sustituyen a los anteriores) | CDX-PJ-07, marcha y manos: `Reposo`, `Caminar` y `Correr` nuevos en los seis héroes; mallas, materiales, huesos y las otras 20 acciones no cambian. Entrega en `work/codex-cdx-marcha-20261228/` | FrankmanGames y Codex | Propia del proyecto (cuerpos base: la licencia de sus filas) | Integrada por Claude el 2026-12-28; falta la revisión del creador |
| 2026-12-28 | `assets/models/heroes_vroid/cazador.glb`, `assets/models/heroes_vroid/cazador_f.glb`, `assets/models/heroes_vroid/centinela.glb`, `assets/models/heroes_vroid/centinela_f.glb`, `assets/models/heroes_vroid/oraculo.glb`, `assets/models/heroes_vroid/oraculo_f.glb`, `assets/models/herramientas_oficio.glb`, `arte/blender/herramientas_oficio.blend` | CDX-ANIM-OFI-01: cinco bucles de oficio (`Minar`, `Talar`, `Recolectar`, `Pescar_Espera`, `Pescar_Tirar`) añadidos a los seis héroes sin tocar mallas ni los 18 clips anteriores, y pico, hacha, hoz y caña de mano. Entrega en `work/codex-anim-ofi01/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | Figuras de la muestra de daño `assets/art/muestra/cazador.webp`, `assets/art/muestra/oraculo.webp`, `assets/art/muestra/duende_tirapiedras.webp`, `assets/art/muestra/saco_practica.webp`, `assets/art/muestra/gallote_rey.webp`, `assets/art/muestra/cripta_bruto.webp`, `assets/art/muestra/la_espeja.webp` y `assets/art/muestra/juguete_soldadito.webp` (DANO-02) | Fotos con fondo transparente de los modelos del propio juego, tomadas en su visor del Compendio | Proyecto | Propia | 320 px de alto; los modelos tienen su propia fila en este documento |
| 2026-12-28 | `assets/art/marcos/barro_ala_d.webp`, `assets/art/marcos/barro_ala_i.webp`, `assets/art/marcos/barro_copete.webp`, `assets/art/marcos/barro_marco.webp`, `assets/art/marcos/coral_ala_d.webp`, `assets/art/marcos/coral_ala_i.webp`, `assets/art/marcos/coral_copete.webp`, `assets/art/marcos/coral_marco.webp`, `assets/art/marcos/espejos_ala_d.webp`, `assets/art/marcos/espejos_ala_i.webp`, `assets/art/marcos/espejos_copete.webp`, `assets/art/marcos/espejos_marco.webp`, `assets/art/marcos/orquidea_ala_d.webp`, `assets/art/marcos/orquidea_ala_i.webp`, `assets/art/marcos/orquidea_copete.webp`, `assets/art/marcos/orquidea_marco.webp`, `assets/art/texturas-ui/lino.webp`, `assets/art/texturas-ui/petate.webp`, `assets/art/texturas-ui/mola.webp`, `assets/art/texturas-ui/caoba.webp`, `assets/art/texturas-ui/cuero.webp`, `assets/art/texturas-ui/barro.webp`, `assets/art/texturas-ui/martillo.webp`, `assets/art/texturas-ui/encaje.webp`, `assets/art/texturas-ui/marmol.webp`, `assets/art/texturas-ui/papel.webp`, `assets/art/texturas-ui/olas.webp`, `assets/art/texturas-ui/hojas.webp`, `scripts/art/render_texturas_ui.py` | VENTANAS-01: cuatro marcos con relieve y doce texturas de ventana, dibujados por código (`scripts/art/render_marcos.py`, `relieve.py` y `render_texturas_ui.py`) | FrankmanGames y Claude | Propia del proyecto | Pedidos por el creador el 2026-12-28; elegibles en Opciones › Desarrollo |
| 2026-12-28 | `assets/audio/music/titulo/portada_istmo_despierta.ogg`, `assets/audio/music/titulo/portada_tambores_del_recuerdo.ogg` (nuevos) y `assets/audio/music/pueblo/fiesta_en_el_atrio.ogg`, `assets/audio/music/pueblo/iguanera_muelle.ogg`, `assets/audio/music/region/los_santos.ogg`, `assets/audio/music/region/tierras_altas.ogg`, `assets/audio/music/region/darien.ogg`, `assets/audio/music/cripta/raices_de_la_cripta.ogg`, `assets/audio/music/cripta/donde_no_llega_la_luz.ogg`, `assets/audio/music/cripta/oro_de_los_hondos.ogg` (sustituyen a los anteriores con el mismo nombre) | Composiciones propias nuevas escritas en `work/claude-aud-estudio/nuevas9.py`, `melodias2.py`, `completas9.py`, `completas10.py` y `completas11.py`. En el orden de los archivos: «El Istmo despierta», «Tambores del recuerdo», «Domingo en Villa Raspadura», «Redes al sol», «Polvo y sombrero», «Café y neblina», «Selva adentro», «Alguien camina abajo», «La última vela» y «Nadie sale con el oro». Mezcla con `estudio.py`; exportadas con `work/claude-aud-integrar/exportar3.py` (Ogg/Opus 160 kb/s 48 kHz, volumen del archivo sustituido). Motor sfizz 1.2.3 (BSD-2) y salas de convolución propias. Mismos bancos que las dos filas siguientes: VS Chamber Orchestra 2 CE y Versilian Community Sample Library (CC0 1.0), FreePats (CC0 1.0), guitarra de la Universidad de Iowa (uso libre) y epic-choir 1.0, este solo en las dos portadas, `tierras_altas.ogg`, `darien.ogg` y `donde_no_llega_la_luz.ogg` | FrankmanGames + Claude; muestras: Versilian Studios, FreePats, Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro, **CC BY 4.0 con crédito obligatorio** (mismo texto que la fila siguiente) | ESTUDIO-01: el creador pidió reemplazar «urgentemente las obsoletas» (2026-12-28). Aprobadas: Selva adentro, Alguien camina abajo, La última vela y Nadie sale con el oro (completas) y las dos portadas (en muestra). Provisionales: Café y neblina, marcada «Ajustar», y las tres de melodía nueva, que aún no ha escuchado. Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-28 | `assets/audio/music/pueblo_pelea/choque_en_la_plaza.ogg`, `assets/audio/music/cripta/raices_de_la_cripta_rapida.ogg`, `assets/audio/music/cripta/donde_no_llega_la_luz_rapida.ogg`, `assets/audio/music/region/ancon.ogg` (sustituyen a los anteriores con el mismo nombre) y `assets/audio/music/region/ancon_danza.ogg` (nuevo) | Composiciones propias escritas en `work/claude-aud-estudio/ajustes.py` y `completas.py`: «Choque en la plaza» más lenta y suave; «Raíces de la cripta» y «Donde no llega la luz», rápidas, con melodías nuevas; y dos canciones nuevas para Cerro Ancón, «Niebla en el cerro» (`ancon.ogg`) y «La Tulivieja baila» (`ancon_danza.ogg`). Mezcla con `estudio.py`; exportadas con `work/claude-aud-integrar/exportar2.py` (Ogg/Opus 160 kb/s 48 kHz). Motor sfizz 1.2.3 (BSD-2) y salas de convolución propias. Mismos bancos que la fila siguiente: VS Chamber Orchestra 2 CE y Versilian Community Sample Library (CC0 1.0), FreePats (CC0 1.0), guitarra de la Universidad de Iowa (uso libre) y epic-choir 1.0, este solo en `donde_no_llega_la_luz_rapida.ogg` y `ancon.ogg` | FrankmanGames + Claude; muestras: Versilian Studios, FreePats, Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro, **CC BY 4.0 con crédito obligatorio** (mismo texto que la fila siguiente) | ESTUDIO-01: el creador aprobó las muestras y marcó «Ponlas» en las cinco completas el 2026-12-28. Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-28 | `assets/audio/music/pueblo/pedasol.ogg`, `assets/audio/music/pueblo/punta_venada.ogg`, `assets/audio/music/pueblo/cambutal.ogg`, `assets/audio/music/pueblo/fonda_sabanas.ogg`, `assets/audio/music/region/campo_pelea.ogg`, `assets/audio/music/region/herrera.ogg`, `assets/audio/music/region/iguanera.ogg`, `assets/audio/music/region/chame.ogg`, `assets/audio/music/region/islas.ogg`, `assets/audio/music/guardian/musica1_propia.ogg`, `assets/audio/music/cripta/oro_de_los_hondos_rapida.ogg`, `assets/audio/music/avisos/victoria.ogg`, `assets/audio/music/avisos/derrota.ogg`, `assets/audio/music/avisos/peligro.ogg` (sustituyen a los anteriores con el mismo nombre) | Las mismas composiciones propias ya registradas, tocadas de nuevo con instrumentos grabados y mezcla nueva: `work/claude-aud-estudio/tocar.py`, `instr.py`, `bancos.py`, `sfizz32.c` y `estudio.py`; exportadas con `work/claude-aud-integrar/exportar.py` (Ogg/Opus 160 kb/s 48 kHz, volumen del archivo sustituido). Motor sfizz 1.2.3 (BSD-2) y salas de convolución propias. Bancos: VS Chamber Orchestra 2 CE (CC0 1.0), Versilian Community Sample Library (CC0 1.0), acordeón HN y World Percussion de FreePats (CC0 1.0), guitarra de nailon de la Universidad de Iowa MIS (uso libre sin restricción; preparada por knifty-guitar, código MIT) y, solo en `oro_de_los_hondos_rapida.ogg`, epic-choir 1.0 | FrankmanGames + Claude; muestras: Versilian Studios, FreePats (acordeón grabado por Jeff Stauffer), Universidad de Iowa, VocalSet y thepok | Propia del proyecto; muestras CC0 o de uso libre, salvo el coro, **CC BY 4.0 con crédito obligatorio**: «Choir samples derived from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0, https://doi.org/10.5281/zenodo.1442513 — epic-choir by thepok» | ESTUDIO-01: el creador las comparó con las anteriores y marcó «Ponlas» el 2026-12-28. El crédito del coro se muestra en Opciones › Sonido (`src/audio/credits.ts`). `musica1_propia` pasa de 243,2 a 246,5 s |
| 2026-12-28 | `assets/models/heroes_vroid/cazador.glb`, `assets/models/heroes_vroid/cazador_f.glb`, `assets/models/heroes_vroid/centinela.glb`, `assets/models/heroes_vroid/centinela_f.glb`, `assets/models/heroes_vroid/oraculo.glb`, `assets/models/heroes_vroid/oraculo_f.glb`, `assets/models/heroes_h/cazador.glb`, `assets/models/heroes_h/centinela.glb`, `assets/models/heroes_h/oraculo.glb`, `assets/models/heroes_m/cazador_f.glb`, `assets/models/heroes_m/centinela_f.glb`, `assets/models/heroes_m/oraculo_f.glb`, `arte/blender/heroes_vroid/cazador.blend`, `arte/blender/heroes_vroid/cazador_f.blend`, `arte/blender/heroes_vroid/centinela.blend`, `arte/blender/heroes_vroid/centinela_f.blend`, `arte/blender/heroes_vroid/oraculo.blend`, `arte/blender/heroes_vroid/oraculo_f.blend` | CDX-MANOS-02, CDX-PJ-06 y CDX-PJ-07: muñecas soldadas y manos continuas, carrera de 4,40 m por ciclo y siete clips revisados, sobre los cuerpos ya registrados. Entregas en `work/codex-manos-malla/`, `work/codex-cdxpj06/` y `work/codex-cdxpj07/` | FrankmanGames y Codex | Arte y animación propios del proyecto; los cuerpos siguen derivando de la base VRoid CC0 ya registrada | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-31 | `assets/icons/map/hito.png` | MAPA-SITIOS-01: marcador de hito del mapa (poste con dos flechas), dibujado desde cero con formas geométricas propias en PIL | FrankmanGames + Claude | Propia del proyecto | Aspecto por aprobar por el creador |
| 2026-12-28 | `data/art/poses_manos.json` | CDX-MANOS-01: giros de los dedos por héroe, mano y postura, medidos en Blender (`work/codex-manos-01/`) | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/sets/diablica_espeja/cazador.glb`, `assets/models/sets/diablica_espeja/cazador_f.glb`, `assets/models/sets/diablica_espeja/centinela.glb`, `assets/models/sets/diablica_espeja/centinela_f.glb`, `assets/models/sets/diablica_espeja/oraculo.glb`, `assets/models/sets/diablica_espeja/oraculo_f.glb`, `arte/blender/diablica_espeja_set/cazador.blend`, `arte/blender/diablica_espeja_set/cazador_f.blend`, `arte/blender/diablica_espeja_set/centinela.blend`, `arte/blender/diablica_espeja_set/centinela_f.blend`, `arte/blender/diablica_espeja_set/oraculo.blend`, `arte/blender/diablica_espeja_set/oraculo_f.blend`, `arte/blender/diablica_espeja_set/bastones.blend` | CDX-MANOS-02, CDX-PJ-05 y CDX-PJ-08: guante adaptado a la mano nueva, un bastón por mano, blusa de lino y banda de la frente, sobre el ajuar ya registrado. Entregas en `work/codex-manos-malla/`, `work/codex-cdxpj05/` y `work/codex-cdxpj08/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/iglesia_interior.glb` | INTERIORES-01: modelado desde cero con `scripts/blender/interiores_villa.py` en Blender 5.2; materiales y texturas del propio juego. Nave con retablo, bancos, púlpito y vidrieras; no reproduce ninguna iglesia real | FrankmanGames + Claude | Propia del proyecto | Espera la revisión visual del creador |
| 2026-12-28 | `assets/models/castillo_interior.glb` | INTERIORES-01: modelado desde cero con `scripts/blender/interiores_villa.py` en Blender 5.2; materiales y texturas del propio juego. Salón, cocina, cuartel, biblioteca y sala del consejo; no reproduce ningún edificio real | FrankmanGames + Claude | Propia del proyecto | Espera la revisión visual del creador |
| 2026-12-28 | `assets/models/equipo.glb`, `arte/blender/armas_una_mano.blend` | CDX-ARMA-01: diez orbes, una lanza y el bastón de respaldo pulidos dentro del catálogo; el resto de nodos no cambia. Entrega en `work/codex-cdxarma01/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/icons/map/banco.png`, `assets/icons/map/boss.png`, `assets/icons/map/casa.png`, `assets/icons/map/castillo.png`, `assets/icons/map/chest.png`, `assets/icons/map/chest_open.png`, `assets/icons/map/enemy.png`, `assets/icons/map/flag.png`, `assets/icons/map/iglesia.png`, `assets/icons/map/lancha.png`, `assets/icons/map/loot.png`, `assets/icons/map/mazmorra.png`, `assets/icons/map/mercader.png`, `assets/icons/map/mision.png`, `assets/icons/map/muelle.png`, `assets/icons/map/npc.png`, `assets/icons/map/piedra_pintada.png`, `assets/icons/map/player.png`, `assets/icons/map/quest_done.png`, `assets/icons/map/return.png`, `assets/icons/map/stairs_down.png`, `assets/icons/map/stairs_up.png`, `assets/icons/map/taller.png`, `assets/icons/map/taller_pescadores.png` | CDX-MAPA-ICONOS-01: 24 pictogramas del mapa y del minimapa, exportados a 128 × 128 desde dibujos vectoriales originales. Sustituyen los once iconos anteriores. Vectores y láminas en `work/codex-mapa-iconos/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/caiman.glb`, `assets/models/garza.glb`, `assets/models/pecari.glb`, `assets/models/jabali.glb`, `arte/blender/fauna_caiman.blend`, `arte/blender/fauna_garza.blend`, `arte/blender/fauna_pecari.blend`, `arte/blender/fauna_jabali.blend` | CDX-ENE-01: caimán, garza, pecarí y jabalí remodelados en Blender con el esqueleto y los clips de los anteriores. Entregas en `work/codex-cdxene01/fauna/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/comejen_raso.glb`, `assets/models/comejen_soldado.glb`, `assets/models/comejen_nido.glb`, `assets/models/comejenal_mayor.glb`, `assets/models/duende_ladron.glb`, `assets/models/duende_escondedor.glb`, `assets/models/duende_tirapiedras_reb17.glb`, `assets/models/rana_dorada.glb`, `assets/models/rana_ojirroja.glb`, `assets/models/rana_venenosa.glb`, `assets/models/sapo_canaveral.glb`, `arte/blender/comejenes_comejen_raso.blend`, `arte/blender/comejenes_comejen_soldado.blend`, `arte/blender/comejenes_comejen_nido.blend`, `arte/blender/comejenes_comejenal_mayor.blend`, `arte/blender/duendes_duende_ladron.blend`, `arte/blender/duendes_duende_escondedor.blend`, `arte/blender/duendes_duende_tirapiedras.blend`, `arte/blender/anfibio_rana_dorada.blend`, `arte/blender/anfibio_rana_ojirroja.blend`, `arte/blender/anfibio_rana_venenosa.blend`, `arte/blender/anfibio_sapo_canaveral.blend` | CDX-ENE-01: once enemigos remodelados en Blender con el esqueleto y los clips de los anteriores. Entregas en `work/codex-cdxene01/` | FrankmanGames y Codex | Propia del proyecto | Integrada por Claude el 2026-12-28 («ve implementando lo que hizo codex»); aspecto por aprobar por el creador |
| 2026-12-28 | `assets/models/juguete_ovejita.glb`, `assets/models/juguete_soldadito.glb`, `assets/models/juguete_sapito.glb`, `assets/models/juguete_rey.glb`, `assets/models/pascua_ratero.glb`, `assets/models/pascua_tamborero.glb`, `assets/models/pascua_vejiga.glb`, `assets/models/pascua_mayor.glb`, `assets/models/frio_zorro.glb`, `assets/models/frio_tigrillo.glb`, `assets/models/frio_soplon.glb`, `assets/models/frio_guardian.glb`, `assets/models/portal_nacimiento.glb`, `assets/models/portal_pascua.glb`, `assets/models/portal_hielo.glb`, `arte/blender/juguete_ovejita.blend`, `arte/blender/juguete_soldadito.blend`, `arte/blender/juguete_sapito.blend`, `arte/blender/juguete_rey.blend`, `arte/blender/pascua_ratero.blend`, `arte/blender/pascua_tamborero.blend`, `arte/blender/pascua_vejiga.blend`, `arte/blender/pascua_mayor.blend`, `arte/blender/frio_zorro.blend`, `arte/blender/frio_tigrillo.blend`, `arte/blender/frio_soplon.blend`, `arte/blender/frio_guardian.blend`, `arte/blender/portal_nacimiento.blend`, `arte/blender/portal_pascua.blend`, `arte/blender/portal_hielo.blend` | CDX-NAV-03: doce criaturas de las tres primeras familias de Navidad (juguetes del nacimiento, diablicos de la pascua y espíritus del frío) y las bocas de sus mazmorras. Mallas nuevas con color por vértice, sin texturas; esqueletos y animaciones de las criaturas propias del proyecto | Codex, con Blender 5.2 | Propia del proyecto | Isla de Navidad; láminas aprobadas por el creador el 2026-12-28, falta su revisión en el juego |
| 2026-12-28 | `assets/models/isla_navidad.glb`, `scripts/blender/isla_navidad.py`, `scripts/blender/validar_isla_navidad.py` | Quince piezas grandes de las cuatro zonas de la isla de Navidad (ISLA-NAV-01): taller, trencito, bastón, regalos, gran pino, bola, estrella, espejo, arco de hielo, candelabro, cristales, chiva, tarima, peña y palma. Formas escritas desde cero por script, sin texturas ajenas | Claude, con Blender | Propia del proyecto | Escenario de la isla de Navidad; pendiente de aprobación del creador |
| 2026-12-28 | `assets/models/duende_nav_honda.glb`, `assets/models/duende_nav_monte.glb`, `assets/models/duende_nav_saco.glb`, `assets/models/don_cascabelon.glb`, `assets/models/regalito.glb`, `assets/models/arbolito.glb`, `assets/models/cubo_raspao.glb`, `assets/models/bola_nieve.glb`, `assets/models/pino_prendido.glb`, `assets/models/espejito_escarcha.glb`, `assets/models/vela_nochebuena.glb`, `assets/models/muneco_montuno.glb`, `assets/models/parrandero_tambor.glb`, `assets/models/parrandero_acordeon.glb`, `assets/models/papa_nico.glb`, `assets/models/espejita_helada.glb`, `assets/models/espeja_nochebuena.glb`, `scripts/blender/navidad_familias.py`, `scripts/blender/validar_navidad_familias.py` | Las cuatro familias y los cuatro jefes de la isla de Navidad (ISLA-NAV-01), modelados por script en Blender. Los duendes y las Espejas parten del cuerpo y el esqueleto de los duendes y de la Diablica Espeja del propio proyecto, con ropa nueva | Claude, con Blender | Propia del proyecto | Criaturas y jefes de la isla de Navidad; pendientes de aprobación del creador |
| 2026-12-27 | `assets/art/marcos/caoba_ala_d.webp`, `assets/art/marcos/caoba_ala_i.webp`, `assets/art/marcos/caoba_copete.webp`, `assets/art/marcos/caoba_marco.webp`, `assets/art/marcos/filigrana_ala_d.webp`, `assets/art/marcos/filigrana_ala_i.webp`, `assets/art/marcos/filigrana_copete.webp`, `assets/art/marcos/filigrana_marco.webp`, `assets/art/marcos/forja_ala_d.webp`, `assets/art/marcos/forja_ala_i.webp`, `assets/art/marcos/forja_copete.webp`, `assets/art/marcos/forja_marco.webp`, `assets/art/marcos/huaca_ala_d.webp`, `assets/art/marcos/huaca_ala_i.webp`, `assets/art/marcos/huaca_copete.webp`, `assets/art/marcos/huaca_marco.webp`, `assets/art/marcos/nacar_ala_d.webp`, `assets/art/marcos/nacar_ala_i.webp`, `assets/art/marcos/nacar_copete.webp`, `assets/art/marcos/nacar_marco.webp`, `assets/art/marcos/nimbo_ala_d.webp`, `assets/art/marcos/nimbo_ala_i.webp`, `assets/art/marcos/nimbo_copete.webp`, `assets/art/marcos/nimbo_marco.webp`, `scripts/art/relieve.py`, `scripts/art/render_marcos.py` | MARCOS-02: marcos con relieve para la interfaz y los avisos. Dibujo propio hecho con fórmulas (rizos, hojas, conchas, nubes) e iluminado en numpy; sin imágenes, plantillas ni piezas ajenas, y sin copiar piezas reales de museo. Se regeneran con `python3 scripts/art/render_marcos.py` | FrankmanGames + Claude | Propia del proyecto | Nombres y estilos provisionales; se eligen en Opciones › Desarrollo |
| 2026-12-26 | `assets/fonts/LilitaOne-Regular.ttf`, `assets/fonts/LilitaOne-OFL.txt` | Fuente «Lilita One», repositorio público google/fonts (`ofl/lilitaone`) | Juan Montoreano | SIL Open Font License 1.1 | Letra elegible para los números de daño (Opciones › Desarrollo). Se distribuye con su licencia al lado; descarga autorizada por el creador |
| 2026-12-26 | `assets/fonts/TitanOne-Regular.ttf`, `assets/fonts/TitanOne-OFL.txt` | Fuente «Titan One», repositorio público google/fonts (`ofl/titanone`) | Rodrigo Fuenzalida | SIL Open Font License 1.1 | Letra elegible para los números de daño (Opciones › Desarrollo). Se distribuye con su licencia al lado; descarga autorizada por el creador |
| 2026-12-26 | `assets/fonts/ChangaOne-Regular.ttf`, `assets/fonts/ChangaOne-OFL.txt` | Fuente «Changa One», repositorio público google/fonts (`ofl/changaone`) | Eduardo Tunni | SIL Open Font License 1.1 | Letra elegible para los números de daño (Opciones › Desarrollo). Se distribuye con su licencia al lado; descarga autorizada por el creador |
| 2026-12-26 | `assets/fonts/Philosopher-Bold.ttf`, `assets/fonts/Philosopher-OFL.txt` | Fuente «Philosopher Bold», repositorio público google/fonts (`ofl/philosopher`) | The Philosopher Project Authors | SIL Open Font License 1.1 | Letra elegible para los números de daño (Opciones › Desarrollo). Se distribuye con su licencia al lado; descarga autorizada por el creador |
| 2026-12-26 | `assets/fonts/Bangers-Regular.ttf`, `assets/fonts/Bangers-OFL.txt` | Fuente «Bangers», repositorio público google/fonts (`ofl/bangers`) | The Bangers Project Authors | SIL Open Font License 1.1 | Letra elegible para los números de daño (Opciones › Desarrollo). Se distribuye con su licencia al lado; descarga autorizada por el creador |
| 2026-12-24 | `assets/models/navidad.glb`, `arte/blender/navidad.blend`, `scripts/blender/navidad.py`, `scripts/blender/navidad_detalles.py`, `scripts/blender/validar_navidad.py` | CDX-NAV-02: plaza de Navidad rehecha por Codex en Blender 5.2 (sustituye a NAV-02): árbol, nacimiento, tres casas, farol, guirnalda, muñeco, banca, tres regalos y dos pinos por distancia; 14 mallas, 31.981 triángulos y atlas propio de 2048. Entrega en `work/codex-cdxnav02/` | FrankmanGames + Codex | Propia del proyecto | Integrado por Claude: los pinos sustituyen a los conos que dibujaba el código |
| 2026-12-24 | `assets/models/equipo.glb`, `arte/blender/equipo.blend`, `scripts/blender/equipo_agarres_modelar.py`, `scripts/blender/equipo_agarres_ensamblar.py`, `scripts/blender/validar_equipo_agarres.py` | AGARRE-ARMAS-01a: sobre el catálogo anterior, Codex rehace 148 mangos y asas (3,48–3,66 cm) y marca el punto de agarre con un vacío `Grip_*`; las hojas, cabezas y escudos no cambian. Entrega en `work/codex-agarre-armas-01/` | FrankmanGames + Codex | Propia del proyecto | 133.857 triángulos en todo el catálogo. Integrado por Claude |
| 2026-12-24 | `assets/models/interiores.glb`, `arte/blender/interiores.blend`, `scripts/blender/interiores_detalle.py`, `scripts/blender/validar_interiores_detalle.py` | CDX-VIEJO-06: las 39 piezas de casa, taller, salón y banco con relieve nuevo y color por vértice, mismos nombres y pivotes, hechas por Codex en Blender 5.2 sobre `interiores.glb`. Entrega en `work/codex-cdxviejo06/` | FrankmanGames + Codex | Propia del proyecto | Los materiales los sigue poniendo el juego. Integrado por Claude |
| 2026-12-24 | `assets/models/grama_modular.glb`, `assets/models/grama_matas.glb`, `arte/blender/grama_modular.blend`, `scripts/blender/grama_modular.py`, `scripts/blender/validar_grama_modular.py` | CDX-GRAMA-01: tres módulos de 4 × 4 m (denso, bajo y borde) y seis matas de briznas modeladas por Codex en Blender 5.2. Entrega en `work/codex-cdxgrama01/` | FrankmanGames + Codex | Propia del proyecto | El juego reparte las matas sobre el terreno; los módulos se colocan en el editor. Integrado por Claude |
| 2026-12-24 | `assets/models/crestalba.glb`, `assets/models/diostede.glb`, `assets/models/falcopama.glb`, `assets/models/falcopama_v2.glb`, `assets/models/falcopama_v3.glb`, los `.blend` del mismo nombre en `arte/blender/`, `scripts/blender/mascoturas_pulir.py`, `scripts/blender/validar_mascoturas.py` | CDX-MASC-03: pulido por Codex en Blender 5.2 de cinco monturas propias del proyecto (volumen, materiales y peso de los clips). Entrega en `work/codex-cdxmasc03/` | FrankmanGames + Codex | Propia del proyecto | Mismo esqueleto y clips. Integrado por Claude |
| 2026-12-24 | `assets/models/montura_mula.glb`, `assets/models/montura_tapir.glb`, `arte/blender/montura_mula.blend`, `arte/blender/montura_tapir.blend`, `scripts/blender/mascoturas_pulir.py` | CDX-MASC-03: pulido por Codex de la mula y el tapir de montar, que parten de las bases de Quaternius registradas el 2026-11-28 | FrankmanGames + Codex | Base CC0 de Quaternius; la adaptación, propia del proyecto | Integrado por Claude |
| 2026-12-24 | `assets/models/buho_skins.glb`, `assets/models/tortuga_skins.glb`, `arte/blender/buho_skins.blend`, `arte/blender/tortuga_skins.blend`, `scripts/blender/mascotas_ligeras.py` | CDX-PUL-01d: las mismas dos mascotas con texturas más pequeñas; de 88 a 29,5 MB de memoria gráfica cada una. Rig, clips, pesos y seis aspectos intactos. Entrega en `work/codex-cdxpul01/mascotas-ligeras/` | FrankmanGames + Codex | Propia del proyecto (la de la fila del 2026-12-22) | Integrado por Claude |
| 2026-12-24 | `assets/models/sato_cimarron.glb`, `assets/models/sato_aullador.glb`, `assets/models/sato_jefe.glb`, `arte/blender/sato_cimarron.blend`, `arte/blender/sato_aullador.blend`, `arte/blender/sato_jefe.blend`, `scripts/blender/satos.py` | CDX-VIEJO-07: tres satos modelados por Codex en Blender 5.2 sobre el esqueleto y los siete clips propios de `bestia.glb`; texturas de 1024 generadas por su script. Entrega en `work/codex-cdxviejo07/` | FrankmanGames + Codex | Propia del proyecto | `sato_jefe.glb` sustituye a uno viejo que no se usaba. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/trampero_matorral.glb`, `assets/models/curandero_huesos.glb`, `arte/blender/trampero_matorral.blend`, `arte/blender/curandero_huesos.blend`, `scripts/blender/trampero_curandero.py` | CDX-VIEJO-08: trampero y curandero sobre los esqueletos y clips propios de arquero y chamán; cara y piel derivadas de los héroes VRoid del proyecto (mismas filas y licencia que `assets/models/heroes_h/`). Entrega en `work/codex-cdxviejo08/` | FrankmanGames + Codex | CC0-1.0 (anatomía: bases VRoid ya registradas) / Propia del proyecto (adaptación) | Sustituyen a dos GLB viejos que no se usaban. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/diablico_sucio.glb`, `arte/blender/diablico_sucio.blend`, `scripts/blender/diablico_sucio.py` | CDX-VIEJO-09: Diablico Sucio con máscara, traje rojo y negro y ocho clips, sobre el esqueleto propio de `diablillo.glb`. Entrega en `work/codex-cdxviejo09/` | FrankmanGames + Codex | Propia del proyecto | Motivo del folclore panameño, dibujado desde cero. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/gallote_pelon.glb`, `assets/models/gallote_rey.glb`, `assets/models/talingo_carterista.glb`, `arte/blender/gallote_pelon.blend`, `arte/blender/gallote_rey.blend`, `arte/blender/talingo_carterista.blend`, `scripts/blender/gallotes_talingo.py` | CDX-VIEJO-10: dos gallotes y un talingo sobre el esqueleto y los seis clips propios de `ave_gallote.glb`. Entrega en `work/codex-cdxviejo10/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos externos. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/maton_tulivieja.glb`, `assets/models/sacristan_sin_cabeza.glb`, `assets/models/cripta_rata.glb`, `assets/models/cripta_rata_cueva.glb`, `assets/models/cripta_rata_huaca.glb`, `assets/models/cripta_guardian.glb`, `assets/models/cripta_guardian_cueva.glb`, `assets/models/cripta_guardian_huaca.glb`, `assets/models/cripta_bruto.glb`, `assets/models/cripta_bruto_cueva.glb`, `assets/models/cripta_bruto_huaca.glb`, `arte/blender/maton_tulivieja.blend`, `arte/blender/sacristan_sin_cabeza.blend`, `arte/blender/cripta_rata.blend`, `arte/blender/cripta_rata_cueva.blend`, `arte/blender/cripta_rata_huaca.blend`, `arte/blender/cripta_guardian.blend`, `arte/blender/cripta_guardian_cueva.blend`, `arte/blender/cripta_guardian_huaca.blend`, `arte/blender/cripta_bruto.blend`, `arte/blender/cripta_bruto_cueva.blend`, `arte/blender/cripta_bruto_huaca.blend`, `scripts/blender/cripta_humanos_{rigs,modelar,ensamblar,editables}.py`, `scripts/blender/validar_criaturas_codex.py` | CDX-VIEJO-11: jefes y criaturas de cripta con los esqueletos y clips anteriores copiados byte a byte; la cara del matón deriva de los héroes VRoid del proyecto. Entrega en `work/codex-cdxviejo11/` | FrankmanGames + Codex | CC0-1.0 (anatomía del matón: bases VRoid ya registradas) / Propia del proyecto (resto y adaptación) | Los nueve de cripta sustituyen a los anteriores. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/zorro_skins.glb`, `assets/models/lobo_espiritual_skins.glb`, `arte/blender/zorro_skins.blend`, `arte/blender/lobo_espiritual_skins.blend`, `scripts/blender/zorro_lobo_skins_{modelar,ensamblar,editables}.py` | CDX-VIEJO-12: zorro y lobo espectral con seis aspectos cada uno (`KHR_materials_variants`), esculpidos sobre los `zorro.glb` y `lobo_espiritual.glb` del proyecto, que parten del Fox y el Wolf CC0 de Quaternius. Entrega en `work/codex-cdxviejo12/` | FrankmanGames + Codex | CC0-1.0 (base) / Propia del proyecto (edición) | Los archivos viejos siguen: el coyote de Fortuna usa `zorro.glb`. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_losa.glb`, `arte/blender/mazmorra_losa.blend`, `scripts/blender/mazmorra_losa.py` | CDX-MAZ-01: kit de mazmorra «losa antigua» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz01/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_osario.glb`, `arte/blender/mazmorra_osario.blend`, `scripts/blender/mazmorra_osario.py` | CDX-MAZ-02: kit de mazmorra «osario» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz02/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_casona.glb`, `arte/blender/mazmorra_casona.blend`, `scripts/blender/mazmorra_casona.py` | CDX-MAZ-03: kit de mazmorra «casona» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz03/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_bodega.glb`, `arte/blender/mazmorra_bodega.blend`, `scripts/blender/mazmorra_bodega.py` | CDX-MAZ-04: kit de mazmorra «bodega» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz04/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_bosque.glb`, `arte/blender/mazmorra_bosque.blend`, `scripts/blender/mazmorra_bosque.py` | CDX-MAZ-05: kit de mazmorra «bosque enterrado» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz05/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_mina.glb`, `arte/blender/mazmorra_mina.blend`, `scripts/blender/mazmorra_mina.py` | CDX-MAZ-06: kit de mazmorra «mina de oro» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz06/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_tunel.glb`, `arte/blender/mazmorra_tunel.blend`, `scripts/blender/mazmorra_tunel.py` | CDX-MAZ-07: kit de mazmorra «túnel» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz07/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_pantano.glb`, `arte/blender/mazmorra_pantano.blend`, `scripts/blender/mazmorra_pantano.py` | CDX-MAZ-08: kit de mazmorra «ciénaga» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz08/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_huaca.glb`, `arte/blender/mazmorra_huaca.blend`, `scripts/blender/mazmorra_huaca.py` | CDX-MAZ-09: kit de mazmorra «huaca» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz09/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/mazmorra_lava.glb`, `arte/blender/mazmorra_lava.blend`, `scripts/blender/mazmorra_lava.py` | CDX-MAZ-10: kit de mazmorra «fragua de basalto» (19 piezas: suelos, muros, esquinas, remate, marco de puerta, escaleras, luz y seis adornos) modelado por Codex en Blender 5.2 con su script; relieve procedural propio dentro del GLB. Entrega en `work/codex-cdxmaz10/` | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin modelos ni imágenes externas. Integrado por Claude; aspecto provisional hasta la revisión del creador |
| 2026-12-24 | `assets/models/heroes_vroid/{cazador,centinela,oraculo}{,_f}.glb` y sus `arte/blender/heroes_vroid/*.blend` (sustituyen a los anteriores) | CDX-PUL-01 (e): cuatro caras y cuatro peinados distintos para los seis héroes, trabajados en Blender sobre los modelos ya registrados. A las tres mujeres se les quitó el rubor pintado en la textura con `scripts/blender/quitar_rubor_heroes.py`, para que lo ponga el juego | Codex (modelado) + Claude (rubor e integración) | Propia del proyecto sobre la base CC0 1.0 de pixiv/VRoid, registrada en las filas de 2026-12-18 y 2026-12-19 | Provisional. Capturas en `work/claude-creador/qa-nav/shots/despues/` |
| 2026-12-24 | `assets/audio/music/navidad/nochebuena_en_el_portal.ogg` | Composición propia escrita en Python: `work/claude-navidad-musica/musica/navidad.py`. Renderizada con sfizz y VS Chamber Orchestra 2 Community Edition; acordeón, guitarra, coro y percusión con GeneralUser GS 2.0.3 de S. Christian Collins; sala de convolución propia; −16 LUFS; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto; muestras VSCO 2 CE CC0 1.0; GeneralUser GS permite usar sin restricción la música creada con el banco | AUD-PUL-02, PROPUESTA: tema del mapa de Navidad, 100,8 s en bucle. Melodía nueva. Nombre provisional |
| 2026-12-24 | `assets/icons/items/rename_draught.png`, `assets/icons/items/dye_draught.png`, `assets/icons/items/body_draught.png` | Composición determinista original con `scripts/art/render_item_icons.py` (Pillow); sin imágenes externas ni fuentes | FrankmanGames + Claude | Propia del proyecto | POCIMAS-ASPECTO: pócimas de nombre, colores y cuerpo. PROPUESTA hasta revisión visual del creador |
| 2026-12-24 | `assets/audio/ambience/navidad_plaza.ogg` | Síntesis propia (viento, lumbre y chispas con ruido filtrado) y toques sueltos de glockenspiel de VS Chamber Orchestra 2 CE: `work/claude-navidad-musica/musica/navidad.py ambiente`; −26 LUFS; Ogg/Opus 48 kHz | FrankmanGames + Claude | Propia del proyecto; muestras CC0 1.0 | AUD-PUL-02, PROPUESTA: ambiente del mapa de Navidad, 60 s en bucle |
| 2026-12-24 | `assets/audio/music/guardian/musica1_propia.ogg`, `assets/audio/music/pueblo/fiesta_en_el_atrio.ogg` (sustituyen a los de 2026-11-19) | Los mismos másteres, recortados en el compás y con la cola sumada al principio: `work/claude-navidad-musica/musica/bucles.py`. Misma composición, mezcla y volumen; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | La de la fila de 2026-11-19 | AUD-PUL-02: quita 3,3 s de silencio y un hueco de 1,6 s al repetir |
| 2026-12-22 | `assets/models/heroes_vroid/{cazador,cazador_f,centinela,centinela_f,oraculo,oraculo_f}.glb` (sustituyen a los de CDX-PUL-01b), `arte/blender/heroes_vroid/{cazador,cazador_f,centinela,centinela_f,oraculo,oraculo_f}.blend` | CDX-PUL-01c, pelo bajo capucha: Codex añade en Blender, por código propio (`work/codex-cdxpul01/pelo-capucha/modelar.py`), las variantes `Pelo_{short,long,bun}_capucha`, que son los peinados ya registrados, comprimidos bajo las dos capuchas de `equipo.glb`. Parte de los GLB de CDX-PUL-01b: los de cazador_f, centinela, centinela_f y oraculo_f llevan además su revisión de anatomía y atuendo (`work/codex-cdxpul01/ropa/revision-anatomia/`); cazador y oraculo, la primera entrega. Sin texturas ni assets de terceros nuevos (base CC0 de pixiv/VRoid, registrada más abajo) | FrankmanGames / Codex | Propia del proyecto (edición); la base sigue CC0-1.0 | El coordinador pidió la integración el 2026-12-22. Donantes intactos: mismos UV, pesos, índices, 68 huesos y 18 clips (`work/codex-cdxpul01/pelo-capucha/validacion.log`). SHA-256 de los GLB: cazador `63431721…d434`, cazador_f `b7ceeb11…ef03`, centinela `06ec8abe…a043`, centinela_f `8159080c…a11a`, oraculo `c2e3af2a…036c`, oraculo_f `2fa3f1af…a1e2`; completos, con los `.blend`, en `work/claude-pers-pul-01/capucha01c/hashes.txt` |
| 2026-12-22 | `assets/models/heroes_vroid/{cazador,cazador_f,centinela,centinela_f,oraculo,oraculo_f}.glb` (sustituyen a los anteriores), `arte/blender/heroes_vroid/{cazador,cazador_f,centinela,centinela_f,oraculo,oraculo_f}.blend` | CDX-PUL-01b, pulido de ropa de los seis héroes VRoid hecho en Blender por Codex sobre los modelos ya registrados más abajo (base CC0 de pixiv/VRoid): costuras (`Costura_<héroe>`), paños nuevos del Cazador (`Cazador_pano:cloth|trim`), y tres texturas nuevas incrustadas en los GLB: `normal_tela.png` y `normal_cuero.png`, generadas por código propio (`work/codex-cdxpul01/ropa/crear_normales.py`, ruido y senos con numpy), y `base_tela_panos.png`, pintada para el proyecto. Sin assets de terceros nuevos | FrankmanGames / Codex | Propia del proyecto (edición); la base sigue CC0-1.0 | Integración pedida por el coordinador el 2026-12-22 dentro de PERS-PUL-01. Mismos nombres de malla, 68 huesos y 18 clips idénticos (`work/codex-cdxpul01/ropa/validacion.log`, comparación propia en `work/claude-pers-pul-01/ropa/`). SHA-256 de los GLB: cazador `2501107e…6cb7`, cazador_f `464d4c99…e50b`, centinela `1c0d78d0…a5a7`, centinela_f `14a98911…8703`, oraculo `746a30ec…b0ae`, oraculo_f `0b28faa2…ef370`; completos con los `.blend` en `work/claude-pers-pul-01/ropa/hashes.txt`. No se copian los `.blend1` |
| 2026-12-22 | `assets/models/estanque.glb`, `assets/models/peces/fish_lantern.glb`, `assets/models/peces/fish_moon_snook.glb`, `assets/models/peces/fish_moss_carp.glb`, `assets/models/peces/fish_night_snapper.glb`, `assets/models/peces/fish_silver_perch.glb`, `assets/models/peces/fish_storm_eel.glb`, `arte/blender/estanque/*.blend` | CDX-PN1-02: kit del estanque (seis orillas, piedras, rocas con musgo, juncos, lirios, nenúfares) y seis peces con clips nadar/picar/huir, modelados desde cero en Blender (entrega de Codex en `work/codex-cdxpn1-02/`). `estanque.glb` junta las piezas del kit, una malla por pieza, con `scripts/integrar_estanque.py`; los peces se copian sin cambios. Sin assets de terceros | FrankmanGames / Codex | Propia del proyecto | Estanque de Iguanera (`src/render/pondKit.ts`, `src/render/pondFish.ts`) |
| 2026-12-22 | `assets/models/taller_pescadores_iguanera_exterior.glb`, `assets/models/taller_pescadores_iguanera_interior.glb`, `assets/icons/map/taller_pescadores.png`, `arte/blender/taller_pescadores/*.blend` | CDX-PN1-03: taller de pescadores de Iguanera (exterior con letrero, interior con tres mesas de oficio) e icono del mapa, modelados desde cero en Blender (entrega de Codex) | FrankmanGames / Codex | Propia del proyecto | Hito de Iguanera (`vegetation.json`), sala `pescadores` (`houseScene.ts`), icono `fishery` del mapa |
| 2026-12-22 | `assets/models/buho_skins.glb`, `assets/models/tortuga_skins.glb`, `arte/blender/buho_skins.blend`, `arte/blender/tortuga_skins.blend` | Conceptos originales aprobados por el creador, Pixal3D local y Blender (entrega de Codex en `work/codex-mascotas-skins/`, con los pesos corregidos de CDX-PUL-01a en `work/codex-cdxpul01/`); sin assets de terceros. Búho (`pet.archivist_owl`) y tortuga (`pet.moss_turtle`) con rig propio, clips Reposo, Correr, Atacar, Golpeado y Morir, y seis skins cada uno como `KHR_materials_variants` (B01–B06, T01–T06) | FrankmanGames / Codex | Propia del proyecto | Integración autorizada por el creador el 2026-12-22 («Sí, intégralas»); sustituyen a `buho.glb` y `tortuga.glb` solo para las mascotas. Unos 26 000 triángulos y siete texturas de 1536 px por GLB. SHA-256: buho_skins.glb `f88616a5…83e2`, tortuga_skins.glb `99f99470…3ad2`, buho_skins.blend `4b4846ca…b992`, tortuga_skins.blend `7798dfb7…7f6c` (completos en `work/claude-pn1-inicio/masc-skins/hashes.txt`). Nombres de skin provisionales |
| 2026-12-22 | `assets/models/mision/mision_available.glb`, `assets/models/mision/mision_ready.glb`, `assets/models/mision/mision_active.glb`, `arte/blender/mision_available.blend`, `arte/blender/mision_ready.blend`, `arte/blender/mision_active.blend` | Modelado procedural desde cero en Blender 5.2 (CDX-PN1-01): sellos de misión «!», «?» dorado y «?» apagado con trazo vectorial propio de gancho, aguja y gema, en relieve de esmalte, metal y bisel; sin fuentes tipográficas, imágenes ni modelos externos | FrankmanGames + Codex | Propia del proyecto | 432 triángulos («!») y 1 436 («?»), sólidos cerrados, clips `giro` y `vaiven` (el juego anima por código). Entrega y validación en `work/codex-cdxpn1-01/`; integrados por la sesión Claude PN1 |
| 2026-12-20 | `assets/models/sets/iguanera/cazador.glb`, `assets/models/sets/iguanera/cazador_f.glb`, `assets/models/sets/iguanera/centinela.glb`, `assets/models/sets/iguanera/centinela_f.glb`, `assets/models/sets/iguanera/oraculo.glb`, `assets/models/sets/iguanera/oraculo_f.glb`, `assets/icons/items/iguanera_head.png`, `assets/icons/items/iguanera_back.png`, `assets/icons/items/iguanera_amulet.png`, `assets/icons/items/iguanera_waist.png`, `assets/icons/items/iguanera_feet.png`, `assets/icons/items/iguanera_ring.png`, dos piezas de respaldo añadidas a `assets/models/equipo.glb` | CDX-PN1-04: atuendo original de palma, cuero, bronce y jade, realizado en Blender sobre las medidas de los seis héroes VRoid propios. Las botas reutilizan la geometría ajustada de los héroes del proyecto. Texturas y render de iconos realizados para este conjunto. | FrankmanGames + Codex | Propia del proyecto (base VRoid CC0) | Editables, generador, revisión y validación en `work/codex-cdxpn1-04/`. Prueba visual sin balance ni recompensas. |
| 2026-12-19 | `assets/models/heroes_vroid/oraculo.glb`, `arte/blender/heroes_vroid/oraculo.blend` | Oráculo masculino derivado de la base VRoid CC0 `HairSample_Male`, conservando la anatomía del piloto masculino y adaptando el rig exacto y los 18 clips de `assets/models/heroes_h/oraculo.glb`. Túnica, faldones, mangas de campana, faja textil, medallón de tormenta en relieve y pendientes originales, modelados y ajustados en Blender. | pixiv/VRoid Project (base CC0); FrankmanGames + Codex (adaptación y atuendo) | CC0-1.0 (base) / propia del proyecto (edición) | Cuatro vueltas de modelado y renders en `work/codex-oraculo-vroid/hombre/`; contrato de rig en `work/codex-oraculo-vroid/contrato.py`. |
| 2026-12-18 | `assets/models/heroes_vroid/cazador_f.glb` | CDX-PJ-V2, piloto autorizado en juego: adaptación escultórica y de indumentaria en Blender de la base histórica `HairSample_Female` de VRoid Studio (CC0 comprobada en metadatos del VRM y [documentación de pixiv](https://vroid.pixiv.help/hc/en-us/articles/4402614652569)). Base de estudio: `work/codex-pj-v2/base-vroid-cc0.vrm`, SHA-256 `adfd242317aaabc773f31f7fff7b013979fbb5baa47e97427a78913d9cb4e979`. Edición, UV derivadas y variantes propias; esqueleto y 18 clips de `assets/models/heroes_m/cazador_f.glb` conservados literalmente. | pixiv/VRoid Project (base CC0); FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Cazadora femenina de prueba solicitada por el creador; editable y evidencia inicial en `work/codex-pj-v2/pulido-anatomia/final/`, revisión de anatomía en `work/codex-pj-v2/pulido-pecho/rev2/`, exportación de personalización en `work/codex-pj-v2/personalizacion/`; carcaj, flechas e insignia originales de clase creados en Blender, revisión `work/codex-pj-v2/identidad/final/`. Tripo se usó únicamente como estudio visual.; material de iris estable conservando el HEX (`work/codex-vanguardia-vroid/ojos_final.py`). Revisión común de 5.356 vértices, esqueleto y pesos idénticos a las tres clases femeninas; fuente `arte/blender/heroes_vroid/base_femenina.blend`. |
| 2026-12-18 | `assets/models/heroes_vroid/cazador.glb` | CDX-PJ-V2, segunda aplicación del método VRoid: `HairSample_Male` de pixiv/VRoid Studio (CC0 confirmada en metadatos del VRM y [documentación de pixiv](https://vroid.pixiv.help/hc/en-us/articles/4402614652569)). Base `work/codex-cazador-vroid/base-masculina-cc0.vrm`, SHA-256 `7aeca142dabbc26ba0f5b9c998c8f3cb6df341287d67788427ac837223785a3f`. Adaptación anatómica, cabello, tela, accesorios y variantes en Blender. Conserva literalmente el esqueleto y los 18 clips de `assets/models/heroes_h/cazador.glb`. | pixiv/VRoid Project (base CC0); FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Cazador masculino de prueba, editable y comprobaciones en `work/codex-cazador-vroid/`, revisión de colores y rostro en `work/codex-cazador-vroid/personalizacion/`; cinturón ajustado, camisa textil separada y carcaj, flechas e insignia originales en `work/codex-cazador-vroid/identidad/final/`.; material de iris estable conservando el HEX (`work/codex-vanguardia-vroid/ojos_final.py`). |
| 2026-12-18 | `assets/models/heroes_vroid/centinela.glb` | Vanguardia de Brasa masculina, adaptación propia en Blender sobre la base histórica CC0 `HairSample_Male` de pixiv/VRoid, comprobada y registrada en `work/codex-cazador-vroid/base-masculina-cc0.licencia.json`. Anatomía, chaleco, camisa, faja, paños, protectores e insignia modelados para el Centinela; rig de `assets/models/heroes_h/centinela.glb` y 18 clips conservados literalmente. | pixiv/VRoid Project (base CC0); FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Piloto visual, editable y renders en `work/codex-vanguardia-vroid/hombre/final/`.; material de iris estable conservando el HEX (`work/codex-vanguardia-vroid/ojos_final.py`). |
| 2026-12-18 | `assets/models/heroes_vroid/centinela_f.glb` | Vanguardia de Brasa femenina, reconstrucción anatómica continua en Blender sobre `HairSample_Female`, base CC0 de pixiv/VRoid registrada en `work/codex-pj-v2/base-vroid-licencia.json`. La topología de origen conserva 5.356 vértices y se reviste con prendas independientes. Rig de `assets/models/heroes_m/centinela_f.glb` y 18 clips conservados literalmente. | pixiv/VRoid Project (base CC0); FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Base anatómica en `work/codex-vanguardia-vroid/mujer/cuerpo/cuerpo-v3/`, modelo vestido en `work/codex-vanguardia-vroid/mujer/final/`.; material de iris estable conservando el HEX (`work/codex-vanguardia-vroid/ojos_final.py`). Revisión común de 5.356 vértices, esqueleto y pesos idénticos a las tres clases femeninas; fuente `arte/blender/heroes_vroid/base_femenina.blend`. |
| 2026-12-18 | `arte/blender/heroes_vroid/base_femenina.blend` | Base anatómica femenina común, adaptada en Blender de la malla histórica CC0 `HairSample_Female` de VRoid Studio; 5.356 vértices, pesos de rig FrankmanGames y dos morfos editables. | pixiv/VRoid Project (base) y FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Editable común, reutilizado en las tres clases; evidencia `work/codex-personajes-comunes/base/`. |
| 2026-12-18 | `assets/models/heroes_vroid/oraculo_f.glb` | Oráculo femenina de prueba, cuerpo común VRoid CC0 y atuendo, rostro, cabello e insignia de tormenta adaptados en Blender. Rig y 18 clips idénticos a `assets/models/heroes_m/oraculo_f.glb`. | pixiv/VRoid Project (base) y FrankmanGames + Codex (adaptación) | CC0-1.0 (base) / propia del proyecto (edición) | Renders, editable y validación en `work/codex-personajes-comunes/oraculo/`. |
| 2026-12-13 | `assets/models/piedra_viaje.glb`, `assets/textures/piedra_viaje_albedo.png`, `assets/textures/piedra_viaje_normal.png`, `scripts/integrar_piedra_viaje.py` | Integración de CDX-BLENDER-03: `scripts/integrar_piedra_viaje.py` copia la geometría de `work/codex-cdxblender03/piedra_viaje.glb` (nodos `pv_base` y `pv_cristal`, sin materiales ni imágenes) y saca a `assets/textures/` el color y el relieve del atlas de Codex. El ORM no se usa: `stoneView` pinta con material estándar. Comprobado en Electron con las caras ocultas descartadas (`work/claude-pj04/piedra4.jpg`) | FrankmanGames + Codex; integración de Claude | Propia del proyecto | Sustituye a la versión tallada de CDX-BLENDER-02 |
| 2026-12-13 | `assets/models/sets/diablica_espeja/centinela.glb`, `assets/models/sets/diablica_espeja/centinela_f.glb`, `assets/models/sets/diablica_espeja/oraculo.glb`, `assets/models/sets/diablica_espeja/oraculo_f.glb`, `assets/models/sets/diablica_espeja/cazador.glb`, `assets/models/sets/diablica_espeja/cazador_f.glb`, `assets/models/heroes_h/centinela.glb`, `assets/models/heroes_h/oraculo.glb`, `assets/models/heroes_h/cazador.glb`, `assets/models/heroes_m/centinela_f.glb`, `assets/models/heroes_m/oraculo_f.glb`, `assets/models/heroes_m/cazador_f.glb`, `arte/blender/diablica_espeja_set/centinela.blend`, `arte/blender/diablica_espeja_set/centinela_f.blend`, `arte/blender/diablica_espeja_set/oraculo.blend`, `arte/blender/diablica_espeja_set/oraculo_f.blend`, `arte/blender/diablica_espeja_set/cazador.blend`, `arte/blender/diablica_espeja_set/cazador_f.blend`, `arte/blender/personajes_pj01/centinela.blend`, `arte/blender/personajes_pj01/centinela_f.blend`, `arte/blender/personajes_pj01/oraculo.blend`, `arte/blender/personajes_pj01/oraculo_f.blend`, `arte/blender/personajes_pj01/cazador.blend`, `arte/blender/personajes_pj01/cazador_f.blend` | Nueva versión de los seis sets de La Diablica Espeja y de los seis cuerpos de héroe (CDX-PJ-10 y CDX-PJ-11): falda de campana redonda, hombros de mujer, cintas del tocado pegadas y cuello del tono de la cara. Hecha en Blender sobre los modelos propios anteriores (`scripts/blender/pulir_diablica_espeja.py`) | FrankmanGames + Codex; integración de Claude | Propia del proyecto | Sustituye a las versiones anteriores en las mismas rutas |
| 2026-12-13 | `assets/models/aguila_arpia.glb`, `assets/models/montura_arpia.glb`, `assets/models/falcopama_v3.glb`, `arte/blender/aguila_arpia.blend`, `arte/blender/montura_arpia.blend`, `arte/blender/falcopama_v3.blend` | Revisión anime de las arpías y ajuste de proporciones de la Falcopama (CDX-MASC-01 y CDX-MASC-02): cráneo, ojos, pico, gorguera, coberteras y timoneras nuevas, hechas en Blender sobre los modelos propios anteriores (`work/codex-monturas-anime/remodelar.py`). Texturas incrustadas pintadas por Codex | FrankmanGames + Codex; integración de Claude | Propia del proyecto | Sustituye a las versiones anteriores en las mismas rutas |
| 2026-12-13 | Candidato `work/codex-cdxblender03/piedra_viaje.glb`, editable `piedra_viaje.blend` y atlas `piedra_albedo.png`, `piedra_normal.png`, `piedra_orm.png` | CDX-BLENDER-03. Geometría revisada en Blender 5.2 y mapas procedurales originales generados con `scripts/blender/texturas_piedra_viaje.py`. Sin archivos de terceros | FrankmanGames + Codex | Propia del proyecto | Candidato para revisión visual e integración. Materiales y texturas embebidos en el GLB |
| 2026-12-12 | `assets/models/sets/diablica_espeja/cazador.glb`, `assets/models/sets/diablica_espeja/centinela.glb`, `assets/models/sets/diablica_espeja/oraculo.glb`, `assets/models/sets/diablica_espeja/cazador_f.glb`, `assets/models/sets/diablica_espeja/centinela_f.glb`, `assets/models/sets/diablica_espeja/oraculo_f.glb` (sustituidos), `arte/blender/diablica_espeja_set/*.blend` | CDX-PJ-04: tocado rehecho por Codex con `scripts/blender/ajustar_tocado_diablica.py` (`work/codex-cdxpj04/`), para que se vea la cara. En las tres heroínas, Claude unió ese tocado con la blusa redondeada de CDX-PJ-01 (`work/codex-cdxpj01-redondeo/`) usando `replace_head` de ese mismo script (`work/claude-pj04/fusionar.py`, `editables.py`) | FrankmanGames + Codex | Propia del proyecto | Mismas ocho piezas, huesos y nombres que la fila del 2026-12-10 |
| 2026-12-12 | `assets/models/heroes_m/cazador_f.glb`, `assets/models/heroes_m/centinela_f.glb`, `assets/models/heroes_m/oraculo_f.glb` (sustituidos), `arte/blender/personajes_pj01/*_f.blend` | CDX-PJ-01 (redondeo): torso femenino suavizado por Codex con `scripts/blender/redondear_torso_heroina.py` (`work/codex-cdxpj01-redondeo/`) | FrankmanGames + Codex; Quaternius (base) | Propia del proyecto sobre base CC0 | Mismos huesos, clips y mallas que la fila del 2026-12-10 |
| 2026-12-10 | `assets/models/sets/diablica_espeja/cazador.glb`, `assets/models/sets/diablica_espeja/centinela.glb`, `assets/models/sets/diablica_espeja/oraculo.glb`, `assets/models/sets/diablica_espeja/cazador_f.glb`, `assets/models/sets/diablica_espeja/centinela_f.glb`, `assets/models/sets/diablica_espeja/oraculo_f.glb`, `arte/blender/diablica_espeja_set/*.blend` | CDX-PJ-02: ajuar de la Diablica Espeja ajustado por Codex en Blender 5.2 con `scripts/blender/ajustar_diablica_espeja.py` a los cuerpos de CDX-PJ-01 (los `*-piezas.glb` de `work/codex-cdxpj02/`). Ocho piezas con piel sobre el esqueleto del héroe más 13 controles `de_*`; el movimiento de cintas, falda y paneles lo repite el juego con `src/render/characters/setCordsMath.ts`. Parte de la geometría del ajuar procede de `assets/models/equipo.glb` (modelo propio) | FrankmanGames + Codex | Propia del proyecto | Creador 2026-12-10, provisional hasta su visto bueno. Contacto medido en 822 poses (`work/codex-cdxpj02/contacto-final.json`); `validar_ajuste_diablica_espeja.py` en verde |
| 2026-12-10 | `assets/models/heroes_h/{centinela,oraculo,cazador}.glb`, `assets/models/heroes_m/{centinela,oraculo,cazador}_f.glb`, `assets/models/personaje.glb` (sustituidos), `arte/blender/personajes_pj01/*.blend` | CDX-PJ-01: cuerpos pulidos por Codex en Blender 5.2 con `scripts/blender/fg_cuerpo_base.py` y `personajes_pulidos.py` (cuello y hombro, ropa base lisa, peinados, manos, botas, proporciones, cadera y pecho de las heroínas) sobre los modelos anteriores (ver filas de REB-20, REB-13 y PJ-H04: base Quaternius CC0) | FrankmanGames + Codex; Quaternius (base) | Propia del proyecto sobre piezas CC0 | Creador 2026-12-10, provisional hasta su visto bueno. Mismos 68 huesos y 18 clips (16 huesos y 16 clips en `personaje.glb`); 14 427–16 144 triángulos por héroe. `validar_personajes_pulidos.py` en verde; evidencia en `work/codex-cdxpj01/` |
| 2026-12-10 | `assets/models/mazmorra.glb` (sustituido), `assets/textures/muro_piedra.png`, `arte/blender/mazmorra_pulido.blend` | CDX-MAZ-00b: kit base de la cripta pulido por Codex en Blender 5.2 con `scripts/blender/mazmorra_pulido.py` (`work/codex-cdxmaz00b/`). Muro, esquinas y remate con hiladas continuas entre módulos, cara suelta `d_muro_cara` nueva; antorcha, vela, grupo de velas y candelabro rehechos. Los 55 nodos anteriores se conservan. `muro_piedra.png` es grano de piedra original sin juntas (copia de `muro-piedra-micro.png`) | FrankmanGames + Codex | Propia del proyecto | Integrado por Claude el 2026-12-10 con el montaje que Codex probó en el visor (`montaje-previa.mjs`). Provisional hasta la revisión visual del creador |
| 2026-12-10 | `assets/models/hada_vela.glb`, `assets/models/hada_semilla.glb`, `arte/blender/hada_vela.blend`, `arte/blender/hada_semilla.blend` | CDX-HADA-02: skins «Espíritu de vela» y «Semilla alada» del hada guía, modeladas y animadas por Codex desde cero en Blender 5.2 con `scripts/blender/hada_skins.py` (`work/codex-cdxhada02/`). Mismos nodos y clips que `hada_guia.glb` (`hada_nucleo` blanco; `Revolotear`, `Fijar`, `Reposo`); cuerpo gris neutro que el juego tiñe con el color elegido. Vela 1.394 y semilla 1.460 triángulos, 25 cm. Copiadas sin cambios | FrankmanGames + Codex | Propia del proyecto | HADA-02, autorizada por el creador el 2026-12-10. Provisionales hasta su revisión visual |
| 2026-12-09 | `assets/models/naturaleza_modular.glb` (sustituido), `arte/blender/naturaleza_suelta.blend` | CDX-VIEJO-05: geometría y color por vértice originales de Blender 5.2, con corteza, musgo y máscaras de fractura procedurales empaquetados en el editable. Regenera `scripts/blender/naturaleza_suelta.py`. | FrankmanGames + Codex | Propia del proyecto | Autorizado en el juego por el creador el 2026-12-09 («ve terminando e integralo en el juego que lo quiero probar»). Los 12 nodos originales conservan cotas y origen. El mundo usa los cinco nodos ya emplazados en Iguanera. |
| 2026-12-09 | `assets/models/hada_guia.glb` | CDX-HADA-01: hada guía (cocuyo), modelada y animada por Codex desde cero en Blender 5.2 con `scripts/blender/hada_guia.py` (`work/codex-cdxhada01/`). Nodos `hada_nucleo` (emisivo, lo tiñe el juego), `hada_cuerpo`, `hada_ala_der` y `hada_ala_izq`; clips `Revolotear`, `Fijar` y `Reposo`. Copiada sin cambios | FrankmanGames + Codex | Propia del proyecto | HADA-01, autorizada por el creador el 2026-12-09 («si crea la tarea del hada para ver como queda»). Pendiente de su elección entre las tres variantes de la lámina |
| 2026-12-09 | `assets/icons/items/resource_tonic.png` (sustituido) | Regenerado con `scripts/art/render_item_icons.py`: el líquido de las pociones sale de su efecto (`liquid_for` en `scripts/art/icon_primitives.py`); vida roja, recurso ámbar dorado (242, 182, 50), por orden del creador (2026-12-09) | FrankmanGames + Claude | Propia del proyecto | Mismo frasco y composición; solo cambia el color del líquido. Evidencia en `work/claude-pociones/antes-despues.png` |
| 2026-12-09 | `assets/models/mazmorra.glb` (sustituido) | Kit base de la mazmorra rehecho por Codex en Blender (CDX-MAZ-00, commit 63cc3abb): muro, remate, esquinas exterior e interior, escaleras de bajada y subida, antorcha y llamas `d_llama*`, velas, grupo de velas, candelabro, caja, barril, saco, montón de sacos, poste de farol y telaraña, con color horneado por vértice | FrankmanGames + Codex | Propia del proyecto | Primitivas propias, sin imágenes ni modelos externos; las capturas de FATE del creador fueron sólo idea de ambiente (clean-room). Copia del GLB anterior en `work/claude-mazmorra/antes/` |
| 2026-12-09 | `assets/models/casa.glb`, `assets/models/casa_dorada.glb`, `assets/models/iglesia.glb`, `assets/models/pozo.glb`, `assets/models/trapiche.glb`, `assets/models/farola.glb`, `assets/models/estandarte.glb`, `assets/models/estandarte_castillo.glb`, `assets/models/castillo.glb` (sustituidos) | CDX-VIEJO-01: remodelados por Codex desde cero en Blender 5.2 a partir de láminas propias (`work/codex-cdxviejo01/`, commits 02f368a8 y anteriores). Mismos nodos y clips; color por vértice | FrankmanGames + Codex | Propia del proyecto | Integrados por Claude el 2026-12-09. Los LOD de Codex no se integran: el juego aún no tiene LOD para estos modelos |
| 2026-12-09 | `assets/models/lancha.glb`, `assets/models/escenografia_regional.glb` (sustituidos) | CDX-VIEJO-02: lancha y ribera de Iguanera remodeladas por Codex en Blender 5.2 (`work/codex-cdxviejo02/`, commit 292b52ef) | FrankmanGames + Codex | Propia del proyecto | Mismos nodos; integrados el 2026-12-09 |
| 2026-12-09 | `assets/models/utileria.glb` (sustituido) | CDX-VIEJO-03: utilería del pueblo remodelada por Codex en Blender 5.2 (`work/codex-cdxviejo03/`, commit ab13edba) | FrankmanGames + Codex | Propia del proyecto | Mismos nodos; integrado el 2026-12-09 |
| 2026-12-09 | `assets/models/objetos.glb`, `assets/models/cofre.glb` (sustituidos) | CDX-VIEJO-04: objetos del mundo y cofre remodelados por Codex en Blender 5.2 (`work/codex-cdxviejo04/`, commit fedbf341) | FrankmanGames + Codex | Propia del proyecto | Mismos nodos y clips. El color por vértice de objetos.glb es una máscara gris de sombreado que multiplica los tintes del código; pasa por la corrección gamma de `src/render/staticModels.ts` |
| 2026-12-09 | `assets/models/piedra_viaje.glb`, `scripts/integrar_piedra_viaje.py` | La Piedra Pintada tallada de Codex (`work/codex-cdxblender02/tallada/`, `scripts/blender/piedra_viaje.py`) pasa a ser el modelo de todas las Piedras de viaje. El script renombra las mallas a `pv_base` y `pv_cristal` y quita las transformaciones de los nodos. Sustituye al hito provisional piedra_candidata_3.glb, que se retira | FrankmanGames + Codex | Propia del proyecto | Creador 2026-12-09 («ponla en todas»). Piso caminable; pilares y altar sólidos |
| 2026-12-09 | piedra_candidata_3.glb (retirado el 2026-12-09; ahora es `assets/models/piedra_viaje.glb`) | Piedra Pintada tallada, modelada por Codex desde cero con `scripts/blender/piedra_viaje.py` (`work/codex-cdxblender02/tallada/`). `scripts/integrar_piedra_candidatas.py` sube el cristal a 1,6 m y pasa el color por vértice a gamma | FrankmanGames + Codex | Propia del proyecto | Elegida por el creador el 2026-12-09 entre tres versiones (la primera y la monumental se retiraron del juego) |
| 2026-12-09 | Revisión de `arte/blender/piedra_viaje.blend` y `scripts/blender/piedra_viaje.py`, candidato `work/codex-cdxblender02/tallada/piedra_viaje.glb` | CDX-BLENDER-02. Pavimento, surcos y cuatro pilares modelados en Blender 5.2. Color procedural por vértice. Sin archivos externos | FrankmanGames + Codex | Propia del proyecto | La comparación de escala usa seis héroes propios en una escena de revisión. Los héroes quedan fuera del GLB de la piedra |
| 2026-12-09 | Revisión de `arte/blender/piedra_viaje.blend` y `scripts/blender/piedra_viaje.py`, candidato `work/codex-cdxblender02/monumental/piedra_viaje.glb` | CDX-BLENDER-02. Ampliación original en Blender 5.2 con cuatro monolitos biselados e incrustaciones de color por vértice. Sin archivos externos | FrankmanGames + Codex | Propia del proyecto | Revisión monumental pedida por el creador. Conserva el pivote del cristal y el espacio del anillo del juego |
| 2026-12-18 | `assets/icons/items/fairy_jar.png` | Composición determinista original con `scripts/art/render_item_icons.py` (Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | PN1-26: frasco del hada (premio de «Lo que hay bajo el cerro»), con un líquido verde luz propio del uso `unlockFairy` en `icon_primitives.py`. PROPUESTA hasta revisión visual del creador. |
| 2026-12-27 | `assets/icons/items/q_estrella_navidad.png`, `scripts/art/icono_estrella_navidad.py` | Composición determinista original (Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | Estrella de papel de la misión de Navidad. PNG RGBA 256×256. Las tres familias de Navidad reutilizan modelos ya registrados, con otra paleta |
| 2026-12-18 | `assets/icons/items/q_pesa_chabela.png`, `assets/icons/items/q_campanita_cura.png`, `assets/icons/items/q_dentadura_tito.png`, `assets/icons/items/q_dibujo_duendes.png` | Composición determinista original con `scripts/art/render_item_icons.py` (Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | PN1-12: objetos de misión de «Piedras de día», provisionales hasta un pase de arte |
| 2026-12-20 | `assets/icons/items/cueva_key.png` | Composición determinista original con `scripts/art/render_item_icons.py` (Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | PN1-26c: llave de la Cueva de los Cocuyos. Sale de la familia de llaves del generador, muy parecida a `crypt_key.png`; PROPUESTA hasta revisión visual del creador. |
| 2026-12-09 | `arte/blender/piedra_viaje.blend`, `scripts/blender/piedra_viaje.py`, candidato `work/codex-cdxblender02/piedra_viaje.glb` | CDX-BLENDER-02. Malla original en Blender 5.2 con petroglifos propios en relieve, color por vértice y cristal facetado. Sin archivos externos | FrankmanGames + Codex | Propia del proyecto | Pedestal y cristal de la Piedra Pintada del teletransporte. Candidato para integración |
| 2026-12-09 | `assets/models/arboles_costa.glb`, `assets/textures/cocotero_corteza.png`, `assets/textures/cocotero_corteza_normal.png`, `assets/textures/mangle_corteza.png`, `assets/textures/mangle_corteza_normal.png`, `assets/textures/guacimo_corteza.png`, `assets/textures/guacimo_corteza_normal.png`, `assets/textures/ceiba_corteza.png`, `assets/textures/ceiba_corteza_normal.png`, `assets/textures/uvero_corteza.png`, `assets/textures/uvero_corteza_normal.png`, `assets/textures/almendro_playa_corteza.png`, `assets/textures/almendro_playa_corteza_normal.png`, `assets/textures/palma_real_corteza.png`, `assets/textures/palma_real_corteza_normal.png`, `assets/textures/palma_abanico_corteza.png`, `assets/textures/palma_abanico_corteza_normal.png` | Árboles modelados por Codex desde cero en Blender (`work/codex-cdxcocotero/cocotero.py`, `work/codex-cdxmangle/mangle.py`, `scripts/blender/arboles_panama.py`, lote en `work/codex-cdxarbol01/lote/`). Los une sin tocar geometría `scripts/integrar_arboles_codex.py`. Cortezas: albedo y relieve procedurales de 512 × 512 | FrankmanGames + Codex | Propia del proyecto | CDX-VEG-02: cocotero (sustituye la palma vieja), mangle nuevo, guácimo, ceiba, uvero, almendro de playa, palma real y palma de abanico; tres portes cada uno |
| 2026-12-18 | `assets/models/vegetacion_codex.glb`, `assets/textures/roble_corteza.png`, `assets/textures/roble_corteza_normal.png`, `assets/textures/cipres_corteza.png`, `assets/textures/cipres_corteza_normal.png`, `assets/textures/cuipo_corteza.png`, `assets/textures/cuipo_corteza_normal.png`, `assets/textures/platano_corteza.png`, `assets/textures/platano_corteza_normal.png` | Roble, ciprés, plátano, cafeto, caña, arbusto, flor, cuipo y heliconia modelados por Codex desde cero en Blender (`scripts/blender/vegetacion_reemplazos.py`, editables y GLB en `work/codex-cdxveg02/`), tres portes cada uno. Los une sin tocar geometría `scripts/integrar_arboles_codex.py interior`. Cortezas: albedo y relieve procedurales de 512 × 512 | FrankmanGames + Codex | Propia del proyecto | PN1-22: sustituyen las piezas genéricas de `vegetacion.glb` en el dispersor |
| 2026-12-09 | `assets/textures/suelo/pasto_sabana-a.png`, `assets/textures/suelo/pasto_sabana-b.png`, `assets/textures/suelo/pasto_sabana-c.png`, `assets/textures/suelo/sendero-a.png`, `assets/textures/suelo/sendero-b.png`, `assets/textures/suelo/sendero-c.png`, `assets/textures/suelo/arena_seca-a.png`, `assets/textures/suelo/arena_seca-b.png`, `assets/textures/suelo/arena_seca-c.png`, `assets/textures/suelo/arena_humeda-a.png`, `assets/textures/suelo/arena_humeda-b.png`, `assets/textures/suelo/arena_humeda-c.png`, `assets/textures/suelo/hojarasca-a.png`, `assets/textures/suelo/hojarasca-b.png`, `assets/textures/suelo/hojarasca-c.png`, `assets/textures/suelo/roca_costera-a.png`, `assets/textures/suelo/roca_costera-b.png`, `assets/textures/suelo/roca_costera-c.png`, `assets/textures/repetibles/corteza-a.png`, `assets/textures/repetibles/corteza-b.png`, `assets/textures/repetibles/corteza-c.png`, `assets/textures/repetibles/madera_muelle-a.png`, `assets/textures/repetibles/madera_muelle-b.png`, `assets/textures/repetibles/madera_muelle-c.png` | CDX-TEX-01: 24 texturas repetibles originales con acabado pictórico generado con ImageGen integrado de Codex, ajuste de repetición en ambos ejes y exportación local a PNG RGB 1024 × 1024; copia literal de `work/codex-cdxtex01/texturas/` (TEX-INT-01) | FrankmanGames + Codex + OpenAI ImageGen | Propia del proyecto | Aprobadas por el creador el 2026-12-09 («las texturas todas me parecen buenas y deberiamos conservarlas»). Sin fotografías ni texturas externas. El suelo las reduce a 512 en un array al cargar; láminas y verificación de bordes en `work/codex-cdxtex01/` |
| 2026-12-07 | `assets/models/flora_laminas.glb`, `arte/blender/flora_laminas.blend` | Geometría y color por vértice generados con `scripts/blender/flora_laminas.py` a partir de las láminas propias de costa, sotobosque y sabana | FrankmanGames + Codex | Propia del proyecto | Campanilla de playa, caracucha, lantana, paja colorada, dormidera botón de oro y briznas curvas de sabana |
| 2026-12-07 | `assets/models/arboles_bosque.glb`, `arte/blender/arboles_bosque.blend`, `assets/textures/arbol_panama_corteza.png`, `assets/textures/arbol_panama_corteza_normal.png`, `assets/textures/indio_desnudo_corteza.png`, `assets/textures/indio_desnudo_corteza_normal.png` | Árbol Panamá e indio desnudo modelados desde las láminas propias con `scripts/blender/arboles_panama.py`. UV longitudinales y mapas procedurales originales | FrankmanGames + Codex | Propia del proyecto | Dos especies del dispersor, tres portes cada una |
| 2026-12-07 | `assets/models/guayacan.glb`, `arte/blender/guayacan.blend` | Guayacán original de la lámina propia de bosque seco, generado con `scripts/blender/guayacan.py` | FrankmanGames + Codex | Propia del proyecto | Ramas abiertas y flores en forma de trompeta. Geometría, UV y color por vértice propios |
| 2026-12-07 | `assets/textures/guayacan_corteza.png`, `assets/textures/guayacan_corteza_normal.png` | Albedo y relieve tangente de 768 × 768 generados con vetas y grietas procedurales | FrankmanGames + Codex | Propia del proyecto | Material propio de corteza gris parduzca, sin imágenes externas |
| 2026-12-07 | `assets/models/corotu.glb`, `arte/blender/corotu.blend` | Geometría, color por vértice y UV originales reproducibles con `scripts/blender/corotu.py` a partir de la lámina propia de bosque seco | FrankmanGames + Codex | Propia del proyecto | CDX-ARBOL-01: corotú de dos piezas con 4.712 triángulos |
| 2026-12-07 | `assets/textures/corotu_corteza.png`, `assets/textures/corotu_corteza_normal.png` | Albedo y normal tangente de 768 × 768 generados en Blender a partir de fisuras, placas, fibras y motas procedurales | FrankmanGames + Codex | Propia del proyecto | Sin imágenes externas |
| 2026-12-07 | `src/ui/menus/systemIcons.ts` | CDX-ICO-04. Geometría SVG dibujada desde cero para los controles del juego | FrankmanGames + Codex | Propia del proyecto | Glifos vectoriales de dos tonos con color derivado por CSS |
| 2026-12-04 | `assets/art/carga/iguanera.jpg`, `assets/art/carga/pedasol.jpg`, `assets/art/carga/sabanas.jpg` | CDX-IMG-05. Tres ilustraciones originales generadas con ImageGen integrado de Codex a partir de prompts clean-room y capturas propias del juego usadas solo como referencia ambiental; reducción local a 1920×1080 y JPEG calidad 88 | FrankmanGames + Codex + OpenAI ImageGen | Propia del proyecto | Pantallas de carga sin texto ni interfaz, con el centro despejado para la tarjeta. Iguanera: costa, sendero y faro viejo; Pedasol: muelle, plaza y loma; Sabanas: corotú, fonda y camino rural. Prompts, originales PNG y lámina en `work/codex-cdximg05/`. Solo cubren la rebanada 1–10; pendientes de revisión visual del creador |
| 2026-12-24 | `assets/models/saco_practica.glb`, `assets/models/templo_practica_interior.glb`, `arte/blender/saco_practica.blend`, `arte/blender/templo_practica.blend`, `scripts/blender/saco_practica.py`, `scripts/blender/templo_practica.py`, `scripts/blender/validar_templo_practica.py` | SACO-01. Modelos originales hechos desde cero por script en Blender 5.2. Saco: costal de yute amarrado con soga sobre un barril con aros, diana pintada y sombrero de paja con pintas; clips Reposo, Caminar, Golpeado, Atacar y Morir. Templo: patio de losas y arena con aros cada 2 m, columnas de madera, gong, pebeteros, pendones y armeros; usa las texturas propias del proyecto `baldosa.png`, `muro.png`, `madera.png` y `surfaces/arena_costera.png`, teñidas. Sin referencia a FATE ni DOFUS | FrankmanGames (Claude, Opus 5.6) | CC-BY-4.0 | Originales del proyecto. Provisionales hasta la revisión visual del creador |
| 2026-12-04 | `assets/models/comejen_raso.glb`, `assets/models/comejen_soldado.glb`, `assets/models/comejen_nido.glb`, `assets/models/comejenal_mayor.glb`, `assets/models/duende_tirapiedras_reb17.glb`, `assets/models/duende_escondedor.glb`, `assets/models/duende_ladron.glb`, `arte/blender/comejenes_comejen_raso.blend`, `arte/blender/comejenes_comejen_soldado.blend`, `arte/blender/comejenes_comejen_nido.blend`, `arte/blender/comejenes_comejenal_mayor.blend`, `arte/blender/duendes_duende_tirapiedras.blend`, `arte/blender/duendes_duende_escondedor.blend`, `arte/blender/duendes_duende_ladron.blend`, `scripts/blender/fg_bicho.py`, `scripts/blender/comejenes.py`, `scripts/blender/duendes.py`, `scripts/blender/validar_comejenes.py`; cambio en `scripts/blender/fabrica.py` (`importar()` borra las formas de hueso que crea el importador glTF) | REB-17. Modelado, rig y clips (Reposo, Caminar, Atacar, Golpeado, Morir) originales generados desde cero con metabolas y primitivas propias en Blender 5.2. Comejenes: obrero raso y soldado de cabeza grande y mandíbulas, nido de terrones con galerías y Comejenal mayor (montículo con garganta que brilla). Duendes: sombrero de paja de ala vuelta, nariz larga, orejas grandes, túnica deshilachada y pies al revés; el tirapiedras lleva honda y bolsa de piedras, el escondedor hojas en espalda y hombros y el ladrón saco y pañuelo. Materiales por las ranuras de paleta (skin/cloth/trim/hair/gear); `ojo`, `piedra` y `garganta` son fijos. Los animales reales solo inspiran; clean-room, sin referencia a FATE ni DOFUS. El tirapiedras se exporta con nombre propio para no sustituir el `duende_tirapiedras.glb` de FA-20, que sigue intacto | FrankmanGames (Claude, Opus 5.5) | CC-BY-4.0 | Originales del proyecto. Provisionales hasta la revisión visual del creador |
| 2026-11-28 | `work/claude-cc0/descargas/quaternius_animal_pack/Horse.glb`, `Donkey.glb`, `Wolf.glb` (fuente de trabajo, fuera de Git) | «Animated Animal Pack» de Quaternius en Poly Pizza: [Horse](https://poly.pizza/m/qvTrSG9pZF), [Donkey](https://poly.pizza/m/qmX6nhnvp7), [Wolf](https://poly.pizza/m/P1gU3Qkr9r); el mismo paquete y esqueleto que el Fox ya registrado. SHA-256: Horse `fae7a7ec91e0d6a33554efb896fac9c4e8c632644183bcb8cc962f673d3ce609`, Donkey `b3a529f300a3d2e62db7ac02f45df42327af9740146f0b27c5cae7b5d234f1d2`, Wolf `16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84` | Quaternius | CC0-1.0 (indicado en cada ficha) | Bases para pulir las monturas de tierra y el lobo espiritual. Descarga autorizada por el creador el 2026-11-28 («Sí, las tres»), con la condición de modificarlas. No se cargan en el juego tal cual: solo entran las versiones modificadas, con fila propia |
| 2026-11-28 | `assets/models/montura_caballo.glb`, `assets/models/montura_mula.glb`, `assets/models/montura_tapir.glb`, `assets/models/lobo_espiritual.glb`, `scripts/blender/animales_cc0.py` | Generados por `scripts/blender/animales_cc0.py` a partir de las bases CC0 de Quaternius de la fila anterior. Caballo criollo (Horse): cuello más grueso, crin y cola más tupidas, calcetines blancos cruzados, manta turquesa con franja dorada, silla con fuste y teja, cincha, estribos y bozal. Mula (Donkey): orejas más largas, crin rapada, albarda, manta de rayas, alforjas, cobija enrollada, cincha y bozal. Tapir (Donkey muy deformado): cuerpo de barril, cuello y patas cortos, cabeza corta con trompa, orejas redondas, sin crin, cola corta, carrillos y orejas color crema, pelero y silla baja con estribos. Lobo espiritual (Wolf): cabeza, orejas y cola de mascota, gorguera de mechones, cresta de llamas, marca en la frente, puntas de brillo, ojos encendidos y un clip nuevo «Aullar» | FrankmanGames + Claude (bases: Quaternius CC0) | CC0-1.0 (bases) / Propia del proyecto (edición) | Pedido del creador el 2026-11-28 («pule las demas mascotas tambien y las monturas que tenemos»). Monturas: un material `montura_cuerpo` con color por vértice, clips `Reposo`, `walk` y `Trotar` y anclaje `rider_root`. Caballo 3.910, mula 4.216 y tapir 3.064 triángulos; lobo 2.082 con las ranuras de paleta. Láminas en `work/claude-assetfactory01/animales/`. Sustituyen a la montura genérica `montura.glb` en mula, tapir y caballo (`mount.model`) y a `bestia.glb` solo en `pet.spirit_wolf`; `montura.glb` y `bestia.glb` siguen en su sitio |
| 2026-11-28 | `assets/models/zorro.glb` (sustituido) | Ahora lo genera `scripts/blender/zorro_cc0.py` desde el Fox CC0 de Quaternius (fila de las bases de Poly Pizza); es el candidato `zorro_cc0.glb` aprobado por el creador el 2026-11-28 («sustituyelo»). `scripts/blender/mascotas.py` deja de escribir el zorro | FrankmanGames + Claude (base: Quaternius CC0) | CC0-1.0 (base) / Propia del proyecto (edición) | Mismo nombre de archivo y mismos clips del juego (Reposo, Correr, Atacar, Golpeado, Morir y extras), 0,60 m de alto; lo usan `pet.ash_fox` y `enemy.fortuna_coyote`. El zorro procedural anterior (fila del 2026-11-07) queda copiado en `work/claude-assetfactory01/originales/zorro.glb` |
| 2026-11-30 | `assets/models/equipo.glb` (regenerado, mismos 424 nodos), `scripts/blender/equipo.py` | PJ-H03. Capuchas, cascos y pañuelo rehechos en Blender 5.2 como cascarones de una superficie (`shell`), abiertos por delante para dejar la cara al aire; los sombreros no cambian de malla | FrankmanGames + Claude | Propia del proyecto | 99.721 triángulos en el catálogo (tope de 100.000 de JL-259). Validador en verde. `data/art/ajusteEquipo.json` sin cambios. Láminas en `work/claude-pjh03/`. Sin modelos externos |
| 2026-11-30 | `assets/models/buho.glb`, `assets/models/tortuga.glb` (sustituidos), `scripts/blender/mascotas.py` | Tercer pase procedural original en Blender 5.2 con primitivas propias, sin archivos externos. Búho: vientre claro con chevrones, disco facial en corazón con borde, cejas en V, penachos de tres plumas, anteojos, alas con remeras y coberteras, cola en abanico, patas emplumadas y libro con broche y emblema colgado de las garras. Tortuga: caparazón cubierto de escudos hexagonales en relieve y placas marginales, musgo, hierba y dos hongos de brillo, peto con costuras, pico ganchudo, ojos con brillo y patas con tres uñas | FrankmanGames + Claude | Propia del proyecto | Pedido del creador el 2026-11-28 («pule las demas mascotas tambien», confirmado con «Sí, púlelos»). Mismos huesos, clips y ranuras de paleta; búho 2.268 y tortuga 2.244 triángulos (límite de mascota 4.000). `mascotas.py` acepta `-- buho tortuga` para generar solo esos. Originales en `work/claude-assetfactory01/originales/`; láminas antes y después y capturas del juego en `work/claude-assetfactory01/pulido_buho_tortuga/` |
| 2026-12-06 | `assets/models/flora_rebanada.glb`, `assets/models/piedra_rebanada.glb`, `arte/blender/flora_rebanada.blend`, `arte/blender/piedra_rebanada.blend`, `scripts/blender/flora_rebanada.py`, `scripts/blender/validar_flora_rebanada.py` | Geometría y color por vértice generados desde cero por `scripts/blender/flora_rebanada.py` en Blender 5.2 (REB-20): briznas, frondas de folíolos, tallos, hojas redondas y rocas de icosfera con ruido y planos de fractura; degradados, oclusión y manchas calculados por el script. Sin texturas, modelos ni referencias externas | FrankmanGames + Claude | Propia del proyecto | Creador 2026-12-06 (REB-20), provisional hasta su visto bueno. 33 piezas de flora (18 807 triángulos) y 20 de piedra (7 857), un material por catálogo. Aún no se reparten en el mundo (capas de JL-DET). Evidencia en `work/claude-reb20/` |
| 2026-12-07 | `assets/models/faro_iguanera.glb`, `arte/blender/faro_iguanera.blend`, `scripts/blender/faro_iguanera.py`, `scripts/blender/validar_faro_iguanera.py` | Geometría y materiales procedurales originales en Blender 5.2: zócalo de mampostería, torre encalada, galería de hierro y linterna, a partir de una lámina de referencia propia (`work/codex-cdxblender01/referencia.svg`). Sin modelos, texturas ni referencias externas | FrankmanGames + Codex (CDX-BLENDER-01); integrado por Claude | Propia del proyecto | Creador 2026-12-07 («Sí, ponlo»): sustituye a la baliza provisional de REB-03 en Iguanera. 3.204 triángulos, dos materiales, 4,26 × 4,52 × 9,5 m. Evidencia en `work/codex-cdxblender01/` y `work/claude-faro/` |
| 2026-12-06 | `assets/models/bestia.glb`, `assets/models/arquero.glb`, `assets/models/chaman.glb` (sustituidos), `arte/blender/enemigos_rebanada_{bestia,arquero,chaman}.blend`, `scripts/blender/enemigos_rebanada.py`, `scripts/blender/validar_enemigos_rebanada.py` | Rehechos desde cero por `scripts/blender/enemigos_rebanada.py` en Blender 5.2 (REB-20, tanda 2) con `fg_bicho.py`. Sato flaco de una sola piel esculpida con metabolas (tronco, cabeza y patas), con oreja doblada, crin erizada y costillas marcadas. Arquero del monte con capucha de punta caída, esclavina, túnica de harapos, carcaj y arco. Curandero viejo con barba, capucha con corona de huesecillos, túnica de campana, collar, totuma y bastón con orbe. Color por vértice (degradados, manchas, pliegues y oclusión) calculado por el script. Sin texturas, modelos ni referencias externas | FrankmanGames + Claude | Propia del proyecto | Creador 2026-12-06 (REB-20), provisional hasta su visto bueno. Mismas plantillas, huesos de socket, clips y ranuras de paleta de `data/assets.json`; 5 926 / 5 962 / 5 972 triángulos (tope 6 000 de la familia criatura). `enemigos.py` ya no genera estos tres. Originales en el historial de Git; láminas y capturas en `work/claude-reb20/monstruos/` y `work/claude-reb20/qa/shots/` |
| 2026-12-06 | `assets/models/heroes_h/{centinela,oraculo,cazador}.glb`, `assets/models/heroes_m/{centinela,oraculo,cazador}_f.glb` (regenerados) | Regenerados por `scripts/blender/heroe_hombre.py --anime [--sexo m]` en Blender 5.2 (REB-20, tanda 3). Código nuevo del script: ciñe la base de la cabeza anime al cuello y le da un solo UV de piel (`cenir_cuello`), y calcula oclusión por rayos sobre la ropa y la escribe en COLOR_0 (`oclusion_ropa`). Sin texturas, modelos ni referencias nuevas | FrankmanGames + Claude; Quaternius (ropa y base) | Propia del proyecto sobre piezas CC0 | Creador 2026-12-06 (REB-20), provisional hasta su visto bueno. Mismos triángulos, piezas y ranuras de paleta que en REB-13. Originales en el historial de Git; evidencia en `work/claude-reb20/heroes/` y `work/claude-reb20/qa/shots/` |
| 2026-12-06 | `assets/models/heroes_h/{centinela,oraculo,cazador}.glb`, `assets/models/heroes_m/{centinela,oraculo,cazador}_f.glb`, `scripts/blender/cabeza_reb13.py` | Regenerados por `scripts/blender/heroe_hombre.py --anime [--sexo m]` (REB-13). `cabeza_reb13.py` es código nuevo: crea las cejas `Ceja_<estilo>` (rejillas con máscara alfa dibujada por el script), el iris `Ojos` y los peinados `Pelo_short/long/bun` (mechones por voxelizado sobre el cráneo). Borra las cejas pintadas de la textura de la cara. El resto queda como en PJ-H04 | FrankmanGames + Claude; Quaternius (ropa y base) | Propia del proyecto sobre piezas CC0 | Creador 2026-12-04 (REB-13), provisional hasta su visto bueno. Triángulos: 16 993 / 17 693 / 15 092 (h) y 16 456 / 16 456 / 14 845 (m). Evidencia en `work/claude-reb13/` |
| 2026-11-29 | `assets/models/heroes_h/centinela.glb`, `assets/models/heroes_h/oraculo.glb`, `assets/models/heroes_h/cazador.glb`, `scripts/blender/cabeza_anime.py` | Regenerados por `scripts/blender/heroe_hombre.py --anime` (PJ-H04, hombres): la cabeza de `assets/models/diablica_espejo.glb` (modelo propio) pasa por `masculinizar` antes del trasplante, que deforma ojos, cejas, mandíbula y cuello y limpia pecas y rubor de una copia de su textura; resto como en PJ-H01 | FrankmanGames + Claude; Quaternius (ropa y base) | Propia del proyecto sobre piezas CC0 | Creador 2026-11-28: «luego termina el tema de los modelos nuevos que dejamos a media faltan los hombres». 11 786 / 12 486 / 9 885 triángulos, ≤ 4,8 MB; `validar_heroe_hombre.py` en verde. Evidencia en `work/claude-pjh04b/` |
| 2026-11-28 | `assets/models/heroes_m/centinela_f.glb`, `assets/models/heroes_m/oraculo_f.glb`, `assets/models/heroes_m/cazador_f.glb`, `scripts/blender/cabeza_anime.py` | Generados por `scripts/blender/heroe_hombre.py --sexo m --anime` (PJ-H04): ropa Fantasy femenina de Quaternius (CC0, ya registrada) sobre la base UBC (CC0) con sus clips; la cara, el cuello y el flequillo salen de `assets/models/diablica_espejo.glb` (modelo propio del proyecto) escalados a la cabeza del héroe con pesos copiados de la cara UBC; peinados UBC escalados a la cabeza nueva | FrankmanGames + Claude; Quaternius (ropa y base) | Propia del proyecto sobre piezas CC0 | Creador 2026-11-28: «para las versiones mujeres debe tener la de la diablica espeja». 11 638 / 10 027 triángulos visibles, ≤ 4,8 MB; `scripts/blender/validar_heroe_hombre.py` en verde. Evidencia en `work/claude-pjh04/` |
| 2026-11-28 | Reemplazo de `assets/portraits/{ember_vanguard,storm_weaver,mangrove_hunter}_{m,f}.png` y `assets/icons/classes/{ember_vanguard,storm_weaver,mangrove_hunter}.png` (PJ-H04) | Retratos «base» 512×512 y emblemas 256×256 del set de personajes jugables anime generado por Codex con ImageGen integrado (`work/codex-personajes-jugables/`, inventario y prompts allí); copia literal sin retoque | FrankmanGames + Codex | Propia del proyecto | El creador pidió usarlos en el juego (2026-11-28: «revisa que puedes implementar en el juego con las imagenes que ya dejo codex y que puedes reemplazar»). Centinela→ember_vanguard, oráculo→storm_weaver, cazador→mangrove_hunter. Las versiones anteriores (CDX-IMG-02 y la familia de clases de 2026-11-22) quedan en el historial de Git y en `work/claude-pjh04/antes/` |
| 2026-11-28 | `assets/portraits/ember_vanguard_m.png`, `assets/portraits/ember_vanguard_f.png`, `assets/portraits/storm_weaver_m.png`, `assets/portraits/storm_weaver_f.png`, `assets/portraits/mangrove_hunter_m.png`, `assets/portraits/mangrove_hunter_f.png` | ImageGen integrado de Codex, seis generaciones originales con guía CDX-IMG-01 y capturas propias JL-403 como referencia de traje; reducción local | FrankmanGames + Codex | Propia del proyecto | CDX-IMG-02; PNG RGB 512×512 con viñeta propia. Prompts y originales en `work/codex-img02/`. Pendientes de revisión visual del creador |
| 2026-11-28 | `assets/models/navidad.glb` (12 mallas estáticas), `scripts/blender/navidad.py`, `scripts/blender/validar_navidad.py`, `arte/blender/navidad.blend` | NAV-02. Geometría procedural propia con Blender 5.2: árbol de Navidad, tres regalos, nacimiento, tres casitas nevadas, farol con farolito de papel, guirnalda de banderines en colores de pollera, muñeco de nieve con sombrero pintao y banca nevada. Materiales `nav_*` sin texturas | FrankmanGames + Claude | Propia del proyecto | 8.824 triángulos, unos 850 KB. Validador en verde; láminas y registro en `work/claude-nav02/`. Sin modelos externos |
| 2026-11-27 | `assets/models/equipo.glb` (regenerado, mismos 394 nodos y 8 grupos), `scripts/blender/equipo.py` | MOD-09b. Geometría procedural propia regenerada con Blender 5.2. Los colores salen del prefijo de material y del elemento del ID del objeto (cobre, plata, obsidiana, tierra, fuego…). Diez siluetas de tocado: ala ancha, copa alta, pluma, concha, gorro de piel, tricornio, morrión, diadema, visera y birrete. Mochilas propias para los objetos «Mochila» y cuatro cortes de capa; el adorno crece con el nivel | FrankmanGames + Claude | Propia del proyecto | 98.245 triángulos en el catálogo: cumple el tope de 100.000 de JL-259, con poco margen. 8,3 MB. Las piezas con diseño anterior se conservan. Láminas en `work/claude-mod09b/`. Sin modelos externos |
| 2026-11-26 | `assets/models/equipo.glb` (regenerado, 394 mallas `obj_<itemId>` + 8 grupos por hueso), `scripts/blender/equipo.py`, `scripts/blender/validar_equipo.py` | Regenerado con Blender 5.2 por `scripts/blender/equipo.py`, `equipo_espeja.py` y `equipo_diablica.py` (MOD-09): cada objeto de arma, mano secundaria, cabeza y espalda de `data/rpg/items.json` tiene ya su nodo; las capas sin diseño propio toman la tela del tema del objeto | FrankmanGames + Claude | Propia del proyecto | Antes 89 nodos (armas 33/130, secundaria 6/19, cabeza 17/153, espalda 6/95); ningún nodo anterior se pierde. Las piezas nuevas reutilizan las siluetas procedurales existentes por tipo (muchos tocados salen como sombrero de palma): es cobertura, no diseño final. `data/art/ajusteEquipo.json` sin cambios. Validador en verde; láminas en `work/claude-mod09/` |
| 2026-11-28 | `work/claude-cc0/descargas/quaternius_polypizza/Wolf.glb`, `Fox.glb`, `MushroomKing.glb` (fuente de trabajo, fuera de Git) | Perfil verificado de Quaternius en Poly Pizza: [Wolf](https://poly.pizza/m/XU7oNeKShV), [Fox](https://poly.pizza/m/Bc97C66HKi), [Mushroom King](https://poly.pizza/m/grnFTziU8u). Descargados ahí porque la carpeta de Google Drive de quaternius.com tenía la cuota agotada. SHA-256: Wolf `c36fd15453f6d93c3eff98f99a14fd5792b0f4377a83cc134222732d75e50832`, Fox `9917771e1414c46557b011cbaaee6de82a827605008227a364c3862f0be62ddc`, MushroomKing `45bbb9d659697d0127be159af0a58fae3fe8eef430adacaf994efcf0769b2e09` | Quaternius | CC0-1.0 (indicado en cada ficha) | Bases para los pilotos de ASSET-FACTORY-01: cuadrúpedo (lobo), mascota (zorro) y bípedo no humano (Rey Hongo). Autorizado por el creador el 2026-11-28 con «descargalos pero recuerda que debemos hacerle modificaciones». No se cargan en el juego tal cual: solo entra la versión modificada, con fila propia |
| 2026-11-28 | `assets/models/candidatos/zorro_cc0.glb`, `scripts/blender/zorro_cc0.py` | Generado por `scripts/blender/zorro_cc0.py` a partir del Fox CC0 de Quaternius (fila de las bases de Poly Pizza): proporciones de mascota, gorguera de mechones nueva, punta de cola de brasa y ojos encendidos, materiales a ranuras de paleta y clips renombrados | FrankmanGames + Claude (base: Quaternius CC0) | CC0-1.0 (base) / Propia del proyecto (edición) | Candidato de ASSET-FACTORY-01 (piloto 6, mascota). Solo lo carga la medición con `?asset=pet.ash_fox@zorro_cc0`; no sustituye a `assets/models/zorro.glb`. Escalado a 0,60 m de alto como el zorro actual. 1.890 triángulos, 6 materiales, 51 huesos y 9 clips. Láminas en `work/claude-assetfactory01/piloto_zorro/` y capturas en el juego en `work/claude-assetfactory01/juego/` |
| 2026-11-23 | `work/claude-cc0/descargas/Universal_Base_Characters/` (fuente de trabajo, fuera de Git) | [Universal Base Characters (Standard), descarga oficial](https://quaternius.itch.io/universal-base-characters) · SHA-256 de `License_Standard.txt` `0f4beaf0fe360a7732e58bbe3dbf60a2422367fbea60cb9ea4add968f383268e` | Quaternius | CC0-1.0 | Cuerpos Superhero Male/Female, peinados y cejas usados como base editada de los héroes CC0 (OMP-PJ-01); los paquetes originales no se copian al repo ni se cargan en el juego |
| 2026-11-23 | `work/claude-cc0/descargas/Universal_Animation_Library_2/` (fuente de trabajo, fuera de Git) | [Universal Animation Library 2 (Standard), descarga oficial](https://quaternius.itch.io/universal-animation-library) | Quaternius | CC0-1.0 | Clips adicionales horneados sobre el rig FG (Rodar, Lanzar, Disparar y emotes); el paquete no se copia al repo ni se carga en el juego |
| 2026-11-28 | `work/claude-cc0/descargas/Modular_Character_Outfits_Fantasy/` (fuente de trabajo, fuera de Git) | [Modular Character Outfits – Fantasy (Standard), descarga oficial](https://quaternius.itch.io/modular-character-outfits-fantasy) · SHA-256 de `License_Standard.txt` `2202cc2f608c4210790b112e5f121bc2e7f8dced7b5b1c7f4be6203461bdebbb` | Quaternius | CC0-1.0 | Trajes Male_Ranger y Male_Peasant (mallas, armazón UBC, texturas base y normal) usados como ropa editada de los héroes hombre (PJ-H01); el paquete no se copia al repo ni se carga en el juego |
| 2026-11-28 | `assets/models/heroes_h/centinela.glb`, `assets/models/heroes_h/cazador.glb`, `assets/models/heroes_h/oraculo.glb`, `scripts/blender/heroe_hombre.py` | Regenerados por `scripts/blender/heroe_hombre.py` (PJ-H01): ropa Fantasy de Quaternius con la textura pasada a gris teñible y cada cara repartida en `:cloth`/`:trim`/`:gear` por su color, decimada; cabeza, caras, cejas, ojos y peinados de la base UBC (recortados al cuello); clips UAL horneados como en `heroes_cc0.py` | FrankmanGames + Claude (base: Quaternius CC0) | CC0-1.0 (base) / Propia del proyecto (edición) | ≤ 18.860 triángulos por héroe (PROPUESTA ≤ 19 000); láminas antes/después en `work/claude-pjh01/` |
| 2026-11-23 | `assets/models/heroes_cc0/centinela.glb`, `assets/models/heroes_cc0/centinela_f.glb`, `assets/models/heroes_cc0/cazador.glb`, `assets/models/heroes_cc0/cazador_f.glb`, `assets/models/heroes_cc0/oraculo.glb`, `assets/models/heroes_cc0/oraculo_f.glb`, `scripts/blender/heroes_cc0.py`, `scripts/blender/validar_heroes_cc0.py`, `arte/blender/heroes_cc0.blend` | Regenerados desde cero por `scripts/blender/heroes_cc0.py` (OMP-PJ-01) editando los cuerpos CC0 de Quaternius: proporciones por clase con pesos, ropa modelada como shell sobre la malla (jubón+hombreras+capa con cadena, chaleco+brazales+pantalón remangado, túnica+faja con cadena), caras Cejas Ojos y peinados UBC partidos en piezas del contrato, dos shape keys de complexión, 18 clips renombrados a los nombres del juego | FrankmanGames + agente local OMP (base: Quaternius CC0) | CC0-1.0 (base) / Propia del proyecto (edición) | ≤ 6.884 triángulos por héroe; validador `scripts/blender/validar_heroes_cc0.py` en verde; contrato y mapa de huesos UBC→FG en `work/omp-pj-01/CONTRATO.md`; láminas en `work/omp-pj-01/` |
| 2026-11-22 | Familias propias de iconos de clases, mascotas, oficios, estados, estadísticas, gestos, menú, chat y editor (inventario literal debajo) | Cinco láminas maestras clean-room creadas con OpenAI ImageGen para este proyecto y composición/derivación local determinista mediante `scripts/art/render_aux_icons.py`; sin material, texto, fuentes ni símbolos de terceros | FrankmanGames + Codex + OpenAI ImageGen | Propia del proyecto | 8 gestos, 3 clases, 4 mascotas, 6 oficios, 3 estadísticas antes ausentes, 19 estados antes ausentes, 13 acciones de menú/sistema/chat y 20 conceptos del editor. PNG RGBA 256×256 con transparencia y caja segura de 218 px. Validación en `scripts/art/validar_aux_icons.py`; lámina a 46 px en `work/codex-icon-refresh/review/auxiliares.png`. Los maestros editables quedan en `work/codex-icon-refresh/masters/` y no se distribuyen. |
<!-- Inventario literal de los archivos nuevos del refresco visual 2026-11-22:
assets/icons/classes/ember_vanguard.png
assets/icons/classes/mangrove_hunter.png
assets/icons/classes/storm_weaver.png
assets/icons/editor/barrel.png
assets/icons/editor/chest.png
assets/icons/editor/decoration.png
assets/icons/editor/door.png
assets/icons/editor/entrance.png
assets/icons/editor/exit.png
assets/icons/editor/jar.png
assets/icons/editor/npc.png
assets/icons/editor/resource.png
assets/icons/editor/spawn.png
assets/icons/editor/start.png
assets/icons/editor/station.png
assets/icons/editor/stone.png
assets/icons/editor/structural.png
assets/icons/editor/torch.png
assets/icons/editor/tree.png
assets/icons/editor/trigger.png
assets/icons/editor/visibility.png
assets/icons/editor/water.png
assets/icons/editor/zone.png
assets/icons/pets/archivist_owl.png
assets/icons/pets/ash_fox.png
assets/icons/pets/moss_turtle.png
assets/icons/pets/spirit_wolf.png
assets/icons/professions/farmer.png
assets/icons/professions/fisher.png
assets/icons/professions/miner.png
assets/icons/professions/smith.png
assets/icons/professions/tailor.png
assets/icons/professions/woodcutter.png
assets/icons/stats/calm.png
assets/icons/stats/flow.png
assets/icons/stats/will.png
assets/icons/statuses/anvil_rhythm.png
assets/icons/statuses/charged_loom.png
assets/icons/statuses/forge_fervor.png
assets/icons/statuses/frozen.png
assets/icons/statuses/gale_tempo.png
assets/icons/statuses/hawk_eye.png
assets/icons/statuses/hunt_drum.png
assets/icons/statuses/macabre_shot.png
assets/icons/statuses/mark_earth.png
assets/icons/statuses/mark_fire.png
assets/icons/statuses/mark_frost.png
assets/icons/statuses/mark_lightning.png
assets/icons/statuses/mark_water.png
assets/icons/statuses/numb.png
assets/icons/statuses/reaction_fracture.png
assets/icons/statuses/reaction_hardFrost.png
assets/icons/statuses/reaction_mud.png
assets/icons/statuses/reaction_vapor.png
assets/icons/statuses/self_stack.png
assets/icons/statuses/share_damage.png
assets/icons/statuses/soaked.png
assets/icons/statuses/steady_aim.png
assets/icons/statuses/thorn_ward.png
assets/icons/statuses/ward_melee.png
assets/icons/statuses/ward_ranged.png
assets/icons/statuses/weapon_mastery.png
assets/icons/statuses/woven_power.png
assets/icons/ui/chat_combat.png
assets/icons/ui/chat_loot.png
assets/icons/ui/chat_system.png
assets/icons/ui/continue.png
assets/icons/ui/edit_hud.png
assets/icons/ui/emotes.png
assets/icons/ui/load_game.png
assets/icons/ui/new_game.png
assets/icons/ui/quit.png
assets/icons/ui/quit_to_title.png
assets/icons/ui/save_game.png
assets/icons/ui/test_game.png
-->
| 2026-11-21 | `assets/models/mazmorra.glb` (regenerado), `scripts/blender/mazmorra.py`, `scripts/blender/validar_entrada_cripta.py` | Boceto original del frente de la cripta (OMP-POL-01) regenerado desde cero con primitivas propias en Blender 5.2: arco de piedra de 4,72 m con basa, capitel, dovelas y llave luminosa, montículo que abraza la boca, hueco cerrado a negrura, peldaños, mangos de antorcha y letrero. 3.944 tri (antes 3.472), mismos nombres de malla y origen | FrankmanGames + agente local OMP | Propia del proyecto | Procedural, sin imágenes ni modelos externos; comparativa en `work/omp-pol01/` |
| 2026-11-22 | `assets/models/huacas_cocle.glb` (6 mallas estaticas `huaca_<animal>`) | Seis figuritas de oro en estilo Gran Coclé generadas desde cero con primitivas propias (`scripts/blender/huacas_cocle.py`, OMP-POL-06): rana, jaguar, aguilucho, caiman, tortuga y murcielago, ≤ 300 tri cada una (1.376 en total), oro con brillo suave, mirando a -Y con origen al suelo; para la vitrina del altar y el botin del suelo | FrankmanGames + agente local OMP | Propia del proyecto | Clean-room: siluetas inventadas a partir de la idea general de orfebreria istmiena; nada copiado de `reference_assets/`; validador `validar_huacas_cocle.py` en verde, catalogo en `work/omp-pol06/catalogo.png` |
| 2026-11-22 | `assets/textures/baldosa_raices.png`, `assets/textures/muro_raices.png`, `assets/textures/baldosa_humedo.png`, `assets/textures/muro_humedo.png`, `assets/textures/baldosa_oro.png`, `assets/textures/muro_oro.png`, `scripts/blender/validar_tramos_cripta.py` | Seis texturas procedurales grises repetibles generadas desde cero por `scripts/blender/mazmorra.py` con numpy (OMP-POL-02): losas con raíces, regueros de agua y musgo, y veta metálica según el tramo de profundidad 1–30 / 31–70 / 71–100; viajan casi blancas — el tinte lo pone el tema del piso (contrato en `work/omp-pol02/CONTRATO.md`) | FrankmanGames + agente local OMP | Propia del proyecto | Sin imágenes externas; validador de costuras en verde, lámina tintada en `work/omp-pol02/lamina.png` |
| 2026-11-21 | `assets/models/gotita.glb`, `assets/models/jiron.glb`, `assets/models/brasita.glb`, `assets/models/copito.glb`, `assets/models/alma.glb`, `assets/models/chitra.glb`, `arte/blender/fauna_espiritus.blend`, `scripts/blender/fauna_espiritus.py`, `scripts/blender/validar_fauna_espiritus.py`, `scripts/blender/revisar_fauna_espiritus.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2. Los cinco espiritus comparten literalmente el esqueleto FG_Espiritu (hips/chest/head/armL/armR/tail/tip, cola que barre el suelo); la chitra lleva su rig FG_Chitra (trompa y seis patas). Formas escritas a mano por especie: lagrima goteante, remolino de bruma, ascua con llama de pavesas, bola de nieve con puas de cristal, fantasma de capucha y manto roto, miniatura de zancudo. Lamina `revision_*.png` en `work/omp-fa-12/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Espiritus y minions de `boquete_drizzle`, `cerropunta_wisp`, `baru_ember`, `fortuna_flake`, `ancon_soul` y `chame_chitra` segun `work/junie-jl-63/NOMBRE_MODELO.md`; pendientes de decision del creador y de integracion (JL-45). Tonos de `look` en `data/enemies.json` | FrankmanGames | Licencia propia (sin publicar) |
| 2026-11-21 | `assets/models/prop_hilo_retorno.glb`, `arte/blender/hilo_retorno.blend`, `scripts/blender/hilo_retorno.py`, `scripts/blender/validar_hilo_retorno.py`, `scripts/blender/revisar_hilo_retorno.py` | Modelado original generado desde cero con primitivas propias en Blender 5.2 (OMP-DUN-01). El hilo de retorno de la cripta: estaca de madera torcida con punta, ovillo de cabo dorado (núcleo con cuatro aros cruzados) colgado del tope y el cabo tendido en catenaria floja por el suelo. El canal brillo_hilo es emisivo (fuerza 0.9) para que el ovillo se lea en la oscuridad de cada piso; malla unica prop_hilo_retorno de 396 tri (presupuesto 400), sin rig — utileria estatica. Icono 2D del «Ovillo de regreso» en work/omp-dun01/icono_ovillo.png (ortogonal, fondo transparente); la colocacion por piso y el consumo del objeto los conecta el programador desde data/ — clean-room, sin referencia a FATE ni DOFUS. |

| 2026-11-21 | `assets/models/npc_portero_cripta.glb`, `arte/blender/portero_cripta.blend`, `scripts/blender/portero_cripta.py`, `scripts/blender/validar_portero_cripta.py`, `scripts/blender/revisar_portero_cripta.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-DUN-03). Berto Candado, el portero de la boca de la cripta: anciano algo encorvado de barba y cejas canas, sombrero pintado con cintillo claro, poncho raído de dos capas en cuadros vino/ocre con el dobladillo deshilachado, faja, manojo de tres llaves colgando de la anilla al cinto (su apodo), bastón corto y farol con la ascua encendida en la diestra (material emisivo brillo_gear). Rig humano comun fg_rig.biped_bones con los tres clips que pide la tarea — idle (respiracion en bucle), talk (asiente y abre la mano al hablar) y point (señala la reja con la siniestra) — y malla unica npc_portero_cripta de 1.144 tri (presupuesto 2.500). Materiales por canal de paleta (skin/cloth/trim/hair/gear) en el estilo de los PNJ de MOD-08. La integracion (que Berto vista este modelo desde data/) es del coordinador o Junie: data/ y src/ intactos. Clean-room, sin referencia a FATE ni DOFUS. | FrankmanGames (OMP) | CC-BY-4.0 | Originales del proyecto. |

| 2026-11-21 | `assets/models/duende_tirapiedras.glb`, `assets/models/trampero_matorral.glb`, `assets/models/cerbatanero_tapon.glb`, `assets/models/arquero_ventisca.glb`, `assets/models/vigia_crater.glb`, `assets/models/pescador_fantasma.glb`, `arte/blender/tiradores.blend`, `scripts/blender/tiradores.py`, `scripts/blender/validar_tiradores.py`, `scripts/blender/revisar_tiradores.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-20). Los seis tiradores que hoy comparten arquero.glb teñido: Duende Tirapiedras (chico y orejón, hocico afilado, bandolera de piedras y honda que gira sobre la cabeza), Trampero del Matorral (sombrero de ala chata, capa de hojas escalonada, lazo enroscado al cinto, red al hombro y arco corto), Cerbatanero del Tapón (flaco, cerbatana larguísima que asoma por delante, dardos en el muslo, penacho bajo y falda de hojas), Arquero de la Ventisca (encapuchado de pieles, bufanda al viento, arco de hueso con tensores helados que brillan), Vigía del Cráter (gorro con visera de ceniza, cuerno de aviso al cinto, farolillo de ascua y tirachinas en Y) y Pescador Fantasma de las Perlas (sombrero de paja ancho, chaleco de conchas, sedal liado al antebrazo y arpón de tres puas que lanza por encima). Todos sobre el rig humano comun fg_rig.biped_bones con los seis clips estndar y Disparar (attack/cast de la plantilla arquero) con arma y gesto propios; materiales por los canales de paleta (skin/cloth/trim/hair/gear, brillo_* luce) para que las palettes vigentes de data/assets.json los pinten sin tocar data/. Clean-room, sin referencia a FATE ni DOFUS. | FrankmanGames (OMP) | CC-BY-4.0 | Originales del proyecto. |

| 2026-11-21 | `assets/models/curandero_huesos.glb`, `assets/models/chamn_neblina.glb`, `assets/models/hechicero_volcan.glb`, `assets/models/brujo_escarchado.glb`, `arte/blender/chamanes.blend`, `scripts/blender/chamanes.py`, `scripts/blender/validar_chamanes.py`, `scripts/blender/revisar_chamanes.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-19). Los cuatro conjuradores que hoy comparten chaman.glb teñido: Curandero de Huesos (manto de huesos colgando del hombro, collar de calaveritas con cuencas encendidas, baston de craneo con colmillos, melena y barba), Chamn de la Neblina (poncho de dos capas sobre manto ceñido, capucha y velo que esconde la cara — solo dos ojos luminosos —, brasero colgado de una rama y flecos al viento), Hechicero del Volcn (bajo y ancho, mascara de obsidiana con rendijas de lava, cresta de pavesas, hombreras de roca, grietas de lava en el pecho y orbe fundido en el baston) y Brujo Escarchado (corona de carmbanos, barba de hielo, manto de cuello alto y dobladillo escarchado, carmbanos al hombro y cetro de cristal). Todos sobre el rig humano comun fg_rig.biped_bones con los seis clips estndar y Conjurar (attack/cast de la plantilla chaman) con gesto propio; materiales por los canales de paleta (skin/cloth/trim/hair/gear, brillo_* luce) para que las palettes vigentes de data/assets.json los pinten sin tocar data/. Clean-room, sin referencia a FATE ni DOFUS. | FrankmanGames (OMP) | CC-BY-4.0 | Originales del proyecto. |
| 2026-11-21 | `assets/models/sato_jefe.glb`, `assets/models/tigrillo_ceniza.glb`, `assets/models/coyote_helada.glb`, `arte/blender/lobos_coyotes.blend`, `scripts/blender/lobos_coyotes.py`, `scripts/blender/validar_lobos.py`, `scripts/blender/revisar_lobos.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-18). Los tres cánidos y felinos que hoy son la bestia teñida, el jaguar y el zorro aproximados. Comparten el esqueleto FG_Bestia de enemigos.py con los ocho clips de la plantilla bestia, cada uno con silueta propia: el Sato Jefe de la Jauría — perro grande de cabeza ancha, cresta erizada, una oreja rajada, collar de clavos y colmillos asomando; el Tigrillo de Ceniza — gato montes bajo de hocico corto, orejas anchas, bigotes, ojos verdes con lágrimas de carbón, rosetas negras y cola espesa en arco bajo con anillos; el Coyote de la Helada — flaco y patilargo, hocico de tijera, antifaz de antiparras, cuello y punta de cola de escarcha y costillas marcadas; el tigrillo ruge bajo y el coyote aulla largo. Clean-room, sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-18/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: sato 1.016 (1,16 m), tigrillo 944 (0,54 m), coyote 876 (0,75 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/diablo_rojo.glb`, `assets/models/chofer_sin_frenos.glb`, `assets/models/mono_titi.glb`, `arte/blender/espantos_ancon.blend`, `scripts/blender/espantos_ancon.py`, `scripts/blender/validar_espantos_ancon.py`, `scripts/blender/revisar_espantos_ancon.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-17). Los tres espantos nocturnos del Cerro Ancón que hoy son el personaje y la bestia teñidos. Leyenda escrita desde cero: el Diablo Rojo Desbocado — bus rojo del Expreso Ancón que sube el cerro de noche sin frenos, con rig propio FG_DiabloRojo (chasis, capó, paragolpes-mandíbula que mastica, bocinas al techo y cuatro ruedas-pata que giran), ojos enormes en el parabrisas, puertas traseras echando humo y embestida de bocinazo; El Chofer Sin Frenos — calavera pegada al uniforme de la ruta, guayabera crema con chupla y bolsillos, corbata negra floja, tirantes, gorra de galón dorado, bigote de alambre, puro encendido y un timón de bus como hacha, sobre el rig humano común; el Mono Tití Trasnochado — el fiscal chismoso del cerro, lomo gris azulado, gorro negro hasta las orejas, mofletes y pechera crema, ojos de ámbar redondísimos y cola peluda en alto con punta clara, rig cuadrúpedo FG_MonoTiti con chillido y mordisco. Clean-room, sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-17/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: bus 768 (1,55 m alto, 1,95 m largo), chofer 756 (1,71 m), tití 676 (0,49 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/recolector_cafe.glb`, `assets/models/capataz_cafetal.glb`, `assets/models/fresero_tirador.glb`, `arte/blender/gente_del_cafe.blend`, `scripts/blender/gente_del_cafe.py`, `scripts/blender/validar_gente_del_cafe.py`, `scripts/blender/revisar_gente_del_cafe.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-16). Tres humanoides de los cerros que hoy son el personaje y el arquero tenidos, sobre el esqueleto humano común de fg_rig con los seis clips de siempre: el recolector de café rabioso, flaco y ceñudo, camisa tierra arremangada, sombrero pelao de paja, costal de cerezas al hombro y zurriago de fustazo; el capataz del cafetal, ancho de levita vino con peto claro, botones de oro, reloj de cadena al vientre, sombrero de ala chata, bigote y garrote de guayacán, Reposo en jarras; el fresero francotirador de Cerro Punta, cachucha de lana con pompón, bufanda ondeando, gabardina de campo, coldre de fresas cruzado al pecho como cartuchera y escopeta de palo, con `Disparar` de puntería. Clean-room: sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-16/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: recolector 788 (1,63 m), capataz 872 (1,83 m), fresero 788 (1,68 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/yeti_baru.glb`, `assets/models/coloso_embalse.glb`, `assets/models/ventarron.glb`, `arte/blender/gigantes.blend`, `scripts/blender/gigantes.py`, `scripts/blender/validar_gigantes.py`, `scripts/blender/revisar_gigantes.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-15). Tres gigantes que hoy son el personaje genético a escala 1,25. El yeti y el coloso van sobre el esqueleto humano común de fg_rig (mismos clips Reposo/Caminar/Correr/Rodar/Golpeado/Morir) más Atacar de martillazo con dos manos; el ventarrón no tiene piernas: rig propio FG_Ventarron de torbellino en tres tramos que ondea y gira al caminar, como la sirena de FA-14. Folklore escrito desde cero: Abominable Turista del Barú — dos metros setenta de piel gris con mechones, gorro andino de orejeras, mochila roja de sendero con rollo, cantimplora y cámara colgando; Coloso del Embalse — tres metros de hormigón de presa, hombros de losa con musgo, grietas en zigzag que rezuman agua azul y ojos de aliviadero; Ventarrón Andante — embudo de nubes de dos metros noventa con copete peinado hacia atrás, boca de silbido, brazos de ráfaga y hojas verdes dando vueltas al torbellino. Láminas `revision_{yeti_baru,coloso_embalse,ventarron}.png` (5 vistas + 5 pasos) en `work/omp-fa-15/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: yeti 848 (2,75 m), coloso 452 (2,80 m), ventarrón 660 (2,93 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/bruja_manglar.glb`, `assets/models/bruja_bajareque.glb`, `assets/models/brujo_darien.glb`, `assets/models/bruja_perlas.glb`, `assets/models/sirena_desafinada.glb`, `arte/blender/brujas_sirena.blend`, `scripts/blender/brujas_sirena.py`, `scripts/blender/validar_brujas_sirena.py`, `scripts/blender/revisar_brujas_sirena.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-14). Cinco enemigos brujo/sirena sobre el esqueleto humano común de fg_rig (mismos clips Reposo/Caminar/Correr/Rodar/Golpeado/Morir) más el gesto propio de cada uno, cada uno con silueta legible de lejos. Folklore panameño escrito desde cero: bruja del manglar de sombrero de palma ancho, toga musgo y bastón con cangrejo (Chame); vieja de bajareque encorvada, cofia gris, cestito de humo y farol (Bocas); brujo de Darién con antifaz de jaguar de rendijas, faldín de hojas y penacho de plumas anchas (Darién); bruja de perlas con corona de cinco conchas en abanico, vestido de nácar y un cordón de perlas (Gulf); sirena desafinada de cola escamada con aletas laterales, melena de algas, concha-voz en la mano y corales pegados al cráneo que escupe al cantar (Bocas). Láminas `revision_{bruja_manglar,bruja_bajareque,brujo_darien,bruja_perlas,sirena_desafinada}.png` (5 vistas + 5 pasos) en `work/omp-fa-14/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: manglar 764, bajareque 780, darién 680, perlas 1032, sirena 864; validador en verde |
| 2026-11-21 | `assets/models/pirata_bocanas.glb`, `assets/models/capitan_calipso.glb`, `assets/models/marinero_ahogado.glb`, `arte/blender/gente_del_mar.blend`, `scripts/blender/gente_del_mar.py`, `scripts/blender/validar_gente_del_mar.py`, `scripts/blender/revisar_gente_del_mar.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-13). Tres enemigos de Bocas del Toro sobre el esqueleto humano comun de fg_rig (16 huesos, mismos clips Reposo/Caminar/Correr/Rodar/Golpeado/Morir que arquero y chaman) mas el gesto propio de cada uno. Ropa del Caribe panameno escrita desde cero: pirata flaco de camisa de manta remangada, panuelo rojo anudado y cuchillos de lanza; capitan ancho de levita azul-uva con galones de oro, hombreras con fleco, tricornio, barba entrecana y alfanje; ahogado verdoso jorobado con harapos, rayas de costillas, algas y cabos, gorro calado y anzuelo oxidado prendido al hombro. Ningun asset ni forma copiada de reference_assets/. Autor: OMP (FrankmanGames). Licencia: propia, uso exclusivo del proyecto. |
| 2026-11-21 | `assets/models/buho_chismoso.glb`, `assets/models/quetzal.glb`, `assets/models/pavo_griton.glb`, `arte/blender/fauna_aves.blend`, `scripts/blender/fauna_aves.py`, `scripts/blender/validar_fauna_aves.py`, `scripts/blender/revisar_fauna_aves.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2, sobre el esqueleto de ave de D-17 (huesos homonimos: discos faciales y penachos del buho, cresta y rastreras del quetzal, abanico ocular y papada del pavo; alas modeladas extendidas que el Reposo pliega). Lamina `revision_{buho_chismoso,quetzal,pavo_griton}.png` en `work/omp-fa-11/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Criaturas de `boquete_owl`, `boquete_quetzal` y `ancon_pavo` segun `work/junie-jl-63/NOMBRE_MODELO.md`; pendientes de decision del creador y de integracion (JL-45). Tonos de `look` en `data/enemies.json` | FrankmanGames | Licencia propia (sin publicar) |
| 2026-11-21 | `assets/models/medusa.glb`, `assets/models/zancudo.glb`, `arte/blender/fauna_medusa_zancudo.blend`, `scripts/blender/fauna_medusa_zancudo.py`, `scripts/blender/validar_fauna_medusa_zancudo.py`, `scripts/blender/revisar_fauna_medusa_zancudo.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (superficies de revolucion, blobs, tubos y tarjetas; medusa aguamala con campana en domo de faldon abierto, volante, manubrio con boca en cruz, dos brazos orales y ocho tentaculos de punta clara que arrastran por el suelo; zancudo tamano familiar con torax giboso, cabeza compuesta, dos ojos, trompa larga, abdomen estriado de tres segmentos, seis patas de tramo y dos alas de tarjeta venada). Lamina `revision_{medusa,zancudo}.png` en `work/omp-fa-10/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Criaturas de `bocas_jelly` y `darien_mosquito` segun `work/junie-jl-63/NOMBRE_MODELO.md`; pendientes de decision del creador y de integracion (JL-45). Tonos de `look` en `data/enemies.json` | FrankmanGames | Licencia propia (sin publicar) |
| 2026-11-21 | `assets/models/tiburon.glb`, `assets/models/calamar.glb`, `arte/blender/fauna_perlas2.blend`, `scripts/blender/fauna_perlas2.py`, `scripts/blender/validar_fauna_perlas2.py`, `scripts/blender/revisar_fauna_perlas2.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs, tubos y polygonadas faceteadas; tiburon martillo con cefalolobo en T y ojos en las puntas, boca ventral con dientes triangulares, cinco branquias, aleta dorsal alta y cola de dos lobulos, apoyado en las puntas de las aletas pectorales y pelvicas; calamar con manto conico y sus aletas, corona de seis brazos ondulados y dos brazos alimentadores con maza de ventosas, pico y ojos enormes de iris dorado); laminas `revision_tiburon.png`/`revision_calamar.png` (5 vistas + 5 pasos) y las 40 vistas sueltas en `work/omp-fa-09/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-09: tiburon martillo patron (`perlas_shark`, elite, 626 triangulos, 1,90 m de punta de martillo a lobulo de cola x 0,88 m de envergadura de aletas x 1,11 m de alto) y calamar gigante madrugada (`perlas_squid`, melee nocturno, 768 triangulos, 1,37 m de los brazos al apice del manto x 0,56 m de ancho x 1,41 m de alto), ambos del Archipielago de las Perlas, que hoy se ven como lobo tenido y diablillo (`work/junie-jl-63/NOMBRE_MODELO.md`, prioridad alta). Rigs `FG_Tiburon` (11 huesos: hips/chest/head/jaw/tail1-3/pecL-R/pelL-R) y `FG_Calamar` (21 huesos: hips/head/jaw/eyeL-R, seis brazos tent1-6 con tip, dos alimentadores fang1-2 con Tip), cinco clips (Reposo, Caminar, Atacar, Golpeado, Morir) sin sufijo y sin salto; el tiburon camina en el sitio ondulando el cuerpo de lado como un pez fuera del agua (las aletas hacen de patas rigidas, convencion de la casa: el juego anda por el suelo, igual que el caiman de FA-02), mandoble de cabeza con la boca abierta y las pectorales abiertas; el calamar ondula la corona de brazos con fase escalonada i/6, clava las dos mazas por delante al atacar y se desploma de brazos al morir. Apoyo z~0 (0,026 y 0,031), materiales tenibles skin/cloth/trim/hair/gear mas ojo propio (ojo_perlas2). Sin lamina REF-01: silueta de campo del martillo y del calamar anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/ostra.glb`, `assets/models/perla.glb`, `arte/blender/fauna_perlas.blend`, `scripts/blender/fauna_perlas.py`, `scripts/blender/validar_fauna_perlas.py`, `scripts/blender/revisar_fauna_perlas.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; bivalvo de dos valvas en abanico con borde festoneado, gozne, siete dientes por valva que engranan al cerrar, cuerpo blando con lengua, manto en fleco, dos ojos en pedúnculo que asoman por el borde delantero y barba de byso para la ostra, y esfera de nácar con ojos de caricatura, cejas de cordel, bocita y nudo del cordel encima para la perla rodante); láminas `revision_ostra.png`/`revision_perla.png` (5 vistas + 5 pasos) y las 40 vistas sueltas en `work/omp-fa-08/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-08: ostra mordelona (`perlas_oyster`, 666 triángulos, 0,72 m de borde a barba × 0,86 m ancho × 0,46 m alto) y perla rodante (`perlas_pearl`, la cría que escupe, 308 triángulos, esfera de ~0,63 m con el cordel). Rigs `FG_Ostra` (hips/lid/body/eyes/byssus: la tapa bate como quijada) y `FG_Perla` (hips/eyes/cordel: Rodar = la esfera da una vuelta completa y los ojos contra-giran mirando al frente; rueda en el sitio, el juego adelanta la entidad). Atacar: batazo de concha / embestida rodando dos vueltas. Apoyo z≈0, materiales tenibles skin/cloth/trim/hair/gear más ojo propio. Sin lámina REF-01: silueta de campo anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/neque.glb`, `assets/models/tapir.glb`, `arte/blender/fauna_darien.blend`, `scripts/blender/fauna_darien.py`, `scripts/blender/validar_fauna_darien.py`, `scripts/blender/revisar_fauna_darien.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; roedor grande de cabeza ancha, oreja corta, crin erizada, bigotes en tarjeta e incisivos que asoman para el ñeque, y cuerpo de barril con trompa corta colgante de dos tramos, crin nucal, manchas claras en carrillo y garganta, calcetines y pezuñas para el tapir); láminas `revision_neque.png`/`revision_tapir.png` (5 vistas + 5 pasos de andar) y las 40 vistas sueltas en `work/omp-fa-06/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-06: ñeque (`darien_neque`, 572 triángulos, 0,58 m de morro a grupa, 0,35 m alto, roedor no espíritu según Q25) y tapir (`darien_tapir`, 620 triángulos, 1,52 m de punta de trompa a grupa, 1,07 m alto con la cruz en ~0,83 m). Rigs `FG_Neque`/`FG_Tapir` (el del tapir añade trunk1/trunk2), clips Reposo/Caminar/Atacar/Golpeado/Morir; Atacar: el ñeque se alza sobre las traseras y muerde, el tapir embiste con trompazo. Apoyo z≈0, materiales tenibles skin/cloth/trim/hair/gear más ojo propio. No hay lámina REF-01 para esta familia: silueta de campo anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/aguila_negra.glb`, `assets/models/aguila_ornada.glb`, `assets/models/aguila_crestada.glb`, `arte/blender/aguilas_darien.blend`, `scripts/blender/aguilas_darien.py`, `scripts/blender/validar_aguilas_darien.py`, `scripts/blender/revisar_aguilas_darien.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; un mismo armazón de rapaz posada con tres variantes: águila negra apagada y lista de cresta corta, águila ornada con cuello castaño, pecho blanco barrado y calzas emplumadas, y la jefa Águila Crestada, gris pizarra, casi el triple de alta, con cresta única en punta echada hacia atrás y garras desmesuradas; ala de tres tiempos con rémiges en hoja y cola en abanico con bandas; láminas `revision_<variante>.png` con las vistas y la tira de salto en `work/omp-fa-21/`) | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-21: familia de águilas de Dariena para `darien_eagle_black`, `darien_eagle_ornate` y la jefa `aguila_crestada` (ids de trabajo hasta BES-02). Rig común `FG_Aguila`: 16 huesos (hips/chest/neck/head/jaw/tail, dos tramos de ala y pata de tres dedos con espolón), clips Reposo/Caminar/Atacar/Golpeado/Morir; Atacar es un salto con las garras clavadas. Triángulos: negra 952, ornada 1.080 (≤1.500), crestada 964 (≤2.500). Alturas 1,07 m y 1,22 m las variantes, 2,87 m la jefa (~3 m pedido), apoyo 0,003 m. Distinta de la montura `aguila_arpia.glb`, que no se toca: la jefa no es una harpía gigante (cresta única, no doble caída). Fantásticas y cómicas; materiales tenibles skin/cloth/trim/hair/gear más ojo y pupila propios. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/utileria_cripta.glb`, `arte/blender/utileria_cripta.blend`, `scripts/blender/utileria_cripta.py`, `scripts/blender/validar_utileria_cripta.py`, `scripts/blender/revisar_utileria_cripta.py` | Catálogo original de 12 piezas estáticas de la cripta (OMP-M25), modelado desde cero con primitivas propias en Blender 5.2: sarcofago de piedra y su version dorada con mascara felina, urnas funerarias, raices que revientan el suelo, velas, pila de agua, estalagmitas, telarana de rincon, velon, osario con craneos y canillas, ofrenda de oro y altar de huaca. Materiales procedurales propios (piedra, barro, hueso, oro con emisivo tenue, cera, agua, musgo, hilo de telarana). 2.552 triangulos, 18 materiales, sin rig ni clips, origen al suelo y mirando a -Y como utileria.glb. Tramos segun OMP-POL-02: 1-30 piedra y raices, 31-70 cueva humeda, 71-100 oro y huesos. Clean-room: nada de reference_assets | FrankmanGames (OMP, modo Blender) | Propia del proyecto | OMP-M25; la conecta el programador desde `data/dungeons/` (no toca `data/` ni `src/` aun) |
| 2026-11-21 | `assets/models/rana_venenosa.glb`, `assets/models/rana_ojirroja.glb`, `assets/models/sapo_canaveral.glb`, `assets/models/rana_dorada.glb`, `arte/blender/ranas_cocla.blend`, `scripts/blender/ranas_cocla.py`, `scripts/blender/validar_ranas_cocla.py`, `scripts/blender/revisar_ranas_cocla.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; un mismo armazón de rana bípeda con cuatro variantes: venenosa verdinegra con verrugas asentadas en el lomo, ojirroja delgada de ojos saltones y franja azul en el flanco, sapo del cañaveral ancho y de patas cortas con glándulas parotoides, y la jefa Rana Dorada, el doble de grande, esbelta, de hocico puntiagudo, manchas negras y diadema de tres puntas de oro de Coclá; láminas `revision_<variante>.png` y `revision.png` con las vistas y la tira de ataque en `work/omp-fa-07/`) | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-07: familia de ranas de Coclá para `cocle_frog_poison`, `cocle_frog_redeye`, `cocle_toad` y la jefa `cocle_goldenfrog` (ids de trabajo; los nombres finales los pone BES-02, Junie crea los arquetipos). Rig común `FG_Rana`: 16 huesos (hips/chest/head/jaw, brazos y patas en muslo-espinilla-pie), clips Reposo/Caminar/Salto (llamado Atacar)/Golpeado/Morir. Triángulos: venenosa 1.084, ojirroja 920, sapo 1.084 (≤1.500), dorada 1.060 (≤2.500). Alturas ~1,4–1,7 m las variantes y 3,29 m la jefa, apoyo ≤0,03 m. Fantásticas y cómicas, no una copia de *Atelopus zeteki*; materiales tenibles skin/cloth/trim/hair/gear más ojo y pupila propios. No toca `data/` ni `src/`: integra Junie (JL-72) |
| 2026-11-21 | `assets/models/jaguar.glb`, `assets/models/jaguar_anciano.glb`, `arte/blender/fauna_baru.blend`, `scripts/blender/fauna_baru.py`, `scripts/blender/validar_fauna_baru.py`, `scripts/blender/revisar_fauna_baru.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; rosetas en placa, cola larga de punta clara y biguaríes para el jaguar, y el mismo cuerpo un 22 % mayor con cruz y pescuezo de canas, colmillos que desbordan el hocico cerrado, cicatriz en el morro y collar de presas para el anciano); láminas `revision_jaguar.png`/`revision_jaguar_anciano.png` y las 10 vistas sueltas por especie en `work/omp-fa-05/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-05: jaguar (`baru_jaguar`, 1.048 triángulos, 1,40 m de morro a cola, 0,97 m alto) y su anciano élite (`baru_elder`, 1.164 triángulos, 1,71 m, 1,17 m). Rigs `FG_Jaguar`/`FG_JaguarAnciano` con los mismos nombres de hueso (una sola función de clips; amplitudes ×0,85 en el anciano por peso) y cinco clips sin salto: el Atacar es un salto de emboscada (agacha, acumula, extension delantera, aterrado mordiendo). Materiales teñibles skin/cloth/trim/hair/gear para las paletas doradas de `data/`. Referencias: fichas de campo del jaguar (no hay lámina REF-01 para esta familia). Clean-room. No toca `data/` ni `src/`: integra Junie JL-45. |
| 2026-11-21 | `assets/models/pecari.glb`, `assets/models/jabali.glb`, `arte/blender/fauna_cerropunta.blend`, `scripts/blender/fauna_cerropunta.py`, `scripts/blender/validar_fauna_cerropunta.py`, `scripts/blender/revisar_fauna_cerropunta.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; cerdanas en púa y hocico discoidal para el saíno, colmillos de hoz, lamparona y papada para el jabalí); láminas `revision_pecari.png`/`revision_jabali.png` y las 10 vistas sueltas por especie en `work/omp-fa-04/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-04: saíno (`cerropunta_peccary`, 672 triángulos, 0,82 m de morro a grupa, 0,67 m de alto) y jabalí (`cerropunta_boar`, 704 triángulos, 1,02 m de largo, 0,89 m de alto). Rigs `FG_Pecari`/`FG_Jabali` (comparten nombres de hueso; clips idénticos, amplitudes 0,85 en el jabalí por peso) con Reposo/Caminar/Atacar (embestida)/Golpeado/Morir sin salto; materiales teñibles skin/cloth/trim/hair/gear para las paletas de `data/`. Referencias: fichas de campo del pecari listado y del jabalí europeo (no hay lámina REF-01 para esta familia). Clean-room: sin assets de terceros. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/cripta_rata_cueva.glb`, `assets/models/cripta_rata_huaca.glb`, `assets/models/cripta_guardian_cueva.glb`, `assets/models/cripta_guardian_huaca.glb`, `assets/models/cripta_bruto_cueva.glb`, `assets/models/cripta_bruto_huaca.glb`, `arte/blender/cripta_variantes.blend`, `scripts/blender/cripta_variantes.py`, `scripts/blender/validar_criptas_variantes.py`, `scripts/blender/revisar_criptas_variantes.py` | Variantes por tramo generadas desde las bases publicadas `cripta_{rata,guardian,bruto}.glb` (2026-11-13): mismo esqueleto `FG_*`, mismos clips, tinte de materiales y piezas nuevas ancladas al hueso con grupo de vértices; láminas `cripta_{rata,guardian,bruto}.png` (base y dos tramos × 5 vistas) en `work/omp-fa-03/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-03: rata, guardián y bruto para la cueva húmeda (pisos 31–70: limo, musgo, setas, cuernos de hueso, coraza de caparazones, brillo verdoso) y la huaca de oro (71–100: oro batido metálico, máscaras y tocotes, gorgueras de cuentas, corona de puntas, brillo de brasa), adelantando OMP-POL-04. 741–936 triángulos (≤1.500), huesos y clips idénticos a la base (6 rata, 8 humanoides), apoyo z≈0. Tintes PROPUESTA en el generador. Clean-room: sin assets de terceros. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/caiman.glb`, `assets/models/garza.glb`, `arte/blender/fauna_chame.blend`, `scripts/blender/fauna_chame.py`, `scripts/blender/validar_fauna_chame.py`, `scripts/blender/revisar_fauna_chame.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; hocico con dientes anclados al maxilar para el caimán, cuello en S y pico de daga para la garza); láminas `revision_caiman.png`/`revision_garza.png` y las 10 vistas sueltas por especie en `work/omp-fa-02/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-02: caimán joven para `chame_caiman` (924 triángulos, 1,36 m de morro a cola, 0,29 m alto) y garza zancuda para `chame_heron` (800 triángulos, 1,10 m de alto, zancas largas). Rigs `FG_Caiman` y `FG_Garza` con clips Reposo/Caminar/Atacar/Golpeado/Morir sin salto; materiales teñibles skin/trim/hair/gear para las paletas de `data/`. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/cangrejo.glb`, `arte/blender/cangrejo.blend`, `scripts/blender/cangrejo.py`, `scripts/blender/validar_cangrejo.py`, `scripts/blender/revisar_cangrejo.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (metaball + remesh para el caparazón, tubos y hojas para apéndices); lámina `revision.png` y las 10 vistas sueltas en `work/omp-fa-01/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-01: cangrejo del manglar para `chame_crab` y `chame_grandcrab` (una malla, dos escalas por `data/`). 1.478 triángulos (≤1.500), caparazón 0,62 m, envergadura con pinzas 1,65 m (tenaza mayor y menor asimétricas, dedos mordiendo), patas puntiagundas apoyadas. Rig `FG_Cangrejo` con pedipalpos, pinzas y tres pares de patas; cinco clips (Reposo, Caminar, Atacar, Golpeado, Morir) con bucles sin salto, materiales teñibles skin/trim/hair/gear para las paletas de `data/`. Clean-room: sin assets de terceros. Aún no enlazado en `data/` (integración JL-45 de Junie) |
| 2026-11-19 | Catálogo completo de `assets/icons/items/<itemId>.png` (1.100 archivos; inventario literal debajo; rework 2026-11-22) | Composición determinista clean-room con el repertorio original de `scripts/art/icon_primitives.py` y `scripts/art/render_item_icons.py`; sin imágenes, fuentes ni símbolos externos | FrankmanGames + Codex | Propia del proyecto | Rework integral con caja segura de 216 px y ornamentos estructurales por familia `route_`, `spec_`, `learning_`, `bi_` y `tri_`; 642 siluetas alfa distintas y repetición máxima reducida de 71 a 21. Capas reutilizables de efecto elemental, silueta, material y heráldica; RGBA 256×256, sin marco ni fondo. Los pergaminos incorporan el emblema propio de su hechizo. Evidencia a 46 px en `work/codex-eq06/pages/` |

<!-- Inventario literal de los 891 archivos añadidos por EQ-06; los 209 sustituidos ya tenían rutas registradas:
assets/icons/items/acero_bracers.png
assets/icons/items/acero_buckler.png
assets/icons/items/acero_helmet.png
assets/icons/items/acero_hood.png
assets/icons/items/acero_robe.png
assets/icons/items/acero_sandals.png
assets/icons/items/ambar_axe.png
assets/icons/items/ambar_belt.png
assets/icons/items/ambar_bow.png
assets/icons/items/ambar_crossbow.png
assets/icons/items/ambar_dagger.png
assets/icons/items/ambar_greatsword.png
assets/icons/items/ambar_hammer.png
assets/icons/items/ambar_mace.png
assets/icons/items/ambar_orb.png
assets/icons/items/ambar_ring.png
assets/icons/items/ambar_shield.png
assets/icons/items/ambar_spear.png
assets/icons/items/ambar_staff.png
assets/icons/items/ambar_sword.png
assets/icons/items/ambar_wand.png
assets/icons/items/bi_bocas_back.png
assets/icons/items/bi_bocas_chest.png
assets/icons/items/bi_bocas_feet.png
assets/icons/items/bi_bocas_hands.png
assets/icons/items/bi_bocas_head.png
assets/icons/items/bi_camino_cruces_back.png
assets/icons/items/bi_camino_cruces_chest.png
assets/icons/items/bi_camino_cruces_feet.png
assets/icons/items/bi_camino_cruces_hands.png
assets/icons/items/bi_camino_cruces_head.png
assets/icons/items/bi_campanas_portobelo_back.png
assets/icons/items/bi_campanas_portobelo_chest.png
assets/icons/items/bi_campanas_portobelo_feet.png
assets/icons/items/bi_campanas_portobelo_hands.png
assets/icons/items/bi_campanas_portobelo_head.png
assets/icons/items/bi_diablico_espejo_back.png
assets/icons/items/bi_diablico_espejo_chest.png
assets/icons/items/bi_diablico_espejo_feet.png
assets/icons/items/bi_diablico_espejo_hands.png
assets/icons/items/bi_diablico_espejo_head.png
assets/icons/items/bi_diablico_sucio_back.png
assets/icons/items/bi_diablico_sucio_chest.png
assets/icons/items/bi_diablico_sucio_feet.png
assets/icons/items/bi_diablico_sucio_hands.png
assets/icons/items/bi_diablico_sucio_head.png
assets/icons/items/bi_mangle_rojo_back.png
assets/icons/items/bi_mangle_rojo_chest.png
assets/icons/items/bi_mangle_rojo_feet.png
assets/icons/items/bi_mangle_rojo_hands.png
assets/icons/items/bi_mangle_rojo_head.png
assets/icons/items/bi_mareas_altas_back.png
assets/icons/items/bi_mareas_altas_chest.png
assets/icons/items/bi_mareas_altas_feet.png
assets/icons/items/bi_mareas_altas_hands.png
assets/icons/items/bi_mareas_altas_head.png
assets/icons/items/bi_nube_baru_back.png
assets/icons/items/bi_nube_baru_chest.png
assets/icons/items/bi_nube_baru_feet.png
assets/icons/items/bi_nube_baru_hands.png
assets/icons/items/bi_nube_baru_head.png
assets/icons/items/bi_perla_coiba_back.png
assets/icons/items/bi_perla_coiba_chest.png
assets/icons/items/bi_perla_coiba_feet.png
assets/icons/items/bi_perla_coiba_hands.png
assets/icons/items/bi_perla_coiba_head.png
assets/icons/items/bi_tulivieja_back.png
assets/icons/items/bi_tulivieja_chest.png
assets/icons/items/bi_tulivieja_feet.png
assets/icons/items/bi_tulivieja_hands.png
assets/icons/items/bi_tulivieja_head.png
assets/icons/items/bone_bracers.png
assets/icons/items/bone_buckler.png
assets/icons/items/bone_helmet.png
assets/icons/items/bone_hood.png
assets/icons/items/bone_robe.png
assets/icons/items/bone_sandals.png
assets/icons/items/carbon_axe.png
assets/icons/items/carbon_belt.png
assets/icons/items/carbon_bow.png
assets/icons/items/carbon_crossbow.png
assets/icons/items/carbon_dagger.png
assets/icons/items/carbon_greatsword.png
assets/icons/items/carbon_hammer.png
assets/icons/items/carbon_mace.png
assets/icons/items/carbon_orb.png
assets/icons/items/carbon_ring.png
assets/icons/items/carbon_shield.png
assets/icons/items/carbon_spear.png
assets/icons/items/carbon_staff.png
assets/icons/items/carbon_sword.png
assets/icons/items/carbon_wand.png
assets/icons/items/cold_mist_staff.png
assets/icons/items/cromo_bracers.png
assets/icons/items/cromo_buckler.png
assets/icons/items/cromo_helmet.png
assets/icons/items/cromo_hood.png
assets/icons/items/cromo_robe.png
assets/icons/items/cromo_sandals.png
assets/icons/items/diablica_espeja_amulet.png
assets/icons/items/diablica_espeja_back.png
assets/icons/items/diablica_espeja_chest.png
assets/icons/items/diablica_espeja_feet.png
assets/icons/items/diablica_espeja_hands.png
assets/icons/items/diablica_espeja_head.png
assets/icons/items/diablica_espeja_staff.png
assets/icons/items/diablica_espeja_waist.png
assets/icons/items/guayacan_bow.png
assets/icons/items/huaca_aguila.png
assets/icons/items/huaca_caiman.png
assets/icons/items/huaca_jaguar.png
assets/icons/items/huaca_murcielago.png
assets/icons/items/huaca_rana.png
assets/icons/items/huaca_tortuga.png
assets/icons/items/istmo_bracers.png
assets/icons/items/istmo_buckler.png
assets/icons/items/istmo_helmet.png
assets/icons/items/istmo_hood.png
assets/icons/items/istmo_robe.png
assets/icons/items/istmo_sandals.png
assets/icons/items/learning_01_amulet.png
assets/icons/items/learning_01_back.png
assets/icons/items/learning_01_chest.png
assets/icons/items/learning_01_head.png
assets/icons/items/learning_02_amulet.png
assets/icons/items/learning_02_back.png
assets/icons/items/learning_02_chest.png
assets/icons/items/learning_02_head.png
assets/icons/items/learning_03_amulet.png
assets/icons/items/learning_03_back.png
assets/icons/items/learning_03_chest.png
assets/icons/items/learning_03_head.png
assets/icons/items/learning_04_amulet.png
assets/icons/items/learning_04_back.png
assets/icons/items/learning_04_chest.png
assets/icons/items/learning_04_head.png
assets/icons/items/learning_05_amulet.png
assets/icons/items/learning_05_back.png
assets/icons/items/learning_05_chest.png
assets/icons/items/learning_05_head.png
assets/icons/items/learning_06_amulet.png
assets/icons/items/learning_06_back.png
assets/icons/items/learning_06_chest.png
assets/icons/items/learning_06_head.png
assets/icons/items/learning_07_amulet.png
assets/icons/items/learning_07_back.png
assets/icons/items/learning_07_chest.png
assets/icons/items/learning_07_head.png
assets/icons/items/learning_08_amulet.png
assets/icons/items/learning_08_back.png
assets/icons/items/learning_08_chest.png
assets/icons/items/learning_08_head.png
assets/icons/items/learning_09_amulet.png
assets/icons/items/learning_09_back.png
assets/icons/items/learning_09_chest.png
assets/icons/items/learning_09_head.png
assets/icons/items/learning_10_amulet.png
assets/icons/items/learning_10_back.png
assets/icons/items/learning_10_chest.png
assets/icons/items/learning_10_head.png
assets/icons/items/marea_axe.png
assets/icons/items/marea_belt.png
assets/icons/items/marea_bow.png
assets/icons/items/marea_crossbow.png
assets/icons/items/marea_dagger.png
assets/icons/items/marea_greatsword.png
assets/icons/items/marea_hammer.png
assets/icons/items/marea_mace.png
assets/icons/items/marea_orb.png
assets/icons/items/marea_ring.png
assets/icons/items/marea_shield.png
assets/icons/items/marea_spear.png
assets/icons/items/marea_staff.png
assets/icons/items/marea_sword.png
assets/icons/items/marea_wand.png
assets/icons/items/mount_dev_falcopama.png
assets/icons/items/mount_dev_falcopama_v2.png
assets/icons/items/mount_dev_falcopama_v3.png
assets/icons/items/mount_falcopama_air.png
assets/icons/items/mount_falcopama_brio.png
assets/icons/items/mount_falcopama_earth.png
assets/icons/items/mount_falcopama_fire.png
assets/icons/items/mount_falcopama_frost.png
assets/icons/items/mount_falcopama_lightning.png
assets/icons/items/mount_falcopama_water.png
assets/icons/items/nazareno_bow.png
assets/icons/items/niquel_axe.png
assets/icons/items/niquel_belt.png
assets/icons/items/niquel_bow.png
assets/icons/items/niquel_crossbow.png
assets/icons/items/niquel_dagger.png
assets/icons/items/niquel_greatsword.png
assets/icons/items/niquel_hammer.png
assets/icons/items/niquel_mace.png
assets/icons/items/niquel_orb.png
assets/icons/items/niquel_ring.png
assets/icons/items/niquel_shield.png
assets/icons/items/niquel_spear.png
assets/icons/items/niquel_staff.png
assets/icons/items/niquel_sword.png
assets/icons/items/niquel_wand.png
assets/icons/items/ovillo_de_regreso.png
assets/icons/items/perlanegra_bracers.png
assets/icons/items/perlanegra_buckler.png
assets/icons/items/perlanegra_helmet.png
assets/icons/items/perlanegra_hood.png
assets/icons/items/perlanegra_robe.png
assets/icons/items/perlanegra_sandals.png
assets/icons/items/renio_axe.png
assets/icons/items/renio_belt.png
assets/icons/items/renio_bow.png
assets/icons/items/renio_crossbow.png
assets/icons/items/renio_dagger.png
assets/icons/items/renio_greatsword.png
assets/icons/items/renio_hammer.png
assets/icons/items/renio_mace.png
assets/icons/items/renio_orb.png
assets/icons/items/renio_ring.png
assets/icons/items/renio_shield.png
assets/icons/items/renio_spear.png
assets/icons/items/renio_staff.png
assets/icons/items/renio_sword.png
assets/icons/items/renio_wand.png
assets/icons/items/route_01_air_amulet.png
assets/icons/items/route_01_air_back.png
assets/icons/items/route_01_air_chest.png
assets/icons/items/route_01_air_feet.png
assets/icons/items/route_01_air_hands.png
assets/icons/items/route_01_air_head.png
assets/icons/items/route_01_air_ring.png
assets/icons/items/route_01_air_waist.png
assets/icons/items/route_01_earth_amulet.png
assets/icons/items/route_01_earth_back.png
assets/icons/items/route_01_earth_chest.png
assets/icons/items/route_01_earth_feet.png
assets/icons/items/route_01_earth_hands.png
assets/icons/items/route_01_earth_head.png
assets/icons/items/route_01_earth_ring.png
assets/icons/items/route_01_earth_waist.png
assets/icons/items/route_01_fire_amulet.png
assets/icons/items/route_01_fire_back.png
assets/icons/items/route_01_fire_chest.png
assets/icons/items/route_01_fire_feet.png
assets/icons/items/route_01_fire_hands.png
assets/icons/items/route_01_fire_head.png
assets/icons/items/route_01_fire_ring.png
assets/icons/items/route_01_fire_waist.png
assets/icons/items/route_01_frost_amulet.png
assets/icons/items/route_01_frost_back.png
assets/icons/items/route_01_frost_chest.png
assets/icons/items/route_01_frost_feet.png
assets/icons/items/route_01_frost_hands.png
assets/icons/items/route_01_frost_head.png
assets/icons/items/route_01_frost_ring.png
assets/icons/items/route_01_frost_waist.png
assets/icons/items/route_01_lightning_amulet.png
assets/icons/items/route_01_lightning_back.png
assets/icons/items/route_01_lightning_chest.png
assets/icons/items/route_01_lightning_feet.png
assets/icons/items/route_01_lightning_hands.png
assets/icons/items/route_01_lightning_head.png
assets/icons/items/route_01_lightning_ring.png
assets/icons/items/route_01_lightning_waist.png
assets/icons/items/route_01_water_amulet.png
assets/icons/items/route_01_water_back.png
assets/icons/items/route_01_water_chest.png
assets/icons/items/route_01_water_feet.png
assets/icons/items/route_01_water_hands.png
assets/icons/items/route_01_water_head.png
assets/icons/items/route_01_water_ring.png
assets/icons/items/route_01_water_waist.png
assets/icons/items/route_02_air_amulet.png
assets/icons/items/route_02_air_back.png
assets/icons/items/route_02_air_chest.png
assets/icons/items/route_02_air_feet.png
assets/icons/items/route_02_air_hands.png
assets/icons/items/route_02_air_head.png
assets/icons/items/route_02_air_ring.png
assets/icons/items/route_02_air_waist.png
assets/icons/items/route_02_earth_amulet.png
assets/icons/items/route_02_earth_back.png
assets/icons/items/route_02_earth_chest.png
assets/icons/items/route_02_earth_feet.png
assets/icons/items/route_02_earth_hands.png
assets/icons/items/route_02_earth_head.png
assets/icons/items/route_02_earth_ring.png
assets/icons/items/route_02_earth_waist.png
assets/icons/items/route_02_fire_amulet.png
assets/icons/items/route_02_fire_back.png
assets/icons/items/route_02_fire_chest.png
assets/icons/items/route_02_fire_feet.png
assets/icons/items/route_02_fire_hands.png
assets/icons/items/route_02_fire_head.png
assets/icons/items/route_02_fire_ring.png
assets/icons/items/route_02_fire_waist.png
assets/icons/items/route_02_frost_amulet.png
assets/icons/items/route_02_frost_back.png
assets/icons/items/route_02_frost_chest.png
assets/icons/items/route_02_frost_feet.png
assets/icons/items/route_02_frost_hands.png
assets/icons/items/route_02_frost_head.png
assets/icons/items/route_02_frost_ring.png
assets/icons/items/route_02_frost_waist.png
assets/icons/items/route_02_lightning_amulet.png
assets/icons/items/route_02_lightning_back.png
assets/icons/items/route_02_lightning_chest.png
assets/icons/items/route_02_lightning_feet.png
assets/icons/items/route_02_lightning_hands.png
assets/icons/items/route_02_lightning_head.png
assets/icons/items/route_02_lightning_ring.png
assets/icons/items/route_02_lightning_waist.png
assets/icons/items/route_02_water_amulet.png
assets/icons/items/route_02_water_back.png
assets/icons/items/route_02_water_chest.png
assets/icons/items/route_02_water_feet.png
assets/icons/items/route_02_water_hands.png
assets/icons/items/route_02_water_head.png
assets/icons/items/route_02_water_ring.png
assets/icons/items/route_02_water_waist.png
assets/icons/items/route_03_air_amulet.png
assets/icons/items/route_03_air_back.png
assets/icons/items/route_03_air_chest.png
assets/icons/items/route_03_air_feet.png
assets/icons/items/route_03_air_hands.png
assets/icons/items/route_03_air_head.png
assets/icons/items/route_03_air_ring.png
assets/icons/items/route_03_air_waist.png
assets/icons/items/route_03_earth_amulet.png
assets/icons/items/route_03_earth_back.png
assets/icons/items/route_03_earth_chest.png
assets/icons/items/route_03_earth_feet.png
assets/icons/items/route_03_earth_hands.png
assets/icons/items/route_03_earth_head.png
assets/icons/items/route_03_earth_ring.png
assets/icons/items/route_03_earth_waist.png
assets/icons/items/route_03_fire_amulet.png
assets/icons/items/route_03_fire_back.png
assets/icons/items/route_03_fire_chest.png
assets/icons/items/route_03_fire_feet.png
assets/icons/items/route_03_fire_hands.png
assets/icons/items/route_03_fire_head.png
assets/icons/items/route_03_fire_ring.png
assets/icons/items/route_03_fire_waist.png
assets/icons/items/route_03_frost_amulet.png
assets/icons/items/route_03_frost_back.png
assets/icons/items/route_03_frost_chest.png
assets/icons/items/route_03_frost_feet.png
assets/icons/items/route_03_frost_hands.png
assets/icons/items/route_03_frost_head.png
assets/icons/items/route_03_frost_ring.png
assets/icons/items/route_03_frost_waist.png
assets/icons/items/route_03_lightning_amulet.png
assets/icons/items/route_03_lightning_back.png
assets/icons/items/route_03_lightning_chest.png
assets/icons/items/route_03_lightning_feet.png
assets/icons/items/route_03_lightning_hands.png
assets/icons/items/route_03_lightning_head.png
assets/icons/items/route_03_lightning_ring.png
assets/icons/items/route_03_lightning_waist.png
assets/icons/items/route_03_water_amulet.png
assets/icons/items/route_03_water_back.png
assets/icons/items/route_03_water_chest.png
assets/icons/items/route_03_water_feet.png
assets/icons/items/route_03_water_hands.png
assets/icons/items/route_03_water_head.png
assets/icons/items/route_03_water_ring.png
assets/icons/items/route_03_water_waist.png
assets/icons/items/route_04_air_amulet.png
assets/icons/items/route_04_air_back.png
assets/icons/items/route_04_air_chest.png
assets/icons/items/route_04_air_feet.png
assets/icons/items/route_04_air_hands.png
assets/icons/items/route_04_air_head.png
assets/icons/items/route_04_air_ring.png
assets/icons/items/route_04_air_waist.png
assets/icons/items/route_04_earth_amulet.png
assets/icons/items/route_04_earth_back.png
assets/icons/items/route_04_earth_chest.png
assets/icons/items/route_04_earth_feet.png
assets/icons/items/route_04_earth_hands.png
assets/icons/items/route_04_earth_head.png
assets/icons/items/route_04_earth_ring.png
assets/icons/items/route_04_earth_waist.png
assets/icons/items/route_04_fire_amulet.png
assets/icons/items/route_04_fire_back.png
assets/icons/items/route_04_fire_chest.png
assets/icons/items/route_04_fire_feet.png
assets/icons/items/route_04_fire_hands.png
assets/icons/items/route_04_fire_head.png
assets/icons/items/route_04_fire_ring.png
assets/icons/items/route_04_fire_waist.png
assets/icons/items/route_04_frost_amulet.png
assets/icons/items/route_04_frost_back.png
assets/icons/items/route_04_frost_chest.png
assets/icons/items/route_04_frost_feet.png
assets/icons/items/route_04_frost_hands.png
assets/icons/items/route_04_frost_head.png
assets/icons/items/route_04_frost_ring.png
assets/icons/items/route_04_frost_waist.png
assets/icons/items/route_04_lightning_amulet.png
assets/icons/items/route_04_lightning_back.png
assets/icons/items/route_04_lightning_chest.png
assets/icons/items/route_04_lightning_feet.png
assets/icons/items/route_04_lightning_hands.png
assets/icons/items/route_04_lightning_head.png
assets/icons/items/route_04_lightning_ring.png
assets/icons/items/route_04_lightning_waist.png
assets/icons/items/route_04_water_amulet.png
assets/icons/items/route_04_water_back.png
assets/icons/items/route_04_water_chest.png
assets/icons/items/route_04_water_feet.png
assets/icons/items/route_04_water_hands.png
assets/icons/items/route_04_water_head.png
assets/icons/items/route_04_water_ring.png
assets/icons/items/route_04_water_waist.png
assets/icons/items/route_05_air_amulet.png
assets/icons/items/route_05_air_back.png
assets/icons/items/route_05_air_chest.png
assets/icons/items/route_05_air_feet.png
assets/icons/items/route_05_air_hands.png
assets/icons/items/route_05_air_head.png
assets/icons/items/route_05_air_ring.png
assets/icons/items/route_05_air_waist.png
assets/icons/items/route_05_earth_amulet.png
assets/icons/items/route_05_earth_back.png
assets/icons/items/route_05_earth_chest.png
assets/icons/items/route_05_earth_feet.png
assets/icons/items/route_05_earth_hands.png
assets/icons/items/route_05_earth_head.png
assets/icons/items/route_05_earth_ring.png
assets/icons/items/route_05_earth_waist.png
assets/icons/items/route_05_fire_amulet.png
assets/icons/items/route_05_fire_back.png
assets/icons/items/route_05_fire_chest.png
assets/icons/items/route_05_fire_feet.png
assets/icons/items/route_05_fire_hands.png
assets/icons/items/route_05_fire_head.png
assets/icons/items/route_05_fire_ring.png
assets/icons/items/route_05_fire_waist.png
assets/icons/items/route_05_frost_amulet.png
assets/icons/items/route_05_frost_back.png
assets/icons/items/route_05_frost_chest.png
assets/icons/items/route_05_frost_feet.png
assets/icons/items/route_05_frost_hands.png
assets/icons/items/route_05_frost_head.png
assets/icons/items/route_05_frost_ring.png
assets/icons/items/route_05_frost_waist.png
assets/icons/items/route_05_lightning_amulet.png
assets/icons/items/route_05_lightning_back.png
assets/icons/items/route_05_lightning_chest.png
assets/icons/items/route_05_lightning_feet.png
assets/icons/items/route_05_lightning_hands.png
assets/icons/items/route_05_lightning_head.png
assets/icons/items/route_05_lightning_ring.png
assets/icons/items/route_05_lightning_waist.png
assets/icons/items/route_05_water_amulet.png
assets/icons/items/route_05_water_back.png
assets/icons/items/route_05_water_chest.png
assets/icons/items/route_05_water_feet.png
assets/icons/items/route_05_water_hands.png
assets/icons/items/route_05_water_head.png
assets/icons/items/route_05_water_ring.png
assets/icons/items/route_05_water_waist.png
assets/icons/items/route_06_air_amulet.png
assets/icons/items/route_06_air_back.png
assets/icons/items/route_06_air_chest.png
assets/icons/items/route_06_air_feet.png
assets/icons/items/route_06_air_hands.png
assets/icons/items/route_06_air_head.png
assets/icons/items/route_06_air_ring.png
assets/icons/items/route_06_air_waist.png
assets/icons/items/route_06_earth_amulet.png
assets/icons/items/route_06_earth_back.png
assets/icons/items/route_06_earth_chest.png
assets/icons/items/route_06_earth_feet.png
assets/icons/items/route_06_earth_hands.png
assets/icons/items/route_06_earth_head.png
assets/icons/items/route_06_earth_ring.png
assets/icons/items/route_06_earth_waist.png
assets/icons/items/route_06_fire_amulet.png
assets/icons/items/route_06_fire_back.png
assets/icons/items/route_06_fire_chest.png
assets/icons/items/route_06_fire_feet.png
assets/icons/items/route_06_fire_hands.png
assets/icons/items/route_06_fire_head.png
assets/icons/items/route_06_fire_ring.png
assets/icons/items/route_06_fire_waist.png
assets/icons/items/route_06_frost_amulet.png
assets/icons/items/route_06_frost_back.png
assets/icons/items/route_06_frost_chest.png
assets/icons/items/route_06_frost_feet.png
assets/icons/items/route_06_frost_hands.png
assets/icons/items/route_06_frost_head.png
assets/icons/items/route_06_frost_ring.png
assets/icons/items/route_06_frost_waist.png
assets/icons/items/route_06_lightning_amulet.png
assets/icons/items/route_06_lightning_back.png
assets/icons/items/route_06_lightning_chest.png
assets/icons/items/route_06_lightning_feet.png
assets/icons/items/route_06_lightning_hands.png
assets/icons/items/route_06_lightning_head.png
assets/icons/items/route_06_lightning_ring.png
assets/icons/items/route_06_lightning_waist.png
assets/icons/items/route_06_water_amulet.png
assets/icons/items/route_06_water_back.png
assets/icons/items/route_06_water_chest.png
assets/icons/items/route_06_water_feet.png
assets/icons/items/route_06_water_hands.png
assets/icons/items/route_06_water_head.png
assets/icons/items/route_06_water_ring.png
assets/icons/items/route_06_water_waist.png
assets/icons/items/route_07_air_amulet.png
assets/icons/items/route_07_air_back.png
assets/icons/items/route_07_air_chest.png
assets/icons/items/route_07_air_feet.png
assets/icons/items/route_07_air_hands.png
assets/icons/items/route_07_air_head.png
assets/icons/items/route_07_air_ring.png
assets/icons/items/route_07_air_waist.png
assets/icons/items/route_07_earth_amulet.png
assets/icons/items/route_07_earth_back.png
assets/icons/items/route_07_earth_chest.png
assets/icons/items/route_07_earth_feet.png
assets/icons/items/route_07_earth_hands.png
assets/icons/items/route_07_earth_head.png
assets/icons/items/route_07_earth_ring.png
assets/icons/items/route_07_earth_waist.png
assets/icons/items/route_07_fire_amulet.png
assets/icons/items/route_07_fire_back.png
assets/icons/items/route_07_fire_chest.png
assets/icons/items/route_07_fire_feet.png
assets/icons/items/route_07_fire_hands.png
assets/icons/items/route_07_fire_head.png
assets/icons/items/route_07_fire_ring.png
assets/icons/items/route_07_fire_waist.png
assets/icons/items/route_07_frost_amulet.png
assets/icons/items/route_07_frost_back.png
assets/icons/items/route_07_frost_chest.png
assets/icons/items/route_07_frost_feet.png
assets/icons/items/route_07_frost_hands.png
assets/icons/items/route_07_frost_head.png
assets/icons/items/route_07_frost_ring.png
assets/icons/items/route_07_frost_waist.png
assets/icons/items/route_07_lightning_amulet.png
assets/icons/items/route_07_lightning_back.png
assets/icons/items/route_07_lightning_chest.png
assets/icons/items/route_07_lightning_feet.png
assets/icons/items/route_07_lightning_hands.png
assets/icons/items/route_07_lightning_head.png
assets/icons/items/route_07_lightning_ring.png
assets/icons/items/route_07_lightning_waist.png
assets/icons/items/route_07_water_amulet.png
assets/icons/items/route_07_water_back.png
assets/icons/items/route_07_water_chest.png
assets/icons/items/route_07_water_feet.png
assets/icons/items/route_07_water_hands.png
assets/icons/items/route_07_water_head.png
assets/icons/items/route_07_water_ring.png
assets/icons/items/route_07_water_waist.png
assets/icons/items/route_08_air_amulet.png
assets/icons/items/route_08_air_back.png
assets/icons/items/route_08_air_chest.png
assets/icons/items/route_08_air_feet.png
assets/icons/items/route_08_air_hands.png
assets/icons/items/route_08_air_head.png
assets/icons/items/route_08_air_ring.png
assets/icons/items/route_08_air_waist.png
assets/icons/items/route_08_earth_amulet.png
assets/icons/items/route_08_earth_back.png
assets/icons/items/route_08_earth_chest.png
assets/icons/items/route_08_earth_feet.png
assets/icons/items/route_08_earth_hands.png
assets/icons/items/route_08_earth_head.png
assets/icons/items/route_08_earth_ring.png
assets/icons/items/route_08_earth_waist.png
assets/icons/items/route_08_fire_amulet.png
assets/icons/items/route_08_fire_back.png
assets/icons/items/route_08_fire_chest.png
assets/icons/items/route_08_fire_feet.png
assets/icons/items/route_08_fire_hands.png
assets/icons/items/route_08_fire_head.png
assets/icons/items/route_08_fire_ring.png
assets/icons/items/route_08_fire_waist.png
assets/icons/items/route_08_frost_amulet.png
assets/icons/items/route_08_frost_back.png
assets/icons/items/route_08_frost_chest.png
assets/icons/items/route_08_frost_feet.png
assets/icons/items/route_08_frost_hands.png
assets/icons/items/route_08_frost_head.png
assets/icons/items/route_08_frost_ring.png
assets/icons/items/route_08_frost_waist.png
assets/icons/items/route_08_lightning_amulet.png
assets/icons/items/route_08_lightning_back.png
assets/icons/items/route_08_lightning_chest.png
assets/icons/items/route_08_lightning_feet.png
assets/icons/items/route_08_lightning_hands.png
assets/icons/items/route_08_lightning_head.png
assets/icons/items/route_08_lightning_ring.png
assets/icons/items/route_08_lightning_waist.png
assets/icons/items/route_08_water_amulet.png
assets/icons/items/route_08_water_back.png
assets/icons/items/route_08_water_chest.png
assets/icons/items/route_08_water_feet.png
assets/icons/items/route_08_water_hands.png
assets/icons/items/route_08_water_head.png
assets/icons/items/route_08_water_ring.png
assets/icons/items/route_08_water_waist.png
assets/icons/items/route_09_air_amulet.png
assets/icons/items/route_09_air_back.png
assets/icons/items/route_09_air_chest.png
assets/icons/items/route_09_air_feet.png
assets/icons/items/route_09_air_hands.png
assets/icons/items/route_09_air_head.png
assets/icons/items/route_09_air_ring.png
assets/icons/items/route_09_air_waist.png
assets/icons/items/route_09_earth_amulet.png
assets/icons/items/route_09_earth_back.png
assets/icons/items/route_09_earth_chest.png
assets/icons/items/route_09_earth_feet.png
assets/icons/items/route_09_earth_hands.png
assets/icons/items/route_09_earth_head.png
assets/icons/items/route_09_earth_ring.png
assets/icons/items/route_09_earth_waist.png
assets/icons/items/route_09_fire_amulet.png
assets/icons/items/route_09_fire_back.png
assets/icons/items/route_09_fire_chest.png
assets/icons/items/route_09_fire_feet.png
assets/icons/items/route_09_fire_hands.png
assets/icons/items/route_09_fire_head.png
assets/icons/items/route_09_fire_ring.png
assets/icons/items/route_09_fire_waist.png
assets/icons/items/route_09_frost_amulet.png
assets/icons/items/route_09_frost_back.png
assets/icons/items/route_09_frost_chest.png
assets/icons/items/route_09_frost_feet.png
assets/icons/items/route_09_frost_hands.png
assets/icons/items/route_09_frost_head.png
assets/icons/items/route_09_frost_ring.png
assets/icons/items/route_09_frost_waist.png
assets/icons/items/route_09_lightning_amulet.png
assets/icons/items/route_09_lightning_back.png
assets/icons/items/route_09_lightning_chest.png
assets/icons/items/route_09_lightning_feet.png
assets/icons/items/route_09_lightning_hands.png
assets/icons/items/route_09_lightning_head.png
assets/icons/items/route_09_lightning_ring.png
assets/icons/items/route_09_lightning_waist.png
assets/icons/items/route_09_water_amulet.png
assets/icons/items/route_09_water_back.png
assets/icons/items/route_09_water_chest.png
assets/icons/items/route_09_water_feet.png
assets/icons/items/route_09_water_hands.png
assets/icons/items/route_09_water_head.png
assets/icons/items/route_09_water_ring.png
assets/icons/items/route_09_water_waist.png
assets/icons/items/route_10_air_amulet.png
assets/icons/items/route_10_air_back.png
assets/icons/items/route_10_air_chest.png
assets/icons/items/route_10_air_feet.png
assets/icons/items/route_10_air_hands.png
assets/icons/items/route_10_air_head.png
assets/icons/items/route_10_air_ring.png
assets/icons/items/route_10_air_waist.png
assets/icons/items/route_10_earth_amulet.png
assets/icons/items/route_10_earth_back.png
assets/icons/items/route_10_earth_chest.png
assets/icons/items/route_10_earth_feet.png
assets/icons/items/route_10_earth_hands.png
assets/icons/items/route_10_earth_head.png
assets/icons/items/route_10_earth_ring.png
assets/icons/items/route_10_earth_waist.png
assets/icons/items/route_10_fire_amulet.png
assets/icons/items/route_10_fire_back.png
assets/icons/items/route_10_fire_chest.png
assets/icons/items/route_10_fire_feet.png
assets/icons/items/route_10_fire_hands.png
assets/icons/items/route_10_fire_head.png
assets/icons/items/route_10_fire_ring.png
assets/icons/items/route_10_fire_waist.png
assets/icons/items/route_10_frost_amulet.png
assets/icons/items/route_10_frost_back.png
assets/icons/items/route_10_frost_chest.png
assets/icons/items/route_10_frost_feet.png
assets/icons/items/route_10_frost_hands.png
assets/icons/items/route_10_frost_head.png
assets/icons/items/route_10_frost_ring.png
assets/icons/items/route_10_frost_waist.png
assets/icons/items/route_10_lightning_amulet.png
assets/icons/items/route_10_lightning_back.png
assets/icons/items/route_10_lightning_chest.png
assets/icons/items/route_10_lightning_feet.png
assets/icons/items/route_10_lightning_hands.png
assets/icons/items/route_10_lightning_head.png
assets/icons/items/route_10_lightning_ring.png
assets/icons/items/route_10_lightning_waist.png
assets/icons/items/route_10_water_amulet.png
assets/icons/items/route_10_water_back.png
assets/icons/items/route_10_water_chest.png
assets/icons/items/route_10_water_feet.png
assets/icons/items/route_10_water_hands.png
assets/icons/items/route_10_water_head.png
assets/icons/items/route_10_water_ring.png
assets/icons/items/route_10_water_waist.png
assets/icons/items/spec_01_endurance_chest.png
assets/icons/items/spec_01_endurance_feet.png
assets/icons/items/spec_01_endurance_hands.png
assets/icons/items/spec_01_endurance_head.png
assets/icons/items/spec_01_precision_chest.png
assets/icons/items/spec_01_precision_feet.png
assets/icons/items/spec_01_precision_hands.png
assets/icons/items/spec_01_precision_head.png
assets/icons/items/spec_01_spirit_chest.png
assets/icons/items/spec_01_spirit_feet.png
assets/icons/items/spec_01_spirit_hands.png
assets/icons/items/spec_01_spirit_head.png
assets/icons/items/spec_01_support_chest.png
assets/icons/items/spec_01_support_feet.png
assets/icons/items/spec_01_support_hands.png
assets/icons/items/spec_01_support_head.png
assets/icons/items/spec_02_endurance_chest.png
assets/icons/items/spec_02_endurance_feet.png
assets/icons/items/spec_02_endurance_hands.png
assets/icons/items/spec_02_endurance_head.png
assets/icons/items/spec_02_precision_chest.png
assets/icons/items/spec_02_precision_feet.png
assets/icons/items/spec_02_precision_hands.png
assets/icons/items/spec_02_precision_head.png
assets/icons/items/spec_02_spirit_chest.png
assets/icons/items/spec_02_spirit_feet.png
assets/icons/items/spec_02_spirit_hands.png
assets/icons/items/spec_02_spirit_head.png
assets/icons/items/spec_02_support_chest.png
assets/icons/items/spec_02_support_feet.png
assets/icons/items/spec_02_support_hands.png
assets/icons/items/spec_02_support_head.png
assets/icons/items/spec_03_endurance_chest.png
assets/icons/items/spec_03_endurance_feet.png
assets/icons/items/spec_03_endurance_hands.png
assets/icons/items/spec_03_endurance_head.png
assets/icons/items/spec_03_precision_chest.png
assets/icons/items/spec_03_precision_feet.png
assets/icons/items/spec_03_precision_hands.png
assets/icons/items/spec_03_precision_head.png
assets/icons/items/spec_03_spirit_chest.png
assets/icons/items/spec_03_spirit_feet.png
assets/icons/items/spec_03_spirit_hands.png
assets/icons/items/spec_03_spirit_head.png
assets/icons/items/spec_03_support_chest.png
assets/icons/items/spec_03_support_feet.png
assets/icons/items/spec_03_support_hands.png
assets/icons/items/spec_03_support_head.png
assets/icons/items/spec_04_endurance_chest.png
assets/icons/items/spec_04_endurance_feet.png
assets/icons/items/spec_04_endurance_hands.png
assets/icons/items/spec_04_endurance_head.png
assets/icons/items/spec_04_precision_chest.png
assets/icons/items/spec_04_precision_feet.png
assets/icons/items/spec_04_precision_hands.png
assets/icons/items/spec_04_precision_head.png
assets/icons/items/spec_04_spirit_chest.png
assets/icons/items/spec_04_spirit_feet.png
assets/icons/items/spec_04_spirit_hands.png
assets/icons/items/spec_04_spirit_head.png
assets/icons/items/spec_04_support_chest.png
assets/icons/items/spec_04_support_feet.png
assets/icons/items/spec_04_support_hands.png
assets/icons/items/spec_04_support_head.png
assets/icons/items/spec_05_endurance_chest.png
assets/icons/items/spec_05_endurance_feet.png
assets/icons/items/spec_05_endurance_hands.png
assets/icons/items/spec_05_endurance_head.png
assets/icons/items/spec_05_precision_chest.png
assets/icons/items/spec_05_precision_feet.png
assets/icons/items/spec_05_precision_hands.png
assets/icons/items/spec_05_precision_head.png
assets/icons/items/spec_05_spirit_chest.png
assets/icons/items/spec_05_spirit_feet.png
assets/icons/items/spec_05_spirit_hands.png
assets/icons/items/spec_05_spirit_head.png
assets/icons/items/spec_05_support_chest.png
assets/icons/items/spec_05_support_feet.png
assets/icons/items/spec_05_support_hands.png
assets/icons/items/spec_05_support_head.png
assets/icons/items/spec_06_endurance_chest.png
assets/icons/items/spec_06_endurance_feet.png
assets/icons/items/spec_06_endurance_hands.png
assets/icons/items/spec_06_endurance_head.png
assets/icons/items/spec_06_precision_chest.png
assets/icons/items/spec_06_precision_feet.png
assets/icons/items/spec_06_precision_hands.png
assets/icons/items/spec_06_precision_head.png
assets/icons/items/spec_06_spirit_chest.png
assets/icons/items/spec_06_spirit_feet.png
assets/icons/items/spec_06_spirit_hands.png
assets/icons/items/spec_06_spirit_head.png
assets/icons/items/spec_06_support_chest.png
assets/icons/items/spec_06_support_feet.png
assets/icons/items/spec_06_support_hands.png
assets/icons/items/spec_06_support_head.png
assets/icons/items/spec_07_endurance_chest.png
assets/icons/items/spec_07_endurance_feet.png
assets/icons/items/spec_07_endurance_hands.png
assets/icons/items/spec_07_endurance_head.png
assets/icons/items/spec_07_precision_chest.png
assets/icons/items/spec_07_precision_feet.png
assets/icons/items/spec_07_precision_hands.png
assets/icons/items/spec_07_precision_head.png
assets/icons/items/spec_07_spirit_chest.png
assets/icons/items/spec_07_spirit_feet.png
assets/icons/items/spec_07_spirit_hands.png
assets/icons/items/spec_07_spirit_head.png
assets/icons/items/spec_07_support_chest.png
assets/icons/items/spec_07_support_feet.png
assets/icons/items/spec_07_support_hands.png
assets/icons/items/spec_07_support_head.png
assets/icons/items/spec_08_endurance_chest.png
assets/icons/items/spec_08_endurance_feet.png
assets/icons/items/spec_08_endurance_hands.png
assets/icons/items/spec_08_endurance_head.png
assets/icons/items/spec_08_precision_chest.png
assets/icons/items/spec_08_precision_feet.png
assets/icons/items/spec_08_precision_hands.png
assets/icons/items/spec_08_precision_head.png
assets/icons/items/spec_08_spirit_chest.png
assets/icons/items/spec_08_spirit_feet.png
assets/icons/items/spec_08_spirit_hands.png
assets/icons/items/spec_08_spirit_head.png
assets/icons/items/spec_08_support_chest.png
assets/icons/items/spec_08_support_feet.png
assets/icons/items/spec_08_support_hands.png
assets/icons/items/spec_08_support_head.png
assets/icons/items/spec_09_endurance_chest.png
assets/icons/items/spec_09_endurance_feet.png
assets/icons/items/spec_09_endurance_hands.png
assets/icons/items/spec_09_endurance_head.png
assets/icons/items/spec_09_precision_chest.png
assets/icons/items/spec_09_precision_feet.png
assets/icons/items/spec_09_precision_hands.png
assets/icons/items/spec_09_precision_head.png
assets/icons/items/spec_09_spirit_chest.png
assets/icons/items/spec_09_spirit_feet.png
assets/icons/items/spec_09_spirit_hands.png
assets/icons/items/spec_09_spirit_head.png
assets/icons/items/spec_09_support_chest.png
assets/icons/items/spec_09_support_feet.png
assets/icons/items/spec_09_support_hands.png
assets/icons/items/spec_09_support_head.png
assets/icons/items/spec_10_endurance_chest.png
assets/icons/items/spec_10_endurance_feet.png
assets/icons/items/spec_10_endurance_hands.png
assets/icons/items/spec_10_endurance_head.png
assets/icons/items/spec_10_precision_chest.png
assets/icons/items/spec_10_precision_feet.png
assets/icons/items/spec_10_precision_hands.png
assets/icons/items/spec_10_precision_head.png
assets/icons/items/spec_10_spirit_chest.png
assets/icons/items/spec_10_spirit_feet.png
assets/icons/items/spec_10_spirit_hands.png
assets/icons/items/spec_10_spirit_head.png
assets/icons/items/spec_10_support_chest.png
assets/icons/items/spec_10_support_feet.png
assets/icons/items/spec_10_support_hands.png
assets/icons/items/spec_10_support_head.png
assets/icons/items/tri_compas_aire_hielo_rayo_back.png
assets/icons/items/tri_compas_aire_hielo_rayo_chest.png
assets/icons/items/tri_compas_aire_hielo_rayo_feet.png
assets/icons/items/tri_compas_aire_hielo_rayo_hands.png
assets/icons/items/tri_compas_aire_hielo_rayo_head.png
assets/icons/items/tri_compas_tierra_aire_rayo_back.png
assets/icons/items/tri_compas_tierra_aire_rayo_chest.png
assets/icons/items/tri_compas_tierra_aire_rayo_feet.png
assets/icons/items/tri_compas_tierra_aire_rayo_hands.png
assets/icons/items/tri_compas_tierra_aire_rayo_head.png
assets/icons/items/tri_compas_tierra_fuego_agua_back.png
assets/icons/items/tri_compas_tierra_fuego_agua_chest.png
assets/icons/items/tri_compas_tierra_fuego_agua_feet.png
assets/icons/items/tri_compas_tierra_fuego_agua_hands.png
assets/icons/items/tri_compas_tierra_fuego_agua_head.png
assets/icons/items/tri_dos_mares_back.png
assets/icons/items/tri_dos_mares_chest.png
assets/icons/items/tri_dos_mares_feet.png
assets/icons/items/tri_dos_mares_hands.png
assets/icons/items/tri_dos_mares_head.png
assets/icons/items/tri_tambor_azuero_back.png
assets/icons/items/tri_tambor_azuero_chest.png
assets/icons/items/tri_tambor_azuero_feet.png
assets/icons/items/tri_tambor_azuero_hands.png
assets/icons/items/tri_tambor_azuero_head.png
assets/icons/items/tri_tres_corrientes_back.png
assets/icons/items/tri_tres_corrientes_chest.png
assets/icons/items/tri_tres_corrientes_feet.png
assets/icons/items/tri_tres_corrientes_hands.png
assets/icons/items/tri_tres_corrientes_head.png
-->
| 2026-11-21 | `assets/models/mazmorra.glb` (regenerado), `scripts/blender/mazmorra.py`, `scripts/blender/validar_entrada_cripta.py` | Boceto original del frente de la cripta (OMP-POL-01) regenerado desde cero con primitivas propias en Blender 5.2: arco de piedra de 4,72 m con basa, capitel, dovelas y llave luminosa, montículo que abraza la boca, hueco cerrado a negrura, peldaños, mangos de antorcha y letrero. 3.944 tri (antes 3.472), mismos nombres de malla y origen | FrankmanGames + agente local OMP | Propia del proyecto | Procedural, sin imágenes ni modelos externos; comparativa en `work/omp-pol01/` |
| 2026-11-22 | `assets/textures/baldosa_raices.png`, `assets/textures/muro_raices.png`, `assets/textures/baldosa_humedo.png`, `assets/textures/muro_humedo.png`, `assets/textures/baldosa_oro.png`, `assets/textures/muro_oro.png`, `scripts/blender/validar_tramos_cripta.py` | Seis texturas procedurales grises repetibles generadas desde cero por `scripts/blender/mazmorra.py` con numpy (OMP-POL-02): losas con raíces, regueros de agua y musgo, y veta metálica según el tramo de profundidad 1–30 / 31–70 / 71–100; viajan casi blancas — el tinte lo pone el tema del piso (contrato en `work/omp-pol02/CONTRATO.md`) | FrankmanGames + agente local OMP | Propia del proyecto | Sin imágenes externas; validador de costuras en verde, lámina tintada en `work/omp-pol02/lamina.png` |
| 2026-11-21 | `assets/models/sato_jefe.glb`, `assets/models/tigrillo_ceniza.glb`, `assets/models/coyote_helada.glb`, `arte/blender/lobos_coyotes.blend`, `scripts/blender/lobos_coyotes.py`, `scripts/blender/validar_lobos.py`, `scripts/blender/revisar_lobos.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-18). Los tres cánidos y felinos que hoy son la bestia teñida, el jaguar y el zorro aproximados. Comparten el esqueleto FG_Bestia de enemigos.py con los ocho clips de la plantilla bestia, cada uno con silueta propia: el Sato Jefe de la Jauría — perro grande de cabeza ancha, cresta erizada, una oreja rajada, collar de clavos y colmillos asomando; el Tigrillo de Ceniza — gato montes bajo de hocico corto, orejas anchas, bigotes, ojos verdes con lágrimas de carbón, rosetas negras y cola espesa en arco bajo con anillos; el Coyote de la Helada — flaco y patilargo, hocico de tijera, antifaz de antiparras, cuello y punta de cola de escarcha y costillas marcadas; el tigrillo ruge bajo y el coyote aulla largo. Clean-room, sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-18/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: sato 1.016 (1,16 m), tigrillo 944 (0,54 m), coyote 876 (0,75 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/diablo_rojo.glb`, `assets/models/chofer_sin_frenos.glb`, `assets/models/mono_titi.glb`, `arte/blender/espantos_ancon.blend`, `scripts/blender/espantos_ancon.py`, `scripts/blender/validar_espantos_ancon.py`, `scripts/blender/revisar_espantos_ancon.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-17). Los tres espantos nocturnos del Cerro Ancón que hoy son el personaje y la bestia teñidos. Leyenda escrita desde cero: el Diablo Rojo Desbocado — bus rojo del Expreso Ancón que sube el cerro de noche sin frenos, con rig propio FG_DiabloRojo (chasis, capó, paragolpes-mandíbula que mastica, bocinas al techo y cuatro ruedas-pata que giran), ojos enormes en el parabrisas, puertas traseras echando humo y embestida de bocinazo; El Chofer Sin Frenos — calavera pegada al uniforme de la ruta, guayabera crema con chupla y bolsillos, corbata negra floja, tirantes, gorra de galón dorado, bigote de alambre, puro encendido y un timón de bus como hacha, sobre el rig humano común; el Mono Tití Trasnochado — el fiscal chismoso del cerro, lomo gris azulado, gorro negro hasta las orejas, mofletes y pechera crema, ojos de ámbar redondísimos y cola peluda en alto con punta clara, rig cuadrúpedo FG_MonoTiti con chillido y mordisco. Clean-room, sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-17/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: bus 768 (1,55 m alto, 1,95 m largo), chofer 756 (1,71 m), tití 676 (0,49 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/recolector_cafe.glb`, `assets/models/capataz_cafetal.glb`, `assets/models/fresero_tirador.glb`, `arte/blender/gente_del_cafe.blend`, `scripts/blender/gente_del_cafe.py`, `scripts/blender/validar_gente_del_cafe.py`, `scripts/blender/revisar_gente_del_cafe.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-16). Tres humanoides de los cerros que hoy son el personaje y el arquero tenidos, sobre el esqueleto humano común de fg_rig con los seis clips de siempre: el recolector de café rabioso, flaco y ceñudo, camisa tierra arremangada, sombrero pelao de paja, costal de cerezas al hombro y zurriago de fustazo; el capataz del cafetal, ancho de levita vino con peto claro, botones de oro, reloj de cadena al vientre, sombrero de ala chata, bigote y garrote de guayacán, Reposo en jarras; el fresero francotirador de Cerro Punta, cachucha de lana con pompón, bufanda ondeando, gabardina de campo, coldre de fresas cruzado al pecho como cartuchera y escopeta de palo, con `Disparar` de puntería. Clean-room: sin material de terceros; láminas `revision_*.png` (antes y después) en `work/omp-fa-16/` | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: recolector 788 (1,63 m), capataz 872 (1,83 m), fresero 788 (1,68 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/yeti_baru.glb`, `assets/models/coloso_embalse.glb`, `assets/models/ventarron.glb`, `arte/blender/gigantes.blend`, `scripts/blender/gigantes.py`, `scripts/blender/validar_gigantes.py`, `scripts/blender/revisar_gigantes.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-15). Tres gigantes que hoy son el personaje genético a escala 1,25. El yeti y el coloso van sobre el esqueleto humano común de fg_rig (mismos clips Reposo/Caminar/Correr/Rodar/Golpeado/Morir) más Atacar de martillazo con dos manos; el ventarrón no tiene piernas: rig propio FG_Ventarron de torbellino en tres tramos que ondea y gira al caminar, como la sirena de FA-14. Folklore escrito desde cero: Abominable Turista del Barú — dos metros setenta de piel gris con mechones, gorro andino de orejeras, mochila roja de sendero con rollo, cantimplora y cámara colgando; Coloso del Embalse — tres metros de hormigón de presa, hombros de losa con musgo, grietas en zigzag que rezuman agua azul y ojos de aliviadero; Ventarrón Andante — embudo de nubes de dos metros noventa con copete peinado hacia atrás, boca de silbido, brazos de ráfaga y hojas verdes dando vueltas al torbellino. Láminas `revision_{yeti_baru,coloso_embalse,ventarron}.png` (5 vistas + 5 pasos) en `work/omp-fa-15/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: yeti 848 (2,75 m), coloso 452 (2,80 m), ventarrón 660 (2,93 m); validador en verde; nombres provisionales — la entrada en `data/` la decide Junie (JL-45) |
| 2026-11-21 | `assets/models/bruja_manglar.glb`, `assets/models/bruja_bajareque.glb`, `assets/models/brujo_darien.glb`, `assets/models/bruja_perlas.glb`, `assets/models/sirena_desafinada.glb`, `arte/blender/brujas_sirena.blend`, `scripts/blender/brujas_sirena.py`, `scripts/blender/validar_brujas_sirena.py`, `scripts/blender/revisar_brujas_sirena.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (OMP-FA-14). Cinco enemigos brujo/sirena sobre el esqueleto humano común de fg_rig (mismos clips Reposo/Caminar/Correr/Rodar/Golpeado/Morir) más el gesto propio de cada uno, cada uno con silueta legible de lejos. Folklore panameño escrito desde cero: bruja del manglar de sombrero de palma ancho, toga musgo y bastón con cangrejo (Chame); vieja de bajareque encorvada, cofia gris, cestito de humo y farol (Bocas); brujo de Darién con antifaz de jaguar de rendijas, faldín de hojas y penacho de plumas anchas (Darién); bruja de perlas con corona de cinco conchas en abanico, vestido de nácar y un cordón de perlas (Gulf); sirena desafinada de cola escamada con aletas laterales, melena de algas, concha-voz en la mano y corales pegados al cráneo que escupe al cantar (Bocas). Láminas `revision_{bruja_manglar,bruja_bajareque,brujo_darien,bruja_perlas,sirena_desafinada}.png` (5 vistas + 5 pasos) en `work/omp-fa-14/`, sin material de terceros de referencia | OMP (agente, generadores `scripts/blender/`) | Propiedad de FrankmanGames (original, clean-room) | Triángulos: manglar 764, bajareque 780, darién 680, perlas 1032, sirena 864; validador en verde |
| 2026-11-21 | `assets/models/tiburon.glb`, `assets/models/calamar.glb`, `arte/blender/fauna_perlas2.blend`, `scripts/blender/fauna_perlas2.py`, `scripts/blender/validar_fauna_perlas2.py`, `scripts/blender/revisar_fauna_perlas2.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs, tubos y polygonadas faceteadas; tiburon martillo con cefalolobo en T y ojos en las puntas, boca ventral con dientes triangulares, cinco branquias, aleta dorsal alta y cola de dos lobulos, apoyado en las puntas de las aletas pectorales y pelvicas; calamar con manto conico y sus aletas, corona de seis brazos ondulados y dos brazos alimentadores con maza de ventosas, pico y ojos enormes de iris dorado); laminas `revision_tiburon.png`/`revision_calamar.png` (5 vistas + 5 pasos) y las 40 vistas sueltas en `work/omp-fa-09/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-09: tiburon martillo patron (`perlas_shark`, elite, 626 triangulos, 1,90 m de punta de martillo a lobulo de cola x 0,88 m de envergadura de aletas x 1,11 m de alto) y calamar gigante madrugada (`perlas_squid`, melee nocturno, 768 triangulos, 1,37 m de los brazos al apice del manto x 0,56 m de ancho x 1,41 m de alto), ambos del Archipielago de las Perlas, que hoy se ven como lobo tenido y diablillo (`work/junie-jl-63/NOMBRE_MODELO.md`, prioridad alta). Rigs `FG_Tiburon` (11 huesos: hips/chest/head/jaw/tail1-3/pecL-R/pelL-R) y `FG_Calamar` (21 huesos: hips/head/jaw/eyeL-R, seis brazos tent1-6 con tip, dos alimentadores fang1-2 con Tip), cinco clips (Reposo, Caminar, Atacar, Golpeado, Morir) sin sufijo y sin salto; el tiburon camina en el sitio ondulando el cuerpo de lado como un pez fuera del agua (las aletas hacen de patas rigidas, convencion de la casa: el juego anda por el suelo, igual que el caiman de FA-02), mandoble de cabeza con la boca abierta y las pectorales abiertas; el calamar ondula la corona de brazos con fase escalonada i/6, clava las dos mazas por delante al atacar y se desploma de brazos al morir. Apoyo z~0 (0,026 y 0,031), materiales tenibles skin/cloth/trim/hair/gear mas ojo propio (ojo_perlas2). Sin lamina REF-01: silueta de campo del martillo y del calamar anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/ostra.glb`, `assets/models/perla.glb`, `arte/blender/fauna_perlas.blend`, `scripts/blender/fauna_perlas.py`, `scripts/blender/validar_fauna_perlas.py`, `scripts/blender/revisar_fauna_perlas.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; bivalvo de dos valvas en abanico con borde festoneado, gozne, siete dientes por valva que engranan al cerrar, cuerpo blando con lengua, manto en fleco, dos ojos en pedúnculo que asoman por el borde delantero y barba de byso para la ostra, y esfera de nácar con ojos de caricatura, cejas de cordel, bocita y nudo del cordel encima para la perla rodante); láminas `revision_ostra.png`/`revision_perla.png` (5 vistas + 5 pasos) y las 40 vistas sueltas en `work/omp-fa-08/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-08: ostra mordelona (`perlas_oyster`, 666 triángulos, 0,72 m de borde a barba × 0,86 m ancho × 0,46 m alto) y perla rodante (`perlas_pearl`, la cría que escupe, 308 triángulos, esfera de ~0,63 m con el cordel). Rigs `FG_Ostra` (hips/lid/body/eyes/byssus: la tapa bate como quijada) y `FG_Perla` (hips/eyes/cordel: Rodar = la esfera da una vuelta completa y los ojos contra-giran mirando al frente; rueda en el sitio, el juego adelanta la entidad). Atacar: batazo de concha / embestida rodando dos vueltas. Apoyo z≈0, materiales tenibles skin/cloth/trim/hair/gear más ojo propio. Sin lámina REF-01: silueta de campo anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/neque.glb`, `assets/models/tapir.glb`, `arte/blender/fauna_darien.blend`, `scripts/blender/fauna_darien.py`, `scripts/blender/validar_fauna_darien.py`, `scripts/blender/revisar_fauna_darien.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; roedor grande de cabeza ancha, oreja corta, crin erizada, bigotes en tarjeta e incisivos que asoman para el ñeque, y cuerpo de barril con trompa corta colgante de dos tramos, crin nucal, manchas claras en carrillo y garganta, calcetines y pezuñas para el tapir); láminas `revision_neque.png`/`revision_tapir.png` (5 vistas + 5 pasos de andar) y las 40 vistas sueltas en `work/omp-fa-06/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-06: ñeque (`darien_neque`, 572 triángulos, 0,58 m de morro a grupa, 0,35 m alto, roedor no espíritu según Q25) y tapir (`darien_tapir`, 620 triángulos, 1,52 m de punta de trompa a grupa, 1,07 m alto con la cruz en ~0,83 m). Rigs `FG_Neque`/`FG_Tapir` (el del tapir añade trunk1/trunk2), clips Reposo/Caminar/Atacar/Golpeado/Morir; Atacar: el ñeque se alza sobre las traseras y muerde, el tapir embiste con trompazo. Apoyo z≈0, materiales tenibles skin/cloth/trim/hair/gear más ojo propio. No hay lámina REF-01 para esta familia: silueta de campo anotada en el generador. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/aguila_negra.glb`, `assets/models/aguila_ornada.glb`, `assets/models/aguila_crestada.glb`, `arte/blender/aguilas_darien.blend`, `scripts/blender/aguilas_darien.py`, `scripts/blender/validar_aguilas_darien.py`, `scripts/blender/revisar_aguilas_darien.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; un mismo armazón de rapaz posada con tres variantes: águila negra apagada y lista de cresta corta, águila ornada con cuello castaño, pecho blanco barrado y calzas emplumadas, y la jefa Águila Crestada, gris pizarra, casi el triple de alta, con cresta única en punta echada hacia atrás y garras desmesuradas; ala de tres tiempos con rémiges en hoja y cola en abanico con bandas; láminas `revision_<variante>.png` con las vistas y la tira de salto en `work/omp-fa-21/`) | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-21: familia de águilas de Dariena para `darien_eagle_black`, `darien_eagle_ornate` y la jefa `aguila_crestada` (ids de trabajo hasta BES-02). Rig común `FG_Aguila`: 16 huesos (hips/chest/neck/head/jaw/tail, dos tramos de ala y pata de tres dedos con espolón), clips Reposo/Caminar/Atacar/Golpeado/Morir; Atacar es un salto con las garras clavadas. Triángulos: negra 952, ornada 1.080 (≤1.500), crestada 964 (≤2.500). Alturas 1,07 m y 1,22 m las variantes, 2,87 m la jefa (~3 m pedido), apoyo 0,003 m. Distinta de la montura `aguila_arpia.glb`, que no se toca: la jefa no es una harpía gigante (cresta única, no doble caída). Fantásticas y cómicas; materiales tenibles skin/cloth/trim/hair/gear más ojo y pupila propios. No toca `data/` ni `src/`: integra Junie |
| 2026-11-21 | `assets/models/jaguar.glb`, `assets/models/jaguar_anciano.glb`, `arte/blender/fauna_baru.blend`, `scripts/blender/fauna_baru.py`, `scripts/blender/validar_fauna_baru.py`, `scripts/blender/revisar_fauna_baru.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; rosetas en placa, cola larga de punta clara y biguaríes para el jaguar, y el mismo cuerpo un 22 % mayor con cruz y pescuezo de canas, colmillos que desbordan el hocico cerrado, cicatriz en el morro y collar de presas para el anciano); láminas `revision_jaguar.png`/`revision_jaguar_anciano.png` y las 10 vistas sueltas por especie en `work/omp-fa-05/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-05: jaguar (`baru_jaguar`, 1.048 triángulos, 1,40 m de morro a cola, 0,97 m alto) y su anciano élite (`baru_elder`, 1.164 triángulos, 1,71 m, 1,17 m). Rigs `FG_Jaguar`/`FG_JaguarAnciano` con los mismos nombres de hueso (una sola función de clips; amplitudes ×0,85 en el anciano por peso) y cinco clips sin salto: el Atacar es un salto de emboscada (agacha, acumula, extension delantera, aterrado mordiendo). Materiales teñibles skin/cloth/trim/hair/gear para las paletas doradas de `data/`. Referencias: fichas de campo del jaguar (no hay lámina REF-01 para esta familia). Clean-room. No toca `data/` ni `src/`: integra Junie JL-45. |
| 2026-11-21 | `assets/models/pecari.glb`, `assets/models/jabali.glb`, `arte/blender/fauna_cerropunta.blend`, `scripts/blender/fauna_cerropunta.py`, `scripts/blender/validar_fauna_cerropunta.py`, `scripts/blender/revisar_fauna_cerropunta.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; cerdanas en púa y hocico discoidal para el saíno, colmillos de hoz, lamparona y papada para el jabalí); láminas `revision_pecari.png`/`revision_jabali.png` y las 10 vistas sueltas por especie en `work/omp-fa-04/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-04: saíno (`cerropunta_peccary`, 672 triángulos, 0,82 m de morro a grupa, 0,67 m de alto) y jabalí (`cerropunta_boar`, 704 triángulos, 1,02 m de largo, 0,89 m de alto). Rigs `FG_Pecari`/`FG_Jabali` (comparten nombres de hueso; clips idénticos, amplitudes 0,85 en el jabalí por peso) con Reposo/Caminar/Atacar (embestida)/Golpeado/Morir sin salto; materiales teñibles skin/cloth/trim/hair/gear para las paletas de `data/`. Referencias: fichas de campo del pecari listado y del jabalí europeo (no hay lámina REF-01 para esta familia). Clean-room: sin assets de terceros. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/cripta_rata_cueva.glb`, `assets/models/cripta_rata_huaca.glb`, `assets/models/cripta_guardian_cueva.glb`, `assets/models/cripta_guardian_huaca.glb`, `assets/models/cripta_bruto_cueva.glb`, `assets/models/cripta_bruto_huaca.glb`, `arte/blender/cripta_variantes.blend`, `scripts/blender/cripta_variantes.py`, `scripts/blender/validar_criptas_variantes.py`, `scripts/blender/revisar_criptas_variantes.py` | Variantes por tramo generadas desde las bases publicadas `cripta_{rata,guardian,bruto}.glb` (2026-11-13): mismo esqueleto `FG_*`, mismos clips, tinte de materiales y piezas nuevas ancladas al hueso con grupo de vértices; láminas `cripta_{rata,guardian,bruto}.png` (base y dos tramos × 5 vistas) en `work/omp-fa-03/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-03: rata, guardián y bruto para la cueva húmeda (pisos 31–70: limo, musgo, setas, cuernos de hueso, coraza de caparazones, brillo verdoso) y la huaca de oro (71–100: oro batido metálico, máscaras y tocotes, gorgueras de cuentas, corona de puntas, brillo de brasa), adelantando OMP-POL-04. 741–936 triángulos (≤1.500), huesos y clips idénticos a la base (6 rata, 8 humanoides), apoyo z≈0. Tintes PROPUESTA en el generador. Clean-room: sin assets de terceros. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/caiman.glb`, `assets/models/garza.glb`, `arte/blender/fauna_chame.blend`, `scripts/blender/fauna_chame.py`, `scripts/blender/validar_fauna_chame.py`, `scripts/blender/revisar_fauna_chame.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (blobs y tubos faceteado; hocico con dientes anclados al maxilar para el caimán, cuello en S y pico de daga para la garza); láminas `revision_caiman.png`/`revision_garza.png` y las 10 vistas sueltas por especie en `work/omp-fa-02/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-02: caimán joven para `chame_caiman` (924 triángulos, 1,36 m de morro a cola, 0,29 m alto) y garza zancuda para `chame_heron` (800 triángulos, 1,10 m de alto, zancas largas). Rigs `FG_Caiman` y `FG_Garza` con clips Reposo/Caminar/Atacar/Golpeado/Morir sin salto; materiales teñibles skin/trim/hair/gear para las paletas de `data/`. No toca `data/` ni `src/`: la integración es JL-45 de Junie. |
| 2026-11-20 | `assets/models/cangrejo.glb`, `arte/blender/cangrejo.blend`, `scripts/blender/cangrejo.py`, `scripts/blender/validar_cangrejo.py`, `scripts/blender/revisar_cangrejo.py` | Modelado, rig y clips originales generados desde cero con primitivas propias en Blender 5.2 (metaball + remesh para el caparazón, tubos y hojas para apéndices); lámina `revision.png` y las 10 vistas sueltas en `work/omp-fa-01/` | FrankmanGames + agente local OMP | Propia del proyecto | OMP-FA-01: cangrejo del manglar para `chame_crab` y `chame_grandcrab` (una malla, dos escalas por `data/`). 1.478 triángulos (≤1.500), caparazón 0,62 m, envergadura con pinzas 1,65 m (tenaza mayor y menor asimétricas, dedos mordiendo), patas puntiagundas apoyadas. Rig `FG_Cangrejo` con pedipalpos, pinzas y tres pares de patas; cinco clips (Reposo, Caminar, Atacar, Golpeado, Morir) con bucles sin salto, materiales teñibles skin/trim/hair/gear para las paletas de `data/`. Clean-room: sin assets de terceros. Aún no enlazado en `data/` (integración JL-45 de Junie) |
| 2026-11-19 | 53 PNG añadidos a `assets/icons/spells/`: `guarapo_splash`, `night_dew`, `flint_spark`, `smoke_screen`, `bellows`, `salt_crust`, `machete_whirl`, `flood_furrow`, `cold_ash`, `quema_wind`, `river_shoulder`, `frozen_furrow`, `volcanic_fury`, `drizzle_needle`, `rain_stitch`, `spindle_gust`, `loom_roots`, `warp_tide`, `dry_lightning`, `landslip`, `cloudburst`, `thunder_weave`, `tempest_crown`, `cold_snare`, `eel_arrow`, `tar_arrow`, `tide_pull`, `heron_feather`, `charcoal_cloud`, `fog_arrow`, `frozen_estuary`, `final_quiver`, `forge_fervor`, `quarry_pull`, `ash_ward`, `anvil_rhythm`, `numbing_stomp`, `magma_ram`, `woven_power`, `dispel_gust`, `kiln_thread`, `charged_loom`, `gale_tempo`, `null_veil`, `steady_aim`, `mud_cloak`, `mangrove_spike`, `cleansing_arrow`, `macabre_shot`, `kiln_burst`, `tether_feather`, `thunder_flock`, `hunt_drum` | Ilustraciones originales generadas individualmente con OpenAI ImageGen y normalizadas localmente con `scripts/art/normalizar_iconos.py`; sin imágenes de referencia ni material externo | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Cobertura de los 53 hechizos de HZ-04c que carecían de PNG. Cada archivo es RGBA 256×256, caja segura de 176 px, sin marco, texto ni fondo; diseños y composiciones propios. Lámina a 46 px en `work/codex-ico02/hechizos_nuevos_46px.png` |
| 2026-11-20 | `assets/icons/spells/tuna_arrow.png` (Flecha de tuna) | Dibujado por código con un rasterizador propio en Python puro (polígonos, trazos y discos; sin PIL, fuentes ni imágenes de referencia) | FrankmanGames + Claude | Propia del proyecto | Provisional: flecha con rayo enroscado y cuatro chispas crecientes (los saltos de la tuna). RGBA 256×256 dentro de la caja segura. Conviene rehacerlo con el mismo acabado que el resto del catálogo |

Archivos exactos de la entrada ICO-02 anterior:
`assets/icons/spells/anvil_rhythm.png`, `assets/icons/spells/ash_ward.png`, `assets/icons/spells/bellows.png`, `assets/icons/spells/charcoal_cloud.png`, `assets/icons/spells/charged_loom.png`, `assets/icons/spells/cleansing_arrow.png`, `assets/icons/spells/cloudburst.png`, `assets/icons/spells/cold_ash.png`, `assets/icons/spells/cold_snare.png`, `assets/icons/spells/dispel_gust.png`, `assets/icons/spells/drizzle_needle.png`, `assets/icons/spells/dry_lightning.png`, `assets/icons/spells/eel_arrow.png`, `assets/icons/spells/final_quiver.png`, `assets/icons/spells/flint_spark.png`, `assets/icons/spells/flood_furrow.png`, `assets/icons/spells/fog_arrow.png`, `assets/icons/spells/forge_fervor.png`, `assets/icons/spells/frozen_estuary.png`, `assets/icons/spells/frozen_furrow.png`, `assets/icons/spells/gale_tempo.png`, `assets/icons/spells/guarapo_splash.png`, `assets/icons/spells/heron_feather.png`, `assets/icons/spells/hunt_drum.png`, `assets/icons/spells/kiln_burst.png`, `assets/icons/spells/kiln_thread.png`, `assets/icons/spells/landslip.png`, `assets/icons/spells/loom_roots.png`, `assets/icons/spells/macabre_shot.png`, `assets/icons/spells/machete_whirl.png`, `assets/icons/spells/magma_ram.png`, `assets/icons/spells/mangrove_spike.png`, `assets/icons/spells/mud_cloak.png`, `assets/icons/spells/night_dew.png`, `assets/icons/spells/null_veil.png`, `assets/icons/spells/numbing_stomp.png`, `assets/icons/spells/quarry_pull.png`, `assets/icons/spells/quema_wind.png`, `assets/icons/spells/rain_stitch.png`, `assets/icons/spells/river_shoulder.png`, `assets/icons/spells/salt_crust.png`, `assets/icons/spells/smoke_screen.png`, `assets/icons/spells/spindle_gust.png`, `assets/icons/spells/steady_aim.png`, `assets/icons/spells/tar_arrow.png`, `assets/icons/spells/tempest_crown.png`, `assets/icons/spells/tether_feather.png`, `assets/icons/spells/thunder_flock.png`, `assets/icons/spells/thunder_weave.png`, `assets/icons/spells/tide_pull.png`, `assets/icons/spells/volcanic_fury.png`, `assets/icons/spells/warp_tide.png`, `assets/icons/spells/woven_power.png`.
| 2026-11-19 | `assets/textures/pintadas/neutra_palma.png`, `assets/textures/pintadas/neutra_palma_normal.png` | Nodos de Blender horneados con Cycles por `scripts/blender/fg_pintura.py` (receta `neutra_palma`: trama de cestería casi blanca para teñir) | FrankmanGames | Propia del proyecto | 512×512 repetible con su normal. La usa el material `pintado` del sombrero pintado de `personaje.glb` (MOD-08). Sin fotografías ni texturas externas |
| 2026-11-20 | `assets/models/personaje.glb`, `assets/textures/personajes/heroes/personaje_rasgos.png` | Geometría, pesos y materiales originales de `scripts/blender/personaje.py` (MOD-08: pelo en cintas pegadas al cráneo, sombrero pintado en `Banda`, pollera larga en `Tunica`; guard: yelmo con la cara despejada —cejera sobre la ceja, naral, carrilleras a la mandíbula y barboquejo—, escudo con casquete abombado, ribete de cuero remachado y umbón, coraza con remaches y trabillas; boticaria: copa del pintado ensanchada y sellada sobre la coronilla del pelo suelto, ropón con peto hasta los hombros y chal de hombro con franja y fleco, dorso del ropón que traga la caña de la pescadora; default: faja de vueltas al cinto con nudo y dos caídas flecadas y cuello de camisa con solapas en pico, legibles a 8 m; la puntera de la caña, peinada a la altura del hombro: ya no pica la cara); Blender 5.2 | FrankmanGames | Propia del proyecto | 23 882 triángulos (antes 22 402). Mismo rig FG_personaje, mismas 15 piezas y 16 clips: los nombres de parte que consume `modelPartsFor` no cambian |
| 2026-11-19 | `assets/audio/music/cripta/mazmorra_hondo.ogg` | Composición propia escrita en Python (MIDI con semilla fija 6101): `work/claude-aud-mazmorra/componer_mazmorra.py`. Renderizada con sfizz 1.2.3 (BSD-2) y VS Chamber Orchestra 2 Community Edition (CC0 1.0); órgano, coro y parte de la percusión con GeneralUser GS 2.0.3 de S. Christian Collins (uso sin restricción de la música creada, también comercial). Salas de convolución propias; volumen −16 LUFS y Ogg/Opus 160 kb/s con `work/claude-aud-juego-musica/exportar.py` | FrankmanGames + Claude | Propia del proyecto | Sustituye a `cripta_descenso` como música de la cripta (creador 2026-11-19: «la idea es que sea musica de cavernas y misterio»). Frigio en la, bajo de lamento, pedal de órgano y contrabajos, coro en racimos y latido de timbal (4:48). De la pista de estudio solo se midieron rasgos globales (duración, curva de energía, color espectral), como en `cripta_descenso`; ninguna nota, melodía, armonía ni ritmo. Sin melodías tradicionales ni de otros juegos. Nombre provisional |
| 2026-11-19 | `assets/audio/music/pueblo/fiesta_en_el_atrio.ogg`, `assets/audio/music/pueblo_pelea/choque_en_la_plaza.ogg`, `assets/audio/music/cripta/cripta_descenso.ogg`, `assets/audio/music/guardian/musica1_propia.ogg` | Composiciones propias escritas en Python (MIDI con semilla fija): `work/claude-aud-cripta/real/fiesta_v3.py`, `work/audio-study/combate-propio/combate_propio.py`, `work/claude-aud-cripta/real/componer_real.py` y `work/claude-aud-musica1/musica1_propia.py`. Renderizadas con sfizz 1.2.3 (BSD-2) y VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE); acordeón, guitarra, coro y parte de la percusión con GeneralUser GS 2.0.3 de S. Christian Collins (licencia que permite usar sin restricción la música creada con el banco, también comercial). Salas de convolución propias; volumen y Ogg/Opus 160 kb/s con `work/claude-aud-juego-musica/exportar.py` | FrankmanGames + Claude | Propia del proyecto | Música por contexto pedida por el creador el 2026-11-19: pueblo (tamborito, 3:09), pelea en pueblo (3:12), mazmorra (4:49) y jefe de mazmorra (4:06). `musica1_propia` toma la forma medida y dos contornos de `musica1`, una pieza generada con IA por el creador; lo demás está escrito en el script. Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-11-22 | `assets/audio/music/region/los_santos.ogg`, `assets/audio/music/region/herrera.ogg`, `assets/audio/music/region/iguanera.ogg`, `assets/audio/music/region/tierras_altas.ogg`, `assets/audio/music/region/chame.ogg`, `assets/audio/music/region/darien.ogg`, `assets/audio/music/region/islas.ogg`, `assets/audio/music/region/ancon.ogg`, `assets/audio/music/region/campo_pelea.ogg` | Composiciones propias generadas por `work/claude-aud-regiones/regiones.py` (compositor paramétrico escrito desde cero: tonalidad, modo, progresiones y motivos con semilla fija por región). Renderizadas con sfizz 1.2.3 (BSD-2) y VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE); salas de convolución propias; volumen y Ogg/Opus 160 kb/s 48 kHz en el mismo script | FrankmanGames + Claude | Propia del proyecto | Música por región pedida por el creador el 2026-11-22 («aún veo música delegada en el sistema»): Los Santos, Herrera, Iguanera, tierras altas de Chiriquí, Chame, Darién, islas (Bocas y Perlas), Cerro Ancón y pelea en el camino. Bucles sin costura de 1:42 a 3:44. Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-11-22 | `assets/audio/music/titulo/tierra_del_istmo.ogg`, `assets/audio/music/avisos/victoria.ogg`, `assets/audio/music/avisos/derrota.ogg`, `assets/audio/music/avisos/peligro.ogg` | Composiciones propias: la portada con el compositor paramétrico `work/claude-aud-regiones/regiones.py` (pieza `portada`) y los tres avisos escritos nota a nota en `work/claude-aud-regiones/avisos.py`. Renderizadas con sfizz 1.2.3 (BSD-2) y VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE); salas de convolución propias; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto | Pedidas por el creador el 2026-11-22 («portada y avisos»): portada orquestal «Tierra del Istmo» (2:57, en bucle), que sustituye en el juego a `titulo_mix.wav` (el archivo se conserva), y avisos de victoria (4 s), derrota (9 s) y peligro (4 s). Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-13 | `assets/audio/music/titulo/portada_saloma_y_mejorana.ogg` | Composición propia (tema original en sol mayor, 6/8 con hemiola de mejorana): MIDI escrito con mido en `work/claude-audpul01/titulo/titulo_A_completo.py` (sobre `titulo_muestras.py`, muestra A), interpretado con sfizz_render y VSCO 2 Community Edition (CC0), mezcla con pedalboard y la sala propia `sala.wav`; −16 LUFS, Ogg/Opus 160 kbps, 105 s en bucle | Proyecto; instrumentos VSCO 2 CE (Versilian Studios) | Propia; muestras CC0 | AUD-PUL-01. El creador eligió la muestra A «Saloma y mejorana» el 2026-12-13 («usa la A»); sustituye a `tierra_del_istmo.ogg` como portada, que queda en `assets/` sin uso. Oboe, violín solista, pizzicato como mejorana, violas, colchón de violines, bordón de chelos, contrabajo y percusión suave; sin acordeón ni caja reales (se aproximan) |
| 2026-12-13 | `assets/audio/music/region/los_santos.ogg`, `assets/audio/music/region/herrera.ogg`, `assets/audio/music/region/iguanera.ogg`, `assets/audio/music/region/tierras_altas.ogg`, `assets/audio/music/region/chame.ogg`, `assets/audio/music/region/darien.ogg`, `assets/audio/music/region/islas.ogg`, `assets/audio/music/region/ancon.ogg`, `assets/audio/music/region/campo_pelea.ogg` | Composiciones propias con melodía escrita a mano, una por región: `work/claude-audpul01/regiones_v1/regiones_muestras.py` (temas, armonía y voces) y `regiones_completo.py` (forma en bucle). Renderizadas con sfizz 1.2.3 (BSD-2) y VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE); acordeón, guitarra y percusión con el renderizador propio `work/claude-aud-cripta/real/render_dls` (AVFoundation) y GeneralUser GS 2.0.3 de S. Christian Collins (licencia propia que permite su uso en obras musicales); salas de convolución propias; −16 LUFS; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto | AUD-PUL-01: el creador pidió el 2026-12-13 reemplazar la música vieja de región y aprobó todas las muestras («Todas, dale go»). Sustituyen a las pistas del 2026-11-22 con los mismos nombres de archivo: «Mejorana de la sabana», «Diablos del cañaveral», «Brisa de Iguanera», «Neblina del Barú», «Raíces del manglar», «Darién profundo», «Mar de las Perlas», «Lamento de la Tulivieja» y «Tambor de pelea». Bucles sin costura de 1:22 a 1:56, con ritmos y aire del folclore panameño (mejorana, tamborito, congo). Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-13 | `assets/audio/music/cripta/raices_de_la_cripta.ogg`, `assets/audio/music/cripta/raices_de_la_cripta_rapida.ogg`, `assets/audio/music/cripta/donde_no_llega_la_luz.ogg`, `assets/audio/music/cripta/donde_no_llega_la_luz_rapida.ogg`, `assets/audio/music/cripta/oro_de_los_hondos.ogg`, `assets/audio/music/cripta/oro_de_los_hondos_rapida.ogg` | Composición propia: MIDI escrito con mido en `work/claude-audpul01/mazmorra_v1/mazmorra_muestras.py` (v2 y versiones rápidas) y `mazmorra_completo.py` (bucles), interpretado con sfizz_render y VSCO 2 Community Edition (CC0); coro y percusión con GeneralUser GS 2.0.3 de S. Christian Collins (uso sin restricción de la música creada, también comercial). Mezcla con pedalboard y salas propias `cueva.wav` e `iglesia.wav`; −16 LUFS, Ogg/Opus 160 kb/s, bucles de 102–118 s | FrankmanGames + Claude | Propia del proyecto | AUD-PUL-01, aprobadas por el creador el 2026-12-13 («Las seis»): cada piso de la mazmorra sortea una (misterio, desesperanza, combate; normal y rápida). De tres pistas de referencia de otro juego (las de `assets/dev_dungeon/`) solo se midieron rasgos globales y de timbre (tempo, modo, reparto de graves, curva de energía, registro y vibrato del instrumento principal); ninguna nota, melodía, armonía ni ritmo, y no entran al juego. Nombres provisionales |
| 2026-11-23 | `assets/audio/music/pueblo/chitri.ogg`, `assets/audio/music/pueblo/iguanera_muelle.ogg`, `assets/audio/music/pueblo/pedasol.ogg`, `assets/audio/music/pueblo/punta_venada.ogg`, `assets/audio/music/pueblo/cambutal.ogg` | Composiciones propias, una por pueblo, al estilo del folclore panameño (tamborito, mejorana): melodía y armonía del compositor paramétrico `work/claude-aud-regiones/regiones.py` y orquesta y percusión de `work/claude-aud-regiones/pueblos.py`. Renderizadas con el renderizador propio `work/claude-aud-cripta/real/render_dls` (AVFoundation) y GeneralUser GS 2.0.3 de S. Christian Collins (licencia propia que permite su uso en obras musicales, copia en `work/claude-aud-cripta/real/bancos/LICENSE_GeneralUser-GS.txt`); salas de convolución propias; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto | Pedidas por el creador el 2026-11-23 («canciones distintas para cada pueblo»): «Corpus en Chitrí», «Muelle de Iguanera», «Tarde en Pedasol», «Brisa de Punta Venada» y «Olas de Cambutal», en bucle; Villa Raspadura conserva «Fiesta en el atrio». Sin melodías tradicionales ni de otros juegos. Nombres provisionales |
| 2026-12-01 | `assets/audio/music/pueblo/fonda_sabanas.ogg` | Composición propia, «Fonda del camino», con el mismo método que las canciones de pueblo del 2026-11-23: melodía y armonía del compositor paramétrico `work/claude-aud-regiones/regiones.py`, orquesta y percusión de `work/claude-aud-regiones/pueblos.py`, pieza definida en `work/claude-reb03/musica/fonda.py` (do eólico, 4/4 a 96; armónica, guitarra de punteo, violín, cuerdas y percusión de güiro, conga grave y maracas). Renderizada con `work/claude-aud-cripta/real/render_dls` (AVFoundation) y GeneralUser GS 2.0.3 de S. Christian Collins (licencia propia que permite su uso en obras musicales); sala de convolución propia; Ogg/Opus 160 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto | REB-03: canción propia de la zona segura `fonda_sabanas` (regla del creador del 2026-11-23, «canciones distintas para cada pueblo»). 140 s en bucle, −17,7 LUFS. PROPUESTA pendiente de que el creador la escuche. Sin melodías tradicionales ni de otros juegos. Nombre provisional |
| 2026-12-23 | `assets/audio/ambience/cocuyera_noche.ogg`, `assets/audio/ambience/cueva_cocuyos.ogg` | Síntesis propia determinista: `work/claude-aud-amb01/ambientes.py` (lechos «río con grillos» semilla 20261153, «volcán y viento» 20261151 y «cripta» 20261155; ruido filtrado, pulsos y envolventes calculados) mezclados por `work/claude-aud-cocuyera/cocuyera_mezclas.py` (A: río con grillos + viento con paso alto 500 Hz a −18 dB; C: cripta); −26 LUFS; Ogg/Opus 96 kb/s 48 kHz | FrankmanGames + Claude | Propia del proyecto | AUD-COCUYERA: el creador eligió el 2026-12-23 las muestras «A y C». A («noche en la charca») suena de noche en La Cocuyera; C suena dentro de la Cueva de los Cocuyos. Bucles sin costura. Sin grabaciones, samples ni cantos de animales reales. Nombres provisionales |
| 2026-11-19 | `assets/models/equipo.glb` (8 nodos `obj_diablica_espeja_*`, EQ-10) y `data/art/ajusteEquipo.json` | Piezas separadas de La Diablica Espeja (`scripts/blender/diablica_espejo.py`, modelo propio) por `scripts/blender/equipo_diablica.py`, con su atlas de paleta; Blender 5.2 | FrankmanGames | Propia del proyecto | Tocado y careta, blusa, cuello, falda, guantes, medias y zapatos, lazo y bastón: 7 a medida (una malla por hueso, 12.377 triángulos) y el bastón como arma de mano (924). La tabla de ajuste se mide sobre los 6 héroes del repositorio. Sin modelos externos |
| 2026-11-19 | `assets/icons/reactions/mark_fire.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Marca de fuego: llama envolvente y ascua central; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/mark_water.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Marca de agua: gota y cresta de ola; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/mark_frost.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Marca de escarcha: cristal de seis brazos; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/mark_lightning.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Marca de rayo: descarga angular con lazo de energía; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/mark_earth.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Marca de tierra: roca facetada y raíces; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/vapor.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Vaho: espiral de vapor producida por gota y ascua; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/frozen_reaction.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Congelado: gota atrapada en un cristal; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/cramp.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Calambre: descarga sobre anillos de agua; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/mud.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Barrial: salpicadura de barro con corrientes de agua; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/squall.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Chubasco: lluvia diagonal envuelta por viento; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/thermal_shock.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Choque térmico: llama y hielo chocan en una grieta blanca; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/explosion.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Estallido: explosión ígnea atravesada por rayos; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/lava.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Lava: roca oscura abierta por material fundido; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/firestorm.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Incendio: llama extendida por una espiral de viento; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/fracture.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Quiebre: placa de hielo rota por una descarga; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/hard_frost.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Helada dura: placa pétrea trabada por hielo grueso; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/blizzard.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Ventisca: vórtice helado con cristal central; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/grounding.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Toma de tierra: rayo descargado sobre una roca; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/storm.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Tormenta: nube giratoria con tres descargas; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-19 | `assets/icons/reactions/dust_storm.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py`; sin referencias externas | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Polvareda: vórtice de polvo con fragmentos pétreos; PNG RGBA 46×46, caja segura de 34 px, sin marco, texto ni fondo |
| 2026-11-18 | `assets/models/falcopama.glb`, `arte/blender/falcopama.blend`, `scripts/blender/falcopama/*.py`, `scripts/blender/validar_falcopama.py` | Esculpido procedural original (metabolas y remallado sobre el desglose modular de la lámina propia del creador), UV de atlas, horneado de color y normales, rig con 32 huesos y siete clips, todo generado por los scripts en Blender 5.2.3 sin interfaz (MOD-02a). Diseño de las piezas: MOD-01 (`work/claude-falcolomba/`, Claude) | FrankmanGames + agente local OMP | Propia del proyecto | Falcopama montable chibi (nombre elegido por el creador el 2026-11-18; sustituye al provisional «Falcolomba»): 16 524 triángulos, atlas de color y normales de 2048 px, anclajes `mount_seat` y `rider_root` (silla z=1,37, altura 2,01 m), regiones `montura_<region>` del contrato de paletas. La lámina del creador solo se miró; no se carga ni se distribuye. Evidencia en `work/omp-mod02/` |
| 2026-12-03 | `assets/models/falcopama_v2.glb`, `arte/blender/falcopama_v2.blend`, `scripts/blender/falcopama_v2/construir_falcopama_v2.py`, `scripts/blender/validar_falcopama_v2.py`, `assets/icons/items/mount_dev_falcopama_v2.png` | Malla y textura generadas en el Mac con pixal3d.cpp (raven38, MIT, commit d1b4926) y los pesos Pixal3D (MIT; codificador DINOv3) desde la vista 3/4 de la lámina propia del creador de la Falcopama; rehecha por el script en Blender 5.2.3: sin la pluma del lomo, reducida a 16 798 triángulos, cola nueva de 3 plumas y pluma larga final en cada ala modeladas por el script, textura repintada por regiones `montura_<region>`, esqueleto y siete clips de `falcopama.glb`. Icono: `scripts/art/render_item_icons.py` | FrankmanGames + Claude (ASSET-FACTORY-02) | Propia del proyecto | Falcopama nueva de pruebas (creador, 2026-12-03); convive con `falcopama.glb`, que no se toca. La lámina del creador solo se usó como entrada del generador; no se carga ni se distribuye. Evidencia en `work/claude-assetfactory02/falcopama_v2/` |
| 2026-12-03 | `assets/models/falcopama_v3.glb`, `arte/blender/falcopama_v3.blend`, `scripts/blender/falcopama_v3/construir_falcopama_v3.py`, `scripts/blender/validar_falcopama_v3.py`, `data/art/falcopama_v3_variantes.json`, `assets/icons/items/mount_dev_falcopama_v3.png` | Modelada desde cero por el script en Blender 5.2.3: mitad +X con metabolas, remallado y plumas por código, y espejo en X aplicado (simétrica exacta); siete regiones `montura_<region>` más `detalle_fijo`, sombreado en color de vértice, esqueleto y siete clips escritos como los de `rig_falcopama.py`. Sin malla generada ni textura externa. Icono: `scripts/art/render_item_icons.py` | FrankmanGames + Claude (ASSET-FACTORY-02c) | Propia del proyecto | Falcopama simétrica de pruebas (creador, 2026-12-03); convive con `falcopama.glb` y `falcopama_v2.glb`, que no se tocan. La lámina del creador solo se miró como referencia; no se carga ni se distribuye. Evidencia en `work/claude-assetfactory02/falcopama_v3/` |
| 2026-12-03 | `assets/models/falcopama_v3.glb`, `arte/blender/falcopama_v3.blend`, `scripts/blender/falcopama_v3/construir_falcopama_v3.py` (cabeza nueva) | Cabeza rehecha por el script: silueta y regiones de color calcadas, al construir, del perfil de la lámina del creador (`desglose_x2.png`), convertidas en volumen por láminas de alturas y vóxel, con espejo en X. El ojo es pieza aparte con tres tintas planas propias. La imagen se lee en Blender y se descarta: no se guarda en el `.blend` ni se carga ni se distribuye en el juego | FrankmanGames + Claude (ASSET-FACTORY-02d) | Propia del proyecto | Pedido del creador el 2026-12-03: «la forma de un lado de la cara exactamente así y le aplicas espejo». Evidencia en `work/claude-assetfactory02/falcopama_v3/` |
| 2026-11-17 | `assets/models/aguila_arpia.glb`, `arte/blender/aguila_arpia.blend`, `scripts/blender/aguila_arpia/*.py`, `scripts/blender/validar_aguila_arpia.py` | Esculpido procedural original (metabolas, remallado de vóxel, plumas por loft), reducción, UV, horneado de color y normales y rig con siete clips, todo generado por los scripts en Blender 5.2.3 sin interfaz (MOD-01) | FrankmanGames + Claude | Propia del proyecto | Águila arpía gigante montable, estilo anime, a partir de la anatomía de la especie real (doble cresta, disco facial, banda pectoral, tarsos gruesos); 17 680 triángulos, 35 huesos, atlas de color y normales de 2048 px, anclajes `mount_seat` y `rider_root`. Sustituye a `montura_arpia.glb` en `mount_dev_harpy` por decisión del creador (2026-11-17); el modelo anterior queda en el repositorio sin usar. Sin modelos, texturas ni animaciones externas |
| 2026-11-17 | `prettier` 3.10.1, `eslint` 10.15.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.73.0, `eslint-config-prettier` 10.1.8 | npm | Prettier, ESLint y TypeScript ESLint contributors | MIT | Herramientas de formato y lint (dev). Indentación de 4 espacios (`tabWidth: 4`). No se empaquetan con Electron |
| 2026-11-16 | `assets/models/crestalba.glb`, `arte/blender/crestalba.blend`, `scripts/blender/crestalba.py` | Rediseño procedural original v2 sobre el contrato clean-room existente; la lámina aportada se usó sólo para requisitos funcionales de montura aviar, sin copiar nombre, silueta, paleta, silla ni detalles | FrankmanGames + Codex | Propia del proyecto | 4 960 triángulos, plumaje geométrico en capas, cara/ojos, alas, cola y silla rehechos; conserva once piezas, siete clips, anclajes y diez variantes. Evidencia en `work/codex-mcp-calidad/crestalba_final.png` |
| 2026-11-16 | `assets/models/moneda_exposicion_1915.glb`, `arte/blender/moneda_exposicion_1915.blend`, `scripts/blender/moneda_exposicion_1915.py` | Modelado procedural desde cero guiado por la fotografía `2458-original.jpg` aportada por el creador de una moneda histórica Panamá–Pacífico de 1915; la imagen no se carga, copia, texturiza ni distribuye | FrankmanGames + Codex; diseño histórico del objeto real | Modelo propio del proyecto; referencia histórica/fotográfica sólo visual | Prop de exhibición: una malla, tres materiales, 69 852 triángulos, relieve de búho, piñas, rama, cuentas y leyendas. No es moneda de curso ni contenido económico. Evidencia en `work/codex-mcp-calidad/moneda_exposicion_1915_final.png` |
| 2026-11-16 | `blender-mcp-ultra==3.2.0` (gateway MCP y extensión de Blender) | [`carlosh7/blender-mcp`](https://github.com/carlosh7/blender-mcp), commit `7a1538c432e8382732ade4db65cadb8999918805`; distribución aislada por `uvx`, sin copiar el código al juego | CarlosH y contribuidores | MIT (gateway); GPL-3.0-or-later declarada por la extensión | Herramienta local de autoría, no se empaqueta con Electron ni aporta assets al juego. Se prohíben sus integraciones de assets/generación externos por clean-room. Tarball auditado: SHA-256 `8819f829c8a32034052ae61b80da35a5f6ba8c91e7747365f493425a5504d869` |
| 2026-11-16 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py`, `assets/textures/personajes/heroes/cara_diablica_espejo.png`, `assets/textures/personajes/heroes/diablica_espejo_cuerpo.jpg`, `assets/textures/personajes/heroes/diablica_espejo_falda.jpg`, `assets/textures/personajes/heroes/diablica_espejo_tocado.jpg`, `assets/textures/personajes/heroes/diablica_espejo_pelo.jpg`, `assets/textures/personajes/heroes/diablica_espejo_mascara.jpg` y `assets/textures/personajes/heroes/diablica_espejo_baston.jpg` | Modelado, rig y 20 clips originales en Blender 5.2 (`fg_heroe`/`fg_rig`, primitivas propias); rostro y piezas pintados desde cero con numpy y horneados por el propio script; paleta y rostro guiados por el paquete de referencias del creador en `work/omp-diablica-espejo/` (v2), que no se distribuye ni se carga | FrankmanGames + agente local OMP | Propia del proyecto | NPC folklórica original inspirada en la danza del Diablo de Espejo (interpretación respetuosa, sin estética demoníaca occidental ni copias): seis piezas estables (Cuerpo, Falda, Tocado, Baston, Mascara, Pelo), 17 411 triángulos; clips propios `MascaraOn`/`MascaraOff` para mostrar u ocultar la careta desde el juego y `Baston`/`Reaccion` para su gesto. Revisión visual por MCP con láminas en `work/omp-diablica-espejo/` |
| 2026-11-17 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (rehechos) | Malla y esqueleto de `assets/models/oraculo_f_anime.glb` (base de héroes ya registrada); vestuario, tocado, bastón, careta, paleta y los 20 clips propios (12 de combate y diálogo y 8 gestos) generados por el script; iris recoloreados por código. Las texturas JPG sueltas de la fila anterior ya no las usa este modelo (van dentro del GLB) | FrankmanGames + Claude (coordinador) | Propia del proyecto (y la licencia de la base anime) | F36-POL: 17 360 triángulos, 6 piezas, 20 clips; guiado por la lámina del creador en `work/omp-diablica-espejo/`, que no se distribuye ni se carga |
| 2026-11-17 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (v6) | Misma malla y esqueleto de `assets/models/oraculo_f_anime.glb`; vestuario, tocado, bastón, careta, paleta plana por pieza y los 20 clips propios generados por el script | FrankmanGames + Claude (coordinador) | Propia del proyecto (y la licencia de la base anime) | F36-POL v6: 17 881 triángulos, 6 piezas, 20 clips; guiado por la lámina de modelo y la lámina modular del creador en `work/claude-diablica/ref2/`, que no se distribuyen ni se cargan. La v5 queda en `work/claude-diablica/v5_anterior/` |
| 2026-11-17 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (rostro v6) | Ojos de la base anime recolocados y recoloreados por código; rubor, pecas y labios pintados por el script sobre la textura de piel de la base | FrankmanGames + Claude (coordinador) | Propia del proyecto (y la licencia de la base anime) | F36-POL v6, rostro según la lámina del creador en `work/claude-diablica/ref2/` (no se distribuye ni se carga): 17 868 triángulos |
| 2026-11-17 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (tocado v6) | Geometría propia generada por el script: espejos reducidos, tres espejitos en la banda y cola arqueada de pompones con cintas | FrankmanGames + Claude (coordinador) | Propia del proyecto (y la licencia de la base anime) | F36-POL v6, según una imagen del creador que no se distribuye ni se carga: 17 956 triángulos |
| 2026-11-17 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (física y danzas) | Mismo modelo v6; añade siete huesos de vaivén con movimiento secundario horneado y los clips `Danza_Reflejo` y `Danza_Brinco`, generados por el script | FrankmanGames + Claude (coordinador) | Propia del proyecto (y la licencia de la base anime) | F36-DANZA: coreografía propia inspirada en la tradición del diablo espejo de Colón (fuentes públicas sin pasos descritos); nada copiado ni transcrito |
| 2026-11-19 | `assets/models/diablica_espejo.glb`, `arte/blender/diablica_espejo.blend`, `scripts/blender/diablica_espejo.py` (danza del giro y hueso de careta) | Mismo modelo v6; el script añade el clip `Danza_Giro` (tercera coreografía propia), reescribe `Danza_Reflejo` y `Danza_Brinco` más lentos y largos, y crea el hueso `careta` (hijo de `head`) que lleva la máscara de la cara a la mano en `MascaraOff`/`MascaraOn`; 17 663 triángulos, 15 clips, altura 1,82 | FrankmanGames + agente local OMP (encargo directo del creador) | Propia del proyecto (y la licencia de la base anime) | F36-DANZA ampliada: coreografía del giro propia, sin pasos copiados. El motor (`gltfCharacter`) quita la pista de `careta` de todos los clips salvo `MascaraOn/Off` para que la máscara se quede en la mano sin «pop»; no se carga ni distribuye nada externo. Evidencia en `work/omp-espejo-danzas/` (renders del gesto) y escenario Electron `espeja` |
| 2026-11-15 | `assets/icons/items/scroll_weapon_mastery.png` | Composición determinista original con `scripts/art/render_item_icons.py` (Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | Pergamino de Dominio de arma, 256×256 RGBA; conserva el lenguaje propio de pergaminos y usa el acento elemental del hechizo |
| 2026-11-15 | `assets/icons/spells/weapon_mastery.png` | Ilustración original generada individualmente con OpenAI ImageGen y normalizada localmente con `scripts/art/normalizar_iconos.py` | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Dominio de arma: lanza y espada originales cruzadas con pulso dorado, acento turquesa y silueta legible. PNG RGBA 256×256, caja segura 176 px, sin marco, texto ni fondo |
| 2026-11-15 | `assets/icons/spells/double_monsoon.png`, `assets/icons/spells/gale_star.png` | Ilustraciones originales generadas individualmente con OpenAI ImageGen y normalizadas localmente con `scripts/art/normalizar_iconos.py` | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Doble Diluvio comunica explícitamente sus dos líneas, agua+rayo; Estrella de vendaval, un área de ocho brazos de aire. PNG RGBA 256×256, caja segura 176 px, sin marco, texto ni fondo; diseños originales sin símbolos de terceros |
| 2026-11-15 | `assets/icons/spells/firebreak.png`, `assets/icons/spells/mist_veil.png`, `assets/icons/spells/reed_call.png` | Ilustraciones originales generadas individualmente con OpenAI ImageGen y normalizadas localmente con `scripts/art/normalizar_iconos.py` | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Primer desbloqueo de la línea ampliada: Vanguardia, Tejedora y Cazador. PNG RGBA 256×256, caja segura de 176 px, sin marco, texto ni fondo. Las capturas externas solo informaron densidad y legibilidad general; no se copiaron objetos, símbolos, nombres, cifras ni composiciones |
| 2026-11-14 | `assets/models/ave_gallote.glb`, `assets/models/ave_tijereta.glb`, `scripts/blender/ave.py`, `scripts/blender/validar_ave.py`, `scripts/blender/revisar_ave.py`, `arte/blender/ave.blend` | Un esqueleto de ave con alas (fg_rig) y dos variantes de malla originales, generados desde cero con primitivas propias en Blender 5.2; lámina `revision.png` y tiras de fotogramas en `work/omp-d17/` | FrankmanGames + agente local OMP | Propia del proyecto | Gallote (gallinazo carroñero, 564 tri, ~0,9 m posado, calva de piel, papada y alas plegadas) y tijereta (aves marina de costa, 524 tri, ~1,6 m de envergadura en el planeo, cola ahorquillada y bolsa gular). Seis clips compartidos (Reposo, Aleteo, Planear, Picada, Golpeado, Morir) con los bucles sin salto; plumas como prismas (sin tarjetas transparentes), misma regla que crestalba. **Pendiente de revisión humana; NO enlazado en data/ ni integrado.** Clean-room: sin assets de terceros |
| 2026-11-13 | `assets/models/cripta_rata.glb`, `assets/models/cripta_guardian.glb`, `assets/models/cripta_bruto.glb` y las tres plantillas `cripta_*` de `data/assets.json` | Modelos, rig y clips originales de la familia «Cripta» generados con Blender 5.2 (primitivas propias, `scripts/blender/fg_rig.py`); prototipo, lámina `revision.png` y reels `criatura_*.mp4` revisados en `work/omp-enemigos-cripta/` | FrankmanGames + agente local OMP | Propia del proyecto | Cuadrúpeda baja (rata de calavera, 636 tri), bípedo delgado con capa y lanza (guardián, 660 tri) y bípedo macizo con martillo (bruto, 780 tri); clips con los nombres de los héroes y ojos/runa emisivos. Clean-room: sin assets de terceros. Enlazados como `enemy.cripta_*` en `data/assets.json`; un spawn propio en `data/dungeons/` queda pendiente de decisión de contenido |
| 2026-11-12 | `assets/models/cazador_anime.glb` y `assets/models/cazador_f_anime.glb` (v2, regenerados), `scripts/blender/cazador_anime_fix.py`, `scripts/blender/diagnostico.py`, `scripts/blender/validar_cazador_anime.py`, `arte/blender/cazador_anime_fix.blend`, `arte/blender/cazador_f_anime_fix.blend` | Regrabación propia de los clips «Disparar» y «Lanzar» de la v1 (2026-11-09) con IK horneada por fotograma en Blender 5.2; prototipado y verificado en `work/omp-cazador-animacion/` (REPORTE.md, `revision.png`, vídeos `vid/`) | FrankmanGames + agente local OMP | Propia del proyecto | Tracción con ancla en la barbilla (manoR→cabeza 31 cm estable; antes 49→59 cm huyendo de la cuerda) y lanzamiento con recorrido completo (65/70 cm; antes 35 cm); 17 clips, skin de 16 joints y nombres de nodo idénticos a la v1; Caminar/Correr confirmados walk-in-place sin deslizamiento real de suela (0,0 cm/f); evento «cast» re-sincronizado a t=0,44. Sin modelos ni archivos externos |
| 2026-11-10 | `assets/icons/items/cobre_sword.png`, `assets/icons/items/laton_axe.png`, `assets/icons/items/oroviejo_axe.png`, `assets/icons/items/granito_axe.png`, `assets/icons/items/estano_mace.png`, `assets/icons/items/acero_mace.png`, `assets/icons/items/titan_mace.png`, `assets/icons/items/relampago_mace.png`, `assets/icons/items/bronce_greatsword.png`, `assets/icons/items/verdin_greatsword.png`, `assets/icons/items/obsidiana_greatsword.png`, `assets/icons/items/crepusculo_greatsword.png`, `assets/icons/items/totuma_hammer.png`, `assets/icons/items/forja_hammer.png`, `assets/icons/items/nacar2_hammer.png`, `assets/icons/items/acero_spear.png`, `assets/icons/items/crepusculo_spear.png`, `assets/icons/items/corindon_dagger.png`, `assets/icons/items/eclipse_dagger.png`, `assets/icons/items/estano_bow.png`, `assets/icons/items/obsidiana_bow.png`, `assets/icons/items/crepusculo_bow.png`, `assets/icons/items/plata_crossbow.png`, `assets/icons/items/granito_crossbow.png`, `assets/icons/items/abismo_crossbow.png`, `assets/icons/items/cobre_staff.png`, `assets/icons/items/cobalto_staff.png`, `assets/icons/items/corindon_staff.png`, `assets/icons/items/bronce_wand.png`, `assets/icons/items/verdin_wand.png`, `assets/icons/items/obsidiana_wand.png`, `assets/icons/items/crepusculo_wand.png`, `assets/icons/items/oroviejo_orb.png`, `assets/icons/items/granito_orb.png`, `assets/icons/items/verdin_shield.png`, `assets/icons/items/perlanegra_shield.png`, `assets/icons/items/cobalto_cuirass.png`, `assets/icons/items/relampago_boots.png`, `assets/icons/items/bronce_cape.png`, `assets/icons/items/nacar2_cape.png`, `assets/icons/items/perlanegra_cape.png`, `assets/icons/items/cobalto_belt.png`, `assets/icons/items/plata_ring.png`, `assets/icons/items/forja_amulet.png`, `assets/icons/items/bocas_gale_helm.png`, `assets/icons/items/bocas_gale_cuirass.png`, `assets/icons/items/bocas_gale_gauntlets.png`, `assets/icons/items/bocas_gale_ring.png`, `assets/icons/items/bocas_gale_cape.png`, `assets/icons/items/istmo_tideplate_shield.png`, `assets/icons/items/istmo_tideplate_cuirass.png`, `assets/icons/items/istmo_tideplate_boots.png`, `assets/icons/items/istmo_tideplate_belt.png`, `assets/icons/items/istmo_tideplate_amulet.png` | Composiciones deterministas originales con `scripts/t05/renderNewItemIcons.py` (envoltura de `scripts/art/render_item_icons.py`, Pillow); sin imágenes externas ni fuentes | FrankmanGames | Propia del proyecto | Matriz categoría × franja H09: relleno + refuerzos + sets `bocas_gale` y `istmo_tideplate`; cifras PROPUESTA |
| 2026-11-12 | `assets/models/mazmorra.glb` (regenerado), `assets/textures/barro.png`, `assets/textures/duela.png` y `scripts/blender/mazmorra.py` | Catálogo de rompibles prototipado y revisado en `work/omp-rompibles-cripta/` (lámina `revision.png`): 3 jarras nuevas (común intacta), barril bajo, caja de tablones y astillas de duela; texturas procedurales en color generadas por el propio script | FrankmanGames + agente local OMP | Propia del proyecto | Barro cocido con goteado y duela con veta y nudos: los rompibles viajan sin tinte de tema; mazmorra.glb 2.366 → 3.484 triángulos (tope ≤500 por objeto, ≤120 por fragmento), sin archivos externos |
| 2026-11-12 | `assets/models/mazmorra.glb` (regenerado) y `scripts/blender/mazmorra.py` | Corrección de geometría auditada por el agente local OMP (work/omp-cripta-geometria/REPORTE.md); mismos materiales y texturas propios | FrankmanGames + agente local OMP | Propia del proyecto | Muros y remates dentro de la huella TILE, boca de entrada recortada al montículo, bases apoyadas hundidas 5 mm contra z-fighting con la losa; 2.286 triángulos, sin archivos externos |
| 2026-11-10 | `assets/icons/spells/salt_temper.png`, `assets/icons/spells/thunder_maul.png`, `assets/icons/spells/midday_cinder.png`, `assets/icons/spells/clay_spire.png`, `assets/icons/spells/dew_arrow.png`, `assets/icons/spells/lightning_arrow.png`, `assets/icons/spells/tide_cleave.png`, `assets/icons/spells/waterspout.png`, `assets/icons/spells/estuary_arrow.png` | Ilustraciones originales generadas individualmente con OpenAI ImageGen y normalizadas localmente con `scripts/art/normalizar_iconos.py` | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Nueve símbolos nuevos de hechizo, incluidos los tres de agua. Masas de color sólidas, contorno oscuro y alto contraste; PNG RGBA 256×256, caja segura de 176 px, sin marco, texto ni fondo. Las referencias de Dofus se usaron sólo para estudiar legibilidad a tamaño pequeño; no se copiaron archivos, símbolos ni composiciones |
| 2026-11-10 | `assets/dev_dungeon/dungeon1.ogg`, `assets/dev_dungeon/dungeon2.ogg`, `assets/dev_dungeon/dungeon3.ogg`, `assets/dev_dungeon/README.md` | Archivos aportados por el creador; corresponden a otro juego y se incorporan sólo como experimento de audio de mazmorra | No identificado | No identificada; no asumir permiso de redistribución | **EXPERIMENTO DE AUDIO, NO ORIGINAL Y NO APTO PARA PUBLICACIÓN** hasta identificar autor y licencia o reemplazarlo. Reproducción de desarrollo mediante bolsa aleatoria: las tres pistas suenan una vez por ciclo, sin repetición inmediata |
| 2026-11-09 | `assets/models/detalle_suelo.glb`, `arte/blender/detalle_suelo.blend`, `scripts/blender/detalle_suelo.py` | Geometría y materiales procedurales originales creados localmente con Blender 5.2; catálogo encargado al agente local OMP, revisado y validado en el repositorio | FrankmanGames + agente local OMP | Propia del proyecto | 18 ramas, raíces, hojarascas, piedritas, madera de arrastre, conchas, semillas y hojas caídas; 2.310 triángulos. Todo mide menos de 0,20 m y su contrato exige no añadir colisión. Sin texturas ni archivos externos |
| 2026-11-20 | `assets/models/caminos_rurales.glb`, `arte/blender/caminos_rurales.blend`, `scripts/blender/caminos_rurales.py` | Geometría y materiales procedurales originales creados localmente con Blender 5.2; catálogo encargado al agente local OMP, revisado y validado en el repositorio | FrankmanGames + agente local OMP | Propia del proyecto | 18 piezas modulares de cerca, portón, señal, pasos de agua y utilería rural; 2.666 triángulos, diez materiales planos, sin texturas ni archivos externos. ENV-02 (2026-11-20): listones partidos en junta vista, postes a dos tonos con pie húmedo, tablillas chaflanadas y cuerdas amarradas a la usanza de Azuero; ninguna pieza pasa del doble de su presupuesto anterior. Formas genéricas de finca, sin marcas ni lugares reales |
| 2026-11-09 | `assets/models/costa_modular.glb`, `arte/blender/costa_modular.blend`, `scripts/blender/costa_modular.py` | Geometría y materiales procedurales originales creados localmente con Blender 5.2; catálogo encargado al agente local OMP, revisado y validado en el repositorio | FrankmanGames + agente local OMP | Propia del proyecto | 18 rocas, maderas de arrastre, raíces, arena, borde de poza y detalles de costa; 2.052 triángulos, seis materiales, sin texturas ni archivos externos. Formas fantásticas genéricas, sin afirmar playas o especies concretas |
| 2026-11-09 | `assets/models/naturaleza_suelo.glb`, `arte/blender/naturaleza_suelo.blend`, `scripts/blender/naturaleza_suelo.py` | Geometría y materiales procedurales originales creados localmente con Blender 5.2; catálogo encargado al agente local OMP y revisado, regenerado y validado en el repositorio | FrankmanGames + agente local OMP | Propia del proyecto | 18 nodos estáticos: doce rocas redondas, puntiagudas, planas, partidas o musgosas; cuatro troncos caídos; dos tocones. 1.320 triángulos totales, sin texturas, modelos ni referencias externas. Seis variantes ya sustituyen los props provisionales del mapa |
| 2026-11-09 | `assets/models/centinela_anime.glb`, `assets/models/oraculo_anime.glb`, `assets/models/cazador_anime.glb`, `assets/textures/personajes/heroes/centinela_anime_piel.jpg`, `assets/textures/personajes/heroes/centinela_anime_ropa.jpg`, `assets/textures/personajes/heroes/centinela_anime_ropa2.jpg`, `assets/textures/personajes/heroes/centinela_anime_calzado.jpg`, `assets/textures/personajes/heroes/centinela_anime_cara.jpg`, `assets/textures/personajes/heroes/centinela_anime_ojos.jpg`, `assets/textures/personajes/heroes/centinela_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/centinela_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/centinela_anime_pelo_bun.jpg`, `assets/textures/personajes/heroes/oraculo_anime_piel.jpg`, `assets/textures/personajes/heroes/oraculo_anime_ropa.jpg`, `assets/textures/personajes/heroes/oraculo_anime_ropa2.jpg`, `assets/textures/personajes/heroes/oraculo_anime_calzado.jpg`, `assets/textures/personajes/heroes/oraculo_anime_cara.jpg`, `assets/textures/personajes/heroes/oraculo_anime_ojos.jpg`, `assets/textures/personajes/heroes/oraculo_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/oraculo_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/oraculo_anime_pelo_bun.jpg`, `assets/textures/personajes/heroes/cazador_anime_piel.jpg`, `assets/textures/personajes/heroes/cazador_anime_ropa.jpg`, `assets/textures/personajes/heroes/cazador_anime_ropa2.jpg`, `assets/textures/personajes/heroes/cazador_anime_calzado.jpg`, `assets/textures/personajes/heroes/cazador_anime_cara.jpg`, `assets/textures/personajes/heroes/cazador_anime_ojos.jpg`, `assets/textures/personajes/heroes/cazador_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/cazador_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/cazador_anime_pelo_bun.jpg`, `scripts/blender/heroe_anime.py`, `scripts/blender/heroe_piezas.py` | Malla, UV y texturas de piel, cara, ojos y pelo corto de «Base Rigged Stylized Humanoid Character (YW)», https://opengameart.org/content/base-rigged-stylized-humanoid-character-yw ; peinados largo y moño de «Blender-chan» (fila siguiente) encajados en esta cabeza; esqueleto, pesos reducidos, ropa por zonas, variantes de cara pintadas (pecas, cicatriz, líneas de jagua), clips y horneado propios con Blender 5.2 | Base: Girush; adaptación: FrankmanGames | CC0 1.0 (base); propia (adaptación) | El `.blend` de la base no se guarda en el repositorio: se descarga aparte y se pasa con `--fuente`. Telas de `assets/textures/pintadas/`. Piezas teñibles (`skin`, `cloth`, `trim`, `hair`) horneadas neutras en JPEG dentro de cada GLB |
| 2026-11-09 | `assets/models/centinela_f_anime.glb`, `assets/models/oraculo_f_anime.glb`, `assets/models/cazador_f_anime.glb`, `assets/textures/personajes/heroes/centinela_f_anime_piel.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_ropa.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_ropa2.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_calzado.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_cara.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/centinela_f_anime_pelo_bun.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_piel.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_ropa.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_ropa2.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_calzado.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_cara.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/oraculo_f_anime_pelo_bun.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_piel.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_ropa.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_ropa2.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_calzado.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_cara.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_pelo_short.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_pelo_long.jpg`, `assets/textures/personajes/heroes/cazador_f_anime_pelo_bun.jpg`, `scripts/blender/heroe_bchan.py` | Malla, UV, ojos, cejas, pestañas, formas de la cara y pelo largo y moño de «Blender-chan (B-chan)», https://opengameart.org/content/b-chan (original en https://amarilloarts.itch.io/blender-chan); pelo corto de la base YW; sin los adornos con su marca; esqueleto común, brazos bajados, falda recogida, clips y horneado propios con Blender 5.2 | Base: AmarilloArts (subida a OpenGameArt por hardboileduser); adaptación: FrankmanGames | CC0 1.0 (base); propia (adaptación) | El `.blend` no se guarda en el repositorio: se pasa con `--fuente`. Mismas piezas teñibles que los masculinos |
| 2026-11-09 | 32 PNG de armas en `assets/icons/items/` (todos los objetos con `slot: weapon`) y los nuevos `assets/icons/items/cane_bow.png`, `assets/icons/items/reed_bow.png`, `assets/icons/items/mangrove_bow.png`, `assets/icons/items/cotton_bandana.png`, `assets/icons/items/hide_vest.png`, `assets/icons/items/hunter_boots.png`, `assets/icons/items/hunter_gloves.png`, `assets/icons/items/leather_cap.png`, `assets/icons/items/mangrove_jerkin.png`, `assets/icons/items/palm_cap.png`, `assets/icons/items/palm_cape.png`, `assets/icons/items/rope_belt.png`, `assets/icons/items/rope_sandals.png`, `assets/icons/items/seed_ring.png`, `assets/icons/items/shell_amulet.png`, `assets/icons/items/work_gloves.png`, `assets/icons/items/worker_shirt.png` | Ilustraciones originales generadas individualmente con OpenAI ImageGen; recortadas, centradas y normalizadas localmente con `scripts/art/normalizar_iconos.py` | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Anime fantástico artesanal de inspiración tropical panameña: madera, fibra, cuero, cobre, turquesa y coral. PNG RGBA 256×256, caja segura de 176 px, sin marco, texto ni fondo horneado. Completa el catálogo actual de 154 objetos; no reutiliza archivos ni composiciones de referencias externas |
| 2026-11-09 | `assets/models/equipo.glb` y `scripts/blender/equipo.py` | Geometría procedural original y materiales pintados propios; reconstruidos con Blender 5.2 a partir de las siluetas, paletas y materiales definidos por los iconos originales del proyecto | FrankmanGames | Propia del proyecto | Las 32 armas conservan su nodo `obj_<itemId>`, origen de agarre y orientación +Z. Se añadieron firmas visuales por arma (fibra, turquesa/coral, hojas, bruma, lava, ámbar, nácar y cobre); 57 nodos totales, 16.260 triángulos, validación exacta correcta. Sin modelos externos |
| 2026-11-08 | `assets/icons/ui/split_bar.png`, `assets/icons/ui/split_bar_pressed.png`, `assets/icons/ui/unlock_bar.png`, `assets/icons/ui/unlock_bar_pressed.png` | Símbolos y variantes de estado originales generados individualmente con OpenAI ImageGen; transparencia, centrado y caja segura normalizados con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Separar/unir en tres secciones; barra fija con candado cerrado y barra suelta con candado abierto e iluminado. Sin botón, panel, marco, texto ni fondo horneado |
| 2026-11-08 | Catálogo de 41 hechizos: los 31 archivos registrados el 2026-11-06 más `assets/icons/spells/arrow_downpour.png`, `assets/icons/spells/hawk_eye.png`, `assets/icons/spells/heron_leap.png`, `assets/icons/spells/hunter_arrow.png`, `assets/icons/spells/piercing_shot.png`, `assets/icons/spells/powder_arrow.png`, `assets/icons/spells/powder_dash.png`, `assets/icons/spells/reed_cross.png`, `assets/icons/spells/thorn_ward.png`, `assets/icons/spells/vine_arrow.png`; también `assets/icons/ui/professions.png` | Composiciones originales generadas individualmente con OpenAI ImageGen; recorte, centrado y caja segura normalizados con Pillow. Martillo, formón y brote de oficios se generaron por separado y se compusieron localmente | FrankmanGames + OpenAI ImageGen | Propia del proyecto | PNG RGBA 256×256 sin marco ni fondo horneado; ilustración dentro de caja segura de 176 px. Marcos, teclas, cantidades y estados pertenecen al CSS. Reemplaza visualmente el lote vectorial de hechizos del 2026-11-06 sin reutilizar imágenes externas |
| 2026-11-08 | `assets/textures/pintadas/bronce_pintado.png`, `assets/textures/pintadas/bronce_pintado_normal.png`, `assets/textures/pintadas/cuero_castano.png`, `assets/textures/pintadas/cuero_castano_normal.png`, `assets/textures/pintadas/cuero_oscuro.png`, `assets/textures/pintadas/cuero_oscuro_normal.png`, `assets/textures/pintadas/hierro_pintado.png`, `assets/textures/pintadas/hierro_pintado_normal.png`, `assets/textures/pintadas/madera_asta.png`, `assets/textures/pintadas/madera_asta_normal.png`, `assets/textures/pintadas/madera_clara.png`, `assets/textures/pintadas/madera_clara_normal.png`, `assets/textures/pintadas/mola_bruma_rombos.png`, `assets/textures/pintadas/mola_bruma_rombos_normal.png`, `assets/textures/pintadas/mola_coral_zigzag.png`, `assets/textures/pintadas/mola_coral_zigzag_normal.png`, `assets/textures/pintadas/mola_musgo_zigzag.png`, `assets/textures/pintadas/mola_musgo_zigzag_normal.png`, `assets/textures/pintadas/mola_turquesa_escalones.png`, `assets/textures/pintadas/mola_turquesa_escalones_normal.png`, `assets/textures/pintadas/mola_violeta_rombos.png`, `assets/textures/pintadas/mola_violeta_rombos_normal.png`, `assets/textures/pintadas/oro_pintado.png`, `assets/textures/pintadas/oro_pintado_normal.png`, `assets/textures/pintadas/pelo_castano.png`, `assets/textures/pintadas/pelo_castano_normal.png`, `assets/textures/pintadas/pelo_negro.png`, `assets/textures/pintadas/pelo_negro_normal.png`, `assets/textures/pintadas/piel_cacao.png`, `assets/textures/pintadas/piel_canela.png`, `assets/textures/pintadas/piel_trigo.png`, `assets/textures/pintadas/plumas_garza.png`, `assets/textures/pintadas/plumas_garza_normal.png`, `assets/textures/pintadas/plumas_guacamaya.png`, `assets/textures/pintadas/plumas_guacamaya_normal.png`, `assets/textures/pintadas/tela_arena.png`, `assets/textures/pintadas/tela_arena_normal.png`, `assets/textures/pintadas/tela_blanca.png`, `assets/textures/pintadas/tela_blanca_normal.png`, `assets/textures/pintadas/tela_bruma.png`, `assets/textures/pintadas/tela_bruma_normal.png`, `assets/textures/pintadas/tela_carbon.png`, `assets/textures/pintadas/tela_carbon_normal.png`, `assets/textures/pintadas/tela_coral.png`, `assets/textures/pintadas/tela_coral_normal.png`, `assets/textures/pintadas/tela_lino.png`, `assets/textures/pintadas/tela_lino_normal.png`, `assets/textures/pintadas/tela_musgo.png`, `assets/textures/pintadas/tela_musgo_normal.png`, `assets/textures/pintadas/tela_noche.png`, `assets/textures/pintadas/tela_noche_normal.png`, `assets/textures/pintadas/tela_oliva.png`, `assets/textures/pintadas/tela_oliva_normal.png`, `assets/textures/pintadas/tela_turquesa.png`, `assets/textures/pintadas/tela_turquesa_normal.png`, `assets/textures/pintadas/tela_violeta.png`, `assets/textures/pintadas/tela_violeta_normal.png` | Nodos de Blender (ruido periódico, Voronoi, ondas y rampas) horneados con Cycles por `scripts/blender/fg_pintura.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Texturas de pintura repetibles de 512×512 con su normal (salvo pieles): telas, cueros, maderas, metales, pieles, pelo, plumas y cenefas geométricas tipo mola propias. Colores planos, sin fotografías, muestras ni texturas externas |
| 2026-11-08 | `assets/textures/personajes/heroes/cara_cazador.png`, `assets/textures/personajes/heroes/cara_cazador_f.png`, `assets/textures/personajes/heroes/cara_centinela.png`, `assets/textures/personajes/heroes/cara_centinela_f.png`, `assets/textures/personajes/heroes/cara_oraculo.png`, `assets/textures/personajes/heroes/cara_oraculo_f.png`, `assets/textures/personajes/heroes/cazador_arma_arco.jpg`, `assets/textures/personajes/heroes/cazador_cuerpo.jpg`, `assets/textures/personajes/heroes/cazador_f_arma_arco.jpg`, `assets/textures/personajes/heroes/cazador_f_cuerpo.jpg`, `assets/textures/personajes/heroes/cazador_f_pelo.jpg`, `assets/textures/personajes/heroes/cazador_pelo.jpg`, `assets/textures/personajes/heroes/centinela_cuerpo.jpg`, `assets/textures/personajes/heroes/centinela_escudo.jpg`, `assets/textures/personajes/heroes/centinela_f_cuerpo.jpg`, `assets/textures/personajes/heroes/centinela_f_escudo.jpg`, `assets/textures/personajes/heroes/centinela_f_lanza.jpg`, `assets/textures/personajes/heroes/centinela_f_pelo.jpg`, `assets/textures/personajes/heroes/centinela_lanza.jpg`, `assets/textures/personajes/heroes/centinela_pelo.jpg`, `assets/textures/personajes/heroes/oraculo_arma_baston.jpg`, `assets/textures/personajes/heroes/oraculo_cuerpo.jpg`, `assets/textures/personajes/heroes/oraculo_f_arma_baston.jpg`, `assets/textures/personajes/heroes/oraculo_f_cuerpo.jpg`, `assets/textures/personajes/heroes/oraculo_f_pelo.jpg`, `assets/textures/personajes/heroes/oraculo_pelo.jpg` | Horneado por pieza (color + oclusión) de los materiales pintados en `scripts/blender/fg_heroe.py`; caras pintadas con numpy en el mismo módulo | FrankmanGames | Propia del proyecto | Una textura por pieza de cada héroe; embebidas en sus GLB. Reproducibles con `centinela.py`, `oraculo.py` y `cazador.py` |
| 2026-11-08 | `assets/models/centinela.glb`, `assets/models/centinela_f.glb`, `work/capturas/centinela/` | Geometría, rig, pesos y clips originales de `scripts/blender/centinela.py` con `fg_heroe.py`, `fg_figura.py` y `fg_rig.py`; Blender 5.2 | FrankmanGames; diseño de la lámina «Centinela del Istmo» del creador | Propia del proyecto | Rehecho masculino y nuevo femenino: piezas `Cuerpo`, `Pelo`, `Lanza`, `Escudo`; mismos clips. Texturas de `assets/textures/pintadas/` horneadas, en JPEG dentro del GLB |
| 2026-11-08 | `assets/models/oraculo.glb`, `assets/models/oraculo_f.glb`, `work/capturas/oraculo/` | Geometría, rig, pesos y clips originales de `scripts/blender/oraculo.py` con `fg_heroe.py`; Blender 5.2 | FrankmanGames; diseño de la lámina «Oráculo de Bruma» del creador | Propia del proyecto | Piezas `Cuerpo`, `Pelo`, `Arma_baston`; clips comunes con golpe de bastón y conjuro propios |
| 2026-11-08 | `assets/models/cazador.glb`, `assets/models/cazador_f.glb`, `work/capturas/cazador/` | Geometría, rig, pesos y clips originales de `scripts/blender/cazador.py` con `fg_heroe.py`; Blender 5.2 | FrankmanGames; diseño de la lámina «Cazador del Manglar» del creador | Propia del proyecto | Piezas `Cuerpo`, `Pelo`, `Arma_arco`; clips comunes más `Disparar` (suelta en el fotograma 16 de 26) |
| 2026-11-08 | `assets/textures/pintadas/madera_oscura.png`, `assets/textures/pintadas/madera_oscura_normal.png`, `assets/textures/pintadas/palma_tejida.png`, `assets/textures/pintadas/palma_tejida_normal.png`, `assets/textures/pintadas/neutra_cuero.png`, `assets/textures/pintadas/neutra_cuero_normal.png`, `assets/textures/pintadas/neutra_metal.png`, `assets/textures/pintadas/neutra_metal_normal.png`, `assets/textures/pintadas/neutra_pelo.png`, `assets/textures/pintadas/neutra_pelo_normal.png`, `assets/textures/pintadas/neutra_piel.png`, `assets/textures/pintadas/neutra_tela.png`, `assets/textures/pintadas/neutra_tela_normal.png` | Nodos de Blender horneados con Cycles por `scripts/blender/fg_pintura.py` (recetas `madera_oscura`, `palma_tejida` con trama de cestería propia y la serie `neutra_*` casi blanca para teñir por paleta); Blender 5.2 | FrankmanGames | Propia del proyecto | 512×512 repetibles con su normal (salvo `neutra_piel`). Sin fotografías ni texturas externas |
| 2026-11-08 | `assets/textures/personajes/heroes/personaje_rasgos.png` | Pintado con numpy por `H.pintar_cara` de `scripts/blender/fg_heroe.py`, separado en color y alfa por `scripts/blender/personaje.py` | FrankmanGames | Propia del proyecto | Ojos, cejas y boca del personaje base como calcomanía con alfa; embebida en `personaje.glb` |
| 2026-11-08 | `assets/models/personaje.glb`, `work/capturas/personaje/` | Geometría, pesos y materiales originales de `scripts/blender/personaje.py` (rehecho con `fg_heroe.py`); mismo esqueleto, clips y 15 piezas; Blender 5.2 | FrankmanGames | Propia del proyecto | Tercer pase (P02): cuerpo continuo, rasgos pintados y texturas `neutra_*` multiplicadas por los canales `skin`, `cloth`, `trim`, `hair` y `gear` que tiñe la paleta |
| 2026-11-08 | `assets/models/equipo.glb` (57 nodos `obj_<itemId>`), `work/capturas/equipo/equipo_nuevos.png` | Geometría original de `scripts/blender/equipo.py` con texturas de `assets/textures/pintadas/` en JPEG dentro del GLB; Blender 5.2 | FrankmanGames | Propia del proyecto | P03: arcos de caña, carrizo, manglar y Darién rehechos con agarre en el origen y cuerda hacia −Y; nuevos `palm_cap`, `cotton_bandana`, `leather_cap` y `palm_cape` |
| 2026-11-07 | `assets/models/crestalba.glb`, `arte/blender/crestalba.blend`, `assets/icons/items/mount_dev_crestalba.png`, `assets/icons/items/mount_dev_diostede.png`, `work/capturas/crestalba/` | Geometría, rig, animación, materiales, iconos y renders originales reproducibles con `scripts/blender/crestalba.py`, `scripts/blender/capturas_montura.py` y `scripts/art/render_item_icons.py`; Blender 5.2 y Pillow | FrankmanGames | Propia del proyecto | Crestalba: ave montable original de cuerpo erguido, pico corto, cresta bifurcada, alas redondeadas y cola en abanico; 2 884 triángulos, once piezas, una armadura, siete clips y diez paletas por siete regiones. El icono pendiente del Diostedé se regeneró con el mismo catálogo determinista. La lámina de referencia se usó sólo para requisitos funcionales generales; no se incorporó, recortó, texturizó ni reprodujo su nombre, silueta, paleta, silla o detalles |
| 2026-11-07 | `assets/audio/music/guardian/guardian_mix.wav`, `assets/audio/music/guardian/guardian_harmony.wav`, `assets/audio/music/guardian/guardian_melody.wav`, `assets/audio/music/guardian/guardian_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems, 84 BPM y 34,286 s; tema de combate fantástico con motivo angular y percusión activa. Sin samples, grabaciones, melodías tradicionales ni archivos externos |
| 2026-11-07 | `assets/audio/music/titulo/titulo_mix.wav`, `assets/audio/music/titulo/titulo_harmony.wav`, `assets/audio/music/titulo/titulo_melody.wav`, `assets/audio/music/titulo/titulo_percussion.wav`, `assets/audio/music/cripta/cripta_mix.wav`, `assets/audio/music/cripta/cripta_harmony.wav`, `assets/audio/music/cripta/cripta_melody.wav`, `assets/audio/music/cripta/cripta_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems por contexto. Portada: 68 BPM, 42,353 s, apertura fantástica; cripta: 54 BPM, 53,333 s, tensión grave. Sin samples, grabaciones, melodías tradicionales ni archivos externos |
| 2026-11-07 | `assets/models/vegetacion_lod.glb` | Geometría distante original generada por `scripts/blender/vegetacion_lod.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | 19 nodos compatibles con `vegetacion.glb` para nueve familias arbóreas y roca; 996 triángulos, sin modelos, texturas ni archivos externos |
| 2026-11-07 | `assets/textures/surfaces/madera_tropical.png`, `assets/textures/surfaces/madera_tropical_normal.png`, `assets/textures/surfaces/madera_tropical_roughness.png`, `assets/textures/surfaces/arena_costera.png`, `assets/textures/surfaces/arena_costera_normal.png`, `assets/textures/surfaces/arena_costera_roughness.png`, `assets/textures/surfaces/corteza_fantastica.png`, `assets/textures/surfaces/corteza_fantastica_normal.png`, `assets/textures/surfaces/corteza_fantastica_roughness.png`, `assets/textures/surfaces/hoja_tropical.png`, `assets/textures/surfaces/hoja_tropical_normal.png`, `assets/textures/surfaces/hoja_tropical_roughness.png`, `assets/textures/surfaces/tela_tejida.png`, `assets/textures/surfaces/tela_tejida_normal.png`, `assets/textures/surfaces/tela_tejida_roughness.png` | Ruido periódico, vetas, ondas, costillas, follaje y trama originales calculados por `scripts/blender/utileria.py` | FrankmanGames | Propia del proyecto | Cinco juegos PBR repetibles de 512×512; materiales fantásticos genéricos sin fotografías, muestras, especies, tejidos tradicionales ni texturas externas |
| 2026-11-06 | `assets/audio/music/panama/panama_mix.wav`, `assets/audio/music/panama/panama_harmony.wav`, `assets/audio/music/panama/panama_melody.wav`, `assets/audio/music/panama/panama_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems, 76 BPM y 37,895 s; propuesta urbana fantástica de escala hexatónica y pulso firme. Sin samples, grabaciones, melodías tradicionales ni archivos externos |
| 2026-11-06 | `assets/textures/personajes/atlas/centinela_cuerpo_base.png`, `assets/textures/personajes/atlas/centinela_cuerpo_roughness.png`, `assets/textures/personajes/atlas/centinela_cuerpo_metallic.png`, `assets/textures/personajes/atlas/centinela_pelo_base.png`, `assets/textures/personajes/atlas/centinela_pelo_roughness.png`, `assets/textures/personajes/atlas/centinela_pelo_metallic.png`, `assets/textures/personajes/atlas/centinela_lanza_base.png`, `assets/textures/personajes/atlas/centinela_lanza_roughness.png`, `assets/textures/personajes/atlas/centinela_lanza_metallic.png`, `assets/textures/personajes/atlas/centinela_escudo_base.png`, `assets/textures/personajes/atlas/centinela_escudo_roughness.png`, `assets/textures/personajes/atlas/centinela_escudo_metallic.png` | Consolidación determinista con `scripts/blender/fg_atlas.py` de las texturas propias ya registradas del Centinela; sin iluminación ni fuentes nuevas | FrankmanGames | Propia del proyecto | Cuatro atlas PBR (base, rugosidad y metal) que reducen `assets/models/centinela.glb` de 33 a cuatro primitivas. Fuentes reproducibles; el GLB lleva los mapas embebidos |
| 2026-11-06 | `assets/audio/music/bocas/bocas_mix.wav`, `assets/audio/music/bocas/bocas_harmony.wav`, `assets/audio/music/bocas/bocas_melody.wav`, `assets/audio/music/bocas/bocas_percussion.wav`, `assets/audio/music/perlas/perlas_mix.wav`, `assets/audio/music/perlas/perlas_harmony.wav`, `assets/audio/music/perlas/perlas_melody.wav`, `assets/audio/music/perlas/perlas_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems por región insular futura. Bocas: 74 BPM, pentatónica abierta y pulso móvil; Las Perlas: 80 BPM, hexatónica brillante y textura ligera. Atmósferas ficticias sin samples, melodías tradicionales ni archivos externos |
| 2026-12-30 | `assets/icons/statuses/cloud_veil.png` | Copia exacta del icono propio de Velo de bajareque (`assets/icons/spells/mist_veil.png`): el estado «Oculto» se reconoce por el dibujo de la nube que lo da | FrankmanGames + OpenAI ImageGen | Propia del proyecto | 1 PNG RGBA 256×256; sin imágenes externas nuevas |
| 2026-12-24 | `assets/icons/statuses/anvil_rhythm.png`, `assets/icons/statuses/charged_loom.png`, `assets/icons/statuses/forge_fervor.png`, `assets/icons/statuses/gale_tempo.png`, `assets/icons/statuses/hunt_drum.png`, `assets/icons/statuses/macabre_shot.png`, `assets/icons/statuses/steady_aim.png`, `assets/icons/statuses/woven_power.png` | Copia exacta del icono propio de su hechizo (`assets/icons/spells/`): cada potenciador se reconoce en la barra de estados por el mismo dibujo con que se lanza | FrankmanGames | Propia del proyecto | 8 PNG; sin fuentes ni imágenes externas |
| 2026-11-06 | `assets/icons/statuses/body_lock.png`, `assets/icons/statuses/burn.png`, `assets/icons/statuses/chilled.png`, `assets/icons/statuses/dazed.png`, `assets/icons/statuses/disoriented.png`, `assets/icons/statuses/haste.png`, `assets/icons/statuses/iron_shout.png`, `assets/icons/statuses/regeneration.png`, `assets/icons/statuses/retaliation.png`, `assets/icons/statuses/rooted.png`, `assets/icons/statuses/shield.png`, `assets/icons/statuses/static_charge.png`, `assets/icons/statuses/still_aegis.png`, `assets/icons/statuses/stone_skin.png`, `assets/icons/statuses/storm_focus.png`, `assets/icons/statuses/storm_mirror.png`, `assets/icons/statuses/stunned.png`, `assets/icons/statuses/tackled.png`, `assets/icons/statuses/time_echo.png`, `assets/icons/statuses/weariness.png` | Insignias vectoriales rasterizadas y deterministas con Pillow por `scripts/art/render_status_icons.py`, reutilizando el lenguaje propio de los hechizos | FrankmanGames | Propia del proyecto | 20 PNG RGBA 256×256, uno por ID de `data/rpg/statuses.json`; hexágono verde para mejora y rojo para perjuicio, sin fuentes ni imágenes externas |
| 2026-12-30 | `assets/icons/statuses/light_mending.png`, `assets/icons/statuses/rain_mending.png` | Copias exactas de los iconos propios `assets/icons/spells/light_bandage.png` y `assets/icons/spells/rain_stitch.png` (ver su fila), para que el estado se reconozca como el hechizo que lo pone | FrankmanGames | Propia del proyecto | 2 PNG RGBA 256×256; HZ-BASE-01 |
| 2026-11-06 | `assets/icons/items/ancon_moon_gem.png`, `assets/icons/items/ancon_orb.png`, `assets/icons/items/apprentice_cowl.png`, `assets/icons/items/apprentice_robe.png`, `assets/icons/items/apprentice_sandals.png`, `assets/icons/items/bajareque_coffee.png`, `assets/icons/items/baru_cloud_cape.png`, `assets/icons/items/basalt_helm.png`, `assets/icons/items/black_pearl_necklace.png`, `assets/icons/items/buccaneer_sabre.png`, `assets/icons/items/cabuya_belt.png`, `assets/icons/items/cane_crossbow.png`, `assets/icons/items/charm_archivist_owl.png`, `assets/icons/items/charm_ash_fox.png`, `assets/icons/items/charm_moss_turtle.png`, `assets/icons/items/chonta_spike.png`, `assets/icons/items/coconut_ring.png`, `assets/icons/items/coffee_mill_hammer.png`, `assets/icons/items/cold_ash_ring.png`, `assets/icons/items/copper_ring.png`, `assets/icons/items/copper_wand.png`, `assets/icons/items/corn_bollo.png`, `assets/icons/items/cotton_boll.png`, `assets/icons/items/coyote_belt.png`, `assets/icons/items/crab_eye_gem.png`, `assets/icons/items/crypt_key.png`, `assets/icons/items/darien_boots.png`, `assets/icons/items/darien_bow.png`, `assets/icons/items/darien_cape.png`, `assets/icons/items/darien_gloves.png`, `assets/icons/items/darien_hood.png`, `assets/icons/items/diablo_bells.png`, `assets/icons/items/diablo_knife.png`, `assets/icons/items/diablo_mask.png`, `assets/icons/items/diablo_suit.png`, `assets/icons/items/doubloon_ring.png`, `assets/icons/items/essence.png`, `assets/icons/items/explorer_boots.png`, `assets/icons/items/explorer_gloves.png`, `assets/icons/items/explorer_hood.png`, `assets/icons/items/explorer_jerkin.png`, `assets/icons/items/fang.png`, `assets/icons/items/fiber_bijao.png`, `assets/icons/items/fish_lantern.png`, `assets/icons/items/fish_moon_snook.png`, `assets/icons/items/fish_moss_carp.png`, `assets/icons/items/fish_night_snapper.png`, `assets/icons/items/fish_silver_perch.png`, `assets/icons/items/fish_storm_eel.png`, `assets/icons/items/fortuna_gauntlets.png`, `assets/icons/items/fortuna_hood.png`, `assets/icons/items/gale_axe.png`, `assets/icons/items/gourd_buckler.png`, `assets/icons/items/greater_health_potion.png`, `assets/icons/items/guayacan_club.png`, `assets/icons/items/haste_elixir.png`, `assets/icons/items/health_potion.png`, `assets/icons/items/hide.png`, `assets/icons/items/iron_helm.png`, `assets/icons/items/iron_nugget.png`, `assets/icons/items/jade_ring.png`, `assets/icons/items/last_bus_blade.png`, `assets/icons/items/leather_bracers.png`, `assets/icons/items/locks_belt.png`, `assets/icons/items/locks_boots.png`, `assets/icons/items/locks_helm.png`, `assets/icons/items/locks_plate.png`, `assets/icons/items/locks_shield.png`, `assets/icons/items/lookout_crossbow.png`, `assets/icons/items/machetero_blade.png`, `assets/icons/items/machetero_cutarras.png`, `assets/icons/items/machetero_hat.png`, `assets/icons/items/machetero_shirt.png`, `assets/icons/items/mangrove_root_wand.png`, `assets/icons/items/minor_health_potion.png`, `assets/icons/items/mist_orb.png`, `assets/icons/items/moonstone_amulet.png`, `assets/icons/items/mount_dev_harpy.png`, `assets/icons/items/mount_horse.png`, `assets/icons/items/mount_mule.png`, `assets/icons/items/mount_tapir.png`, `assets/icons/items/nacre_buckler.png`, `assets/icons/items/oak_buckler.png`, `assets/icons/items/oak_staff.png`, `assets/icons/items/old_boot.png`, `assets/icons/items/ore.png`, `assets/icons/items/padded_vest.png`, `assets/icons/items/pearl_diver_harpoon.png`, `assets/icons/items/peeling_knife.png`, `assets/icons/items/picker_gloves.png`, `assets/icons/items/pollera_chain.png`, `assets/icons/items/pollera_gown.png`, `assets/icons/items/pollera_slippers.png`, `assets/icons/items/pollera_tembleques.png`, `assets/icons/items/pot_lid_shield.png`, `assets/icons/items/potato_farmer_boots.png`, `assets/icons/items/pulse_draught.png`, `assets/icons/items/quetzal_spear.png`, `assets/icons/items/raspadura_block.png`, `assets/icons/items/red_mangrove_axe.png`, `assets/icons/items/reed_anklets.png`, `assets/icons/items/reed_hat.png`, `assets/icons/items/reef_bracers.png`, `assets/icons/items/resource_tonic.png`, `assets/icons/items/rozador_machete.png`, `assets/icons/items/scroll_bramble_snare.png`, `assets/icons/items/scroll_gust.png`, `assets/icons/items/scroll_light_bandage.png`, `assets/icons/items/scroll_rime_shard.png`, `assets/icons/items/scroll_seer_dust.png`, `assets/icons/items/scroll_still_aegis.png`, `assets/icons/items/scroll_stone_skin.png`, `assets/icons/items/scroll_time_echo.png`, `assets/icons/items/scroll_wolf_spirit.png`, `assets/icons/items/seco_del_regreso.png`, `assets/icons/items/sentinel_shield.png`, `assets/icons/items/sentinel_spear.png`, `assets/icons/items/shell_bracers.png`, `assets/icons/items/short_sword.png`, `assets/icons/items/smith_mace.png`, `assets/icons/items/storm_orb.png`, `assets/icons/items/straw_cape.png`, `assets/icons/items/supreme_health_potion.png`, `assets/icons/items/titan_maul.png`, `assets/icons/items/traveler_boots.png`, `assets/icons/items/tulivieja_amulet.png`, `assets/icons/items/tulivieja_ring.png`, `assets/icons/items/tulivieja_robe.png`, `assets/icons/items/tulivieja_staff.png`, `assets/icons/items/tulivieja_veil.png`, `assets/icons/items/volcano_sword.png`, `assets/icons/items/wolf_tooth_amulet.png`, `assets/icons/items/wood_cedar.png`, `assets/icons/items/wood_guayacan.png`, `assets/icons/items/woodcutter_axe.png` | Ilustración vectorial rasterizada y determinista con Pillow por `scripts/art/render_item_icons.py`; sin fuentes ni imágenes externas | FrankmanGames | Propia del proyecto | 135 PNG RGBA 256×256, uno por ID de `data/rpg/items.json`; familias propias para equipo, consumibles, joyería, materiales, mascotas y pergaminos |
| 2026-11-06 | `assets/icons/spells/bramble_snare.png`, `assets/icons/spells/bulwark.png`, `assets/icons/spells/charge.png`, `assets/icons/spells/ember_chain.png`, `assets/icons/spells/ember_mine.png`, `assets/icons/spells/ember_whirl.png`, `assets/icons/spells/fiery_slash.png`, `assets/icons/spells/frost_nova.png`, `assets/icons/spells/frost_recoil.png`, `assets/icons/spells/glacial_lance.png`, `assets/icons/spells/gust.png`, `assets/icons/spells/iron_shout.png`, `assets/icons/spells/leaden_gale.png`, `assets/icons/spells/light_bandage.png`, `assets/icons/spells/lightning_step.png`, `assets/icons/spells/retaliation.png`, `assets/icons/spells/rime_shard.png`, `assets/icons/spells/searing_mark.png`, `assets/icons/spells/seer_dust.png`, `assets/icons/spells/spark.png`, `assets/icons/spells/static_field.png`, `assets/icons/spells/still_aegis.png`, `assets/icons/spells/stone_skin.png`, `assets/icons/spells/storm_focus.png`, `assets/icons/spells/storm_mirror.png`, `assets/icons/spells/storm_swap.png`, `assets/icons/spells/stunning_pommel.png`, `assets/icons/spells/time_echo.png`, `assets/icons/spells/vertigo_whistle.png`, `assets/icons/spells/voltaic_arc.png`, `assets/icons/spells/wolf_spirit.png` | Ilustración vectorial rasterizada y determinista con Pillow por `scripts/art/render_spell_icons.py`; sin fuentes ni imágenes externas | FrankmanGames | Propia del proyecto | 31 PNG RGBA 256×256, uno por ID de `data/rpg/spells.json`; símbolos originales y paleta elemental común, sustitutos propuestos para los emojis del sistema |
| 2026-11-06 | `assets/audio/music/colon/colon_mix.wav`, `assets/audio/music/colon/colon_harmony.wav`, `assets/audio/music/colon/colon_melody.wav`, `assets/audio/music/colon/colon_percussion.wav`, `assets/audio/music/darien/darien_mix.wav`, `assets/audio/music/darien/darien_harmony.wav`, `assets/audio/music/darien/darien_melody.wav`, `assets/audio/music/darien/darien_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems por región futura. Colón: 72 BPM, modo abierto y pulso activo; Darién: 58 BPM, pentatónica menor y espacio profundo. Atmósferas ficticias sin samples, melodías tradicionales ni archivos externos |
| 2026-11-20 | `assets/models/escenografia_regional.glb` (12 nodos `escena_<id>`) | Geometría y materiales procedurales originales de `scripts/blender/escenografia_regional.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Almacén, caseta, puesto de mercado, muelles, amarradero, tres embarcaciones, poste, estandarte y baliza; 1.724 triángulos. ENV-02 (2026-11-20): el puesto de mercado lleva postes a dos tonos con pie húmedo, mostrador de tres tablas, faldón de tela y dosel de franjas en los colores vino y turquesa de las polleras. Diseños fantásticos funcionales; sin edificios, barcos, marcas, banderas ni texturas externas |
| 2026-11-06 | `assets/models/naturaleza_modular.glb` (12 nodos `natural_<id>`) | Geometría y materiales procedurales originales de `scripts/blender/naturaleza_modular.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Formas ambientales genéricas: árbol de sombra, palma joven, arbustos verde/seco, helecho, flores, pasto, tronco caído y cuatro composiciones de roca. No representan ni certifican especies reales; sin modelos ni texturas externas |
| 2026-11-06 | `assets/audio/music/panama_oeste/panama_oeste_mix.wav`, `assets/audio/music/panama_oeste/panama_oeste_harmony.wav`, `assets/audio/music/panama_oeste/panama_oeste_melody.wav`, `assets/audio/music/panama_oeste/panama_oeste_percussion.wav`, `assets/audio/music/chiriqui/chiriqui_mix.wav`, `assets/audio/music/chiriqui/chiriqui_harmony.wav`, `assets/audio/music/chiriqui/chiriqui_melody.wav`, `assets/audio/music/chiriqui/chiriqui_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems por región futura. Panamá Oeste: 68 BPM, pentatónica abierta y pulso costero; Chiriquí: 64 BPM, hexatónica menor y aire de montaña. Sin samples, melodías tradicionales ni archivos externos |
| 2026-11-06 | `assets/models/simbolos_istmo.glb` (6 nodos `simbolo_<id>`) | Geometría y materiales procedurales originales de `scripts/blender/simbolos_istmo.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Estatua fantástica de arpía, monedas ficticias, sombrero trenzado, vestido festivo propuesto, aretes de oro y machete ceremonial. No incluye bandera, escudo nacional, moneda real, marca deportiva ni archivos externos; requiere revisión cultural antes de tratar una pieza como representación tradicional |
| 2026-11-06 | `assets/audio/ambience/costa_dia.wav`, `assets/audio/ambience/sabana_seca.wav`, `assets/audio/ambience/bosque_nuboso.wav` | Síntesis original determinista con `scripts/audio/render_original_ambience.py`; ruido periódico filtrado, tonos y envolventes calculados | FrankmanGames | Propia del proyecto | Tres bucles estéreo de 24 s, 44,1 kHz/16 bit, pico 0,72 y empalme 0. Sin grabaciones, samples ni cantos de animales reales |
| 2026-11-06 | `assets/portraits/adventurer_default.png` | Generado con OpenAI ImageGen a partir de un encargo original; transparencia conservada | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Retrato predeterminado de aventurera original, 1312×1199 RGBA; paleta cacao/vino/turquesa/oro. No sustituye el futuro retrato dinámico del aspecto elegido |
| 2026-11-06 | `assets/icons/stats/strength.png`, `assets/icons/stats/agility.png`, `assets/icons/stats/intellect.png`, `assets/icons/stats/vitality.png`, `assets/icons/stats/spirit.png` | Generados individualmente con OpenAI ImageGen a partir de símbolos originales; recortados y optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Guantelete de piedra, pluma con veleta, astrolabio, escudo vegetal y caracola de aliento; RGBA transparente, sin copiar iconografía de otros juegos |
| 2026-11-06 | `assets/audio/music/veraguas/veraguas_mix.wav`, `assets/audio/music/veraguas/veraguas_harmony.wav`, `assets/audio/music/veraguas/veraguas_melody.wav`, `assets/audio/music/veraguas/veraguas_percussion.wav`, `assets/audio/music/cocle/cocle_mix.wav`, `assets/audio/music/cocle/cocle_harmony.wav`, `assets/audio/music/cocle/cocle_melody.wav`, `assets/audio/music/cocle/cocle_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia del proyecto | Mezcla + tres stems por región. Veraguas: 62 BPM, pentatónica menor abierta y aire presente; Coclé: 70 BPM, hexatónica luminosa y pulso de madera. Sin samples ni melodías externas |
| 2026-11-06 | `assets/models/caballo_azuero.glb` | Modelo, rig y clips procedurales originales de `scripts/blender/caballo_azuero.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Caballo alazán original con lucero, calcetines, crin, cola, silla, manta, brida y estribos. Clips `Reposo`, `Paso` y `Trotar`; sin modelos, mocap ni texturas externas |
| 2026-11-06 | `work/capturas/estilo/mismo_lugar_cel.png`, `work/capturas/estilo/mismo_lugar_naturalista.png` | Render original y reproducible de `scripts/blender/comparar_estilos.py`; usa sólo `assets/models/utileria.glb` y geometría propia | FrankmanGames | Propia del proyecto | Comparación de idéntica cámara/composición: cel saturado y naturalista con paleta apagada, biseles y luz cálida/fría. No son assets finales del juego |
| 2026-11-20 | `assets/models/utileria.glb` (18 nodos `prop_<id>`) | Geometría y materiales procedurales originales de `scripts/blender/utileria.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Carreta, tinajas, silla, mesas, escalera, farol, poste, fogata, chimenea, rancho de paja, barril, cajón, banco, cerca, amarradero y bebedero; 5.012 triángulos, ocho superficies PBR. ENV-02 (2026-11-20): cerca y poste de camino con listones partidos en junta vista, pie húmedo a dos tonos, cuerdas amarradas y tablillas chaflanadas; barril con duvas alternas; banco con tabla central clara; bebedero con duvas al talud; rancho con postes reforzados; ninguna pieza pasa del doble de su presupuesto anterior. Sin modelos externos |
| 2026-11-06 | `assets/textures/surfaces/tierra_seca.png`, `assets/textures/surfaces/tierra_seca_normal.png`, `assets/textures/surfaces/tierra_seca_roughness.png`, `assets/textures/surfaces/piedra_clara.png`, `assets/textures/surfaces/piedra_clara_normal.png`, `assets/textures/surfaces/piedra_clara_roughness.png`, `assets/textures/surfaces/cesped_tropical.png`, `assets/textures/surfaces/cesped_tropical_normal.png`, `assets/textures/surfaces/cesped_tropical_roughness.png` | Ruido periódico, grietas, vetas, haces, normales y rugosidad originales y deterministas de `scripts/blender/utileria.py` | FrankmanGames | Propia del proyecto | Tres juegos PBR repetibles de 512×512; sin fotografías, muestras ni texturas externas |
| 2026-11-07 | `assets/models/diostede.glb` | Modelo, rig y siete clips procedurales originales de `scripts/blender/diostede.py` (Blender 5.2, por MCP); editable en `arte/blender/diostede.blend` | FrankmanGames | Propia del proyecto | Diostedé, montura voladora: tucán rechoncho del Darién con pico enorme en tres bandas, piel de color alrededor del ojo, babero, alas cortas plegadas al flanco, cola larga levantada, patas zigodáctilas y manta de silla en capas con borde en zigzag. Diseño propio (PROPUESTA), sin referencias de otros juegos. Una sola malla; diez variantes de color por región de material (`data/art/diostede_variantes.json`). Clips `idle_ground`, `walk`, `run`, `takeoff`, `fly_idle`, `fly_forward` y `land`; anclajes `mount_seat` y `rider_root`. Sin modelos, texturas ni animaciones externas |
| 2026-11-06 | `assets/models/montura_arpia.glb` | Modelo, rig y clips procedurales originales de `scripts/blender/montura_arpia.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Pichón de arpía montable original: proporción redonda, ojos grandes, penacho/cola ascendentes y paleta pizarra suave, marfil, turquesa y coral. Clips `Reposo`, `Trotar`, `Volar` y `Planear`; sin modelos, animaciones ni texturas externas y sin copiar la referencia de Dofus |
| 2026-11-06 | `assets/models/equipo.glb` (50 nodos `obj_<itemId>`: armas, escudos, cabeza y capas) | Geometría y materiales procedurales originales de `scripts/blender/equipo.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Biblioteca original a escala real: 35 piezas de mano, 12 de cabeza y 3 capas. Incluye lanza y escudo del Centinela; sin modelos externos |
| 2026-11-06 | Clips `Caminar` y `Correr` de `assets/models/personaje.glb` y `assets/models/centinela.glb` | Animación procedural original en `scripts/blender/fg_rig.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Ciclos humanoides propios con apoyo, descenso, paso y elevación; contrapeso de pelvis, torso, cabeza y brazos. Sin mocap ni animaciones externas |
| 2026-11-06 | Clips `Emote_wave`, `Emote_laugh`, `Emote_dance`, `Emote_cry`, `Emote_angry`, `Emote_love`, `Emote_sleep`, `Emote_doubt` en `assets/models/personaje.glb` y `centinela.glb` | Animación procedural original en `scripts/blender/fg_rig.py`; Blender 5.2 | FrankmanGames | Propia del proyecto | Gestos construidos sobre el rig humanoide propio, sin mocap ni animaciones externas |
| 2026-11-06 | `assets/icons/ui/options.png`, `assets/icons/ui/chat.png`, `assets/icons/ui/camera.png`, `assets/icons/ui/characteristics.png` | Generados con OpenAI ImageGen a partir de símbolos originales definidos para el proyecto; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Engranaje-brújula, placas de conversación, cámara de explorador y tablero de atributos; continúan la familia cacao/vino/turquesa/oro sin copiar composiciones externas |
| 2026-11-06 | `assets/emotes/wave.png`, `assets/emotes/laugh.png`, `assets/emotes/dance.png`, `assets/emotes/cry.png`, `assets/emotes/angry.png`, `assets/emotes/love.png`, `assets/emotes/sleep.png`, `assets/emotes/doubt.png` | Generados con OpenAI ImageGen a partir de símbolos originales definidos para el proyecto; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Sustitutos propios de los ocho emojis provisionales: mano, máscaras, botas, máscara llorando, puño, hojas, hamaca y brújula. Sin archivos ni composiciones de Dofus |
| 2026-11-06 | `assets/audio/music/iguanera/iguanera_mix.wav`, `assets/audio/music/iguanera/iguanera_harmony.wav`, `assets/audio/music/iguanera/iguanera_melody.wav`, `assets/audio/music/iguanera/iguanera_percussion.wav`, `assets/audio/music/herrera/herrera_mix.wav`, `assets/audio/music/herrera/herrera_harmony.wav`, `assets/audio/music/herrera/herrera_melody.wav`, `assets/audio/music/herrera/herrera_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia | Mezcla + tres stems por región; Iguanera 56 BPM pentatónica luminosa, Herrera 66 BPM dórica grave. Sin samples ni melodías externas |
| 2026-11-06 | `assets/audio/music/los_santos/los_santos_mix.wav`, `assets/audio/music/los_santos/los_santos_harmony.wav`, `assets/audio/music/los_santos/los_santos_melody.wav`, `assets/audio/music/los_santos/los_santos_percussion.wav` | Composición y síntesis original determinista con `scripts/audio/render_original_music.py` | FrankmanGames | Propia | Bucle estéreo de 16 compases a 74 BPM; stems de armonía, melodía y percusión. Sin samples ni melodías externas |
| 2026-11-06 | `assets/icons/map/casa.png`, `assets/icons/map/mercader.png`, `assets/icons/map/mazmorra.png`, `assets/icons/map/muelle.png`, `assets/icons/map/lancha.png` | Generados con OpenAI ImageGen a partir de un encargo original del creador; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Segundo lote de marcadores: casa tropical, cesta mercante, cueva, muelle y lancha, con fondo transparente y composición original |
| 2026-11-06 | `assets/icons/map/piedra_pintada.png`, `assets/icons/map/taller.png`, `assets/icons/map/banco.png`, `assets/icons/map/castillo.png`, `assets/icons/map/mision.png` | Generados con OpenAI ImageGen a partir de un encargo original del creador; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Primer lote de marcadores de mapa, fondo transparente y silueta simplificada. Piedra, banco, fortín, puesto artesanal y camino-estelar originales |
| 2026-11-06 | `assets/icons/ui/journal.png`, `assets/icons/ui/compendium.png`, `assets/icons/ui/professions.png`, `assets/icons/ui/pause.png` | Generados con OpenAI ImageGen a partir de un encargo original del creador; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Diario de campo, folio naturalista, herramientas de oficio y menú de placas. Mismo contrato visual del lote 01; sin copiar símbolos ni composiciones de la referencia |
| 2026-11-08 | `assets/icons/ui/professions.png` | Corregido con OpenAI ImageGen a partir del símbolo original del proyecto; optimizado a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Martillo de mango recto, formón y brote; fondo transparente, composición compacta y sin referencias externas |
| 2026-12-20 | `assets/icons/ui/professions.png` (rediseño) | Ilustración original de OpenAI ImageGen con referencias de acabado propias de FrankmanGames (mochila, características y diario). Alfa original, centrado y caja segura de 220 px con `scripts/art/normalizar_iconos.py` | FrankmanGames + Codex + OpenAI ImageGen | Propia del proyecto | Caja artesanal abierta con martillo, hoz, latón, fibra tejida y botón turquesa. PNG RGBA 256×256, sin marco; reemplaza el dibujo de 2026-11-08. Comparativa en `work/codex-icono-oficios/comparativa.png` |
| 2026-11-06 | `assets/icons/ui/inventory.png`, `assets/icons/ui/character.png`, `assets/icons/ui/spellbook.png`, `assets/icons/ui/map.png` | Generados con OpenAI ImageGen a partir de un encargo original del creador; optimizados a 256×256 con Pillow | FrankmanGames + OpenAI ImageGen | Propia del proyecto | Mochila de cuero y fibra, medallón de personaje, diario de hechizos y mapa tropical. Paleta cacao/vino/turquesa/oro; sin copiar símbolos ni composiciones de la referencia. Prompts y contrato en `docs/GUIA_INTEGRACION_ARTE_AUDIO.md` |
| 2026-11-05 | `assets/models/iglesia.glb` | Generado por `scripts/blender/pueblo.py` en Blender 5.2 | Proyecto | Propia | Iglesia de cal y teja de inspiración colonial, sin reproducir ningún edificio; clip `Reposo`: la campana se balancea |
| 2026-11-05 | `assets/models/trapiche.glb` | Generado por `scripts/blender/pueblo.py` en Blender 5.2 | Proyecto | Propia | Trapiche de buey; clip `Reposo`: la yunta da vueltas |
| 2026-11-05 | `assets/models/vegetacion.glb` | Generado por `scripts/blender/vegetacion.py` en Blender 5.2 | Proyecto | Propia | Flora de Panamá de geometría propia: palma, guayacán, corotú, mangle, roble, ciprés, plátano, cafeto, caña, arbusto, roca, hierba y flor. Se mueve con el viento del juego; árbol Panamá, cuipo, indio desnudo y platanillo |
| 2026-11-05 | `assets/textures/suelo_pasto.png` | Generado por `scripts/blender/vegetacion.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/textures/suelo_tierra.png` | Generado por `scripts/blender/vegetacion.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/textures/suelo_camino.png` | Generado por `scripts/blender/vegetacion.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-09 | `data/panama.json` → `coast` y `regions[].polygons` | Natural Earth 1:10m Admin 0 – Countries y Admin 1 – States, Provinces (naturalearthdata.com, vía github.com/nvkelso/natural-earth-vector), extraído con `scripts/geografiaNaturalEarth.mjs` | Natural Earth (Tom Patterson, Nathaniel Vaughn Kelso y colaboradores) | Dominio público | Sustituye la costa 1:50m y los contornos de provincia a mano. Recortado al atlas y simplificado a 0,0018°. Panamá Oeste se separa por una línea aproximada en el Canal. Los GeoJSON originales no se guardan en el repo. Descarga autorizada por el creador el 2026-11-09 |
| 2026-11-09 | `data/relieve.json` | Terrain Tiles on AWS (registry.opendata.aws/terrain-tiles), teselas Terrarium de zoom 9, convertidas con `scripts/relieveTerrarium.py` a una rejilla de 0,01° | Mapzen/Tilezen y sus fuentes: SRTM y GMTED (USGS), ETOPO1 (NOAA) y otras listadas en github.com/tilezen/joerd/blob/master/docs/attribution.md | Datos abiertos con atribución (las fuentes de Panamá son de dominio público del Gobierno de EE. UU.) | Solo alturas sobre el mar, cuantizadas a un byte. Atribución: «Terrain Tiles: Mapzen; SRTM, GMTED2010 (USGS), ETOPO1 (NOAA)». Las teselas no se guardan en el repo. Descarga autorizada por el creador el 2026-11-09 |
| 2026-11-06 | `data/panama.json` → `coast` | Natural Earth 1:50m Admin 0 – Countries (naturalearthdata.com), extraído con `scripts/costaNaturalEarth.mjs` | Natural Earth (Tom Patterson, Nathaniel Vaughn Kelso y colaboradores) | Dominio público | Solo la costa de Panamá, Costa Rica y Colombia, recortada al atlas y simplificada a 0,004°. El GeoJSON original no se guarda en el repo |
| 2026-11-05 | `data/panama.json` | Contorno dibujado a mano para el juego | Proyecto | Propia | Hechos geográficos aproximados (longitud y latitud) y simplificados, sin copiar ningún mapa. Falta contrastar los nombres de las comarcas con sus comunidades |
| 2026-11-07 | `assets/models/zorro.glb` | Generado por `scripts/blender/mascotas.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: gorguera, mejillas, orejas, rostro, patas y garras; 732 triángulos, mismos rig y clips, sin archivos externos |
| 2026-11-07 | `assets/models/buho.glb` | Generado por `scripts/blender/mascotas.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: discos faciales, anteojos, libro, dedos y plumas escalonadas; 820 triángulos, mismos rig y clips, sin archivos externos |
| 2026-11-07 | `assets/models/tortuga.glb` | Generado por `scripts/blender/mascotas.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: placas, musgo, seta luminosa, rostro, patas y garras; 968 triángulos, mismos rig y clips, sin archivos externos |
| 2026-11-05 | `assets/models/fantasma.glb` | Generado por `scripts/blender/mascotas.py` en Blender 5.2, por MCP | Proyecto | Propia | Geometría, esqueleto y clips propios, sin archivos externos |
| 2026-11-05 | `assets/models/objetos.glb` | Generado por `scripts/blender/objetos.py` en Blender 5.2, por MCP | Proyecto | Propia | Recursos, talleres, Piedras Pintadas, Alzador y botín, sin archivos externos |
| 2026-11-05 | `assets/models/montura.glb` | Generado por `scripts/blender/objetos.py` en Blender 5.2, por MCP | Proyecto | Propia | Geometría, esqueleto y clips propios, sin archivos externos |
| 2026-11-05 | `assets/models/interiores.glb` | Generado por `scripts/blender/interiores.py` en Blender 5.2, por MCP | Proyecto | Propia | Casa, taller, salón y banco, sin archivos externos |
| 2026-11-05 | `assets/textures/patron_zigzag_tierra.png`, `assets/textures/patron_escalones_tierra.png`, `assets/textures/patron_rombos_dorado.png`, `assets/textures/patron_rombos_tierra.png`, `assets/textures/patron_anidados_dorado.png`, `assets/textures/patron_estrella_dorado.png` | Copiados de `arte/patrones/` por `scripts/blender/interiores.py` | Proyecto | Propia | Geometría propia: ver `docs/propuestas/PATRONES_GEOMETRICOS.md` |
| 2026-11-05 | `assets/models/lancha.glb` | Generado por `scripts/blender/lancha.py` en Blender 5.2 | Proyecto | Propia | Con clip `Reposo` |
| 2026-11-05 | `assets/textures/mar.png`, `assets/textures/mar_relieve.png` | Generados por `scripts/blender/mar.py` | Proyecto | Propia | Ondas calculadas, sin imágenes externas |
| 2026-11-05 | `assets/textures/tablas.png` | Generado por `scripts/blender/interiores.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/textures/yeso.png` | Generado por `scripts/blender/interiores.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/textures/madera.png` | Generado por `scripts/blender/interiores.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/models/mazmorra.glb` | Generado por `scripts/blender/mazmorra.py` en Blender 5.2, por MCP | Proyecto | Propia | Baldosa, muro, antorcha, escaleras y entrada de la cripta, sin archivos externos |
| 2026-11-05 | `assets/textures/muro.png` | Generado por `scripts/blender/mazmorra.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-05 | `assets/textures/baldosa.png` | Generado por `scripts/blender/mazmorra.py` | Proyecto | Propia | Ruido propio, sin imágenes externas |
| 2026-11-07 | `assets/models/bestia.glb` | Generado por `scripts/blender/enemigos.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: morro, orejas, colmillos, melena, cresta, garras y cola; 876 triángulos, mismo esqueleto y clips, sin archivos externos |
| 2026-11-07 | `assets/models/arquero.glb` | Generado por `scripts/blender/enemigos.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: capucha, hombreras, bandolera, carcaj, bolsa y vendas; 892 triángulos, mismo esqueleto y clips, sin archivos externos |
| 2026-11-07 | `assets/models/chaman.glb` | Generado por `scripts/blender/enemigos.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: rostro ritual, chal, cinturón, bolsas y amuletos; 988 triángulos, mismo esqueleto y clips, sin archivos externos |
| 2026-11-07 | `assets/models/diablillo.glb` | Generado por `scripts/blender/enemigos.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original: hocico, cejas, vientre, faldellín, garras, alas articuladas y cola; 860 triángulos, mismo esqueleto y clips, sin archivos externos |
| 2026-11-07 | `assets/models/personaje.glb` | Generado por `scripts/blender/personaje.py` en Blender 5.2 | FrankmanGames | Propia del proyecto | Segundo pase original de rostro, pelo, manos, botas y 10 capas opcionales de vestuario/equipo; 15 piezas, 2 060 triángulos, rig y 16 clips propios, sin archivos externos |
| 2026-11-05 | `assets/models/centinela.glb` | Generado por `scripts/blender/centinela.py` (con `scripts/blender/fg_figura.py`) en Blender 5.2 | Proyecto; diseño de la ficha «Centinela del Istmo» del creador | Propia | Geometría, esqueleto y siete clips propios; texturas incrustadas de `assets/textures/personajes/` (ver su tabla) |
| 2026-11-04 | `assets/models/casa.glb` | Generado por `scripts/blender/casa.py` en Blender 5.2 | Proyecto | Propia | Geometría y puerta animada propias, sin archivos externos |
| 2026-11-04 | `assets/models/casa_dorada.glb` | Generado por `scripts/blender/casa.py` en Blender 5.2 | Proyecto | Propia | Variante de la casa, sin archivos externos |
| 2026-11-23 | `assets/models/casa_creador.glb`, `arte/blender/casa_creador.blend`, `scripts/blender/casa_creador.py`, `scripts/blender/validar_casa_creador.py` | Casa del creador (CLA-CASA1) modelada desde cero en Blender 5.2 con geometría y texturas propias pintadas por código (repello, teja, machimbre, baldosa, concreto): 6,30 × 12 m, techo a dos aguas con vigas vistas, portal con columna, rejas negras con detalle rojo, puerta de reja articulada (clips Abrir y Cerrar) y losa de estacionamiento. Medidas tomadas de los planos y fotos de fachada del creador, usados sólo como referencia de trabajo y no incluidos | Claude (coordinador), por encargo del creador | Propia del proyecto | `PROPUESTA`: entra al juego sólo tras revisión del creador. Sin datos personales; láminas en `work/claude-casa1/` |
| 2026-11-23 | `assets/models/casa_creador.glb` (rehecho), `assets/models/casa_creador_espejo.glb`, `assets/models/casa_creador_interior.glb`, `assets/models/casa_creador_espejo_interior.glb`, `data/casa_creador_planta.json`, `data/urbanizacion.json` | Casa del creador rehecha (CLA-CASA2) desde la planta medida de sus planos: 6,50 × 12 m, 3 recámaras, 2 baños con su ventana alta, cocina, sala-comedor y portal; puerta de reja con el dibujo de la foto del creador, geometría propia; versión espejada (x → ancho − x) e interiores caminables sin techo con muebles propios (PROPUESTA). Geometría y texturas propias pintadas por código; planos y fotos sólo como referencia de trabajo, no incluidos | Claude (coordinador), por encargo del creador | Propia del proyecto | `PROPUESTA`: entra al juego sólo tras revisión del creador. Sin datos personales ni de ubicación; capturas en `work/claude-casa2/` |
| 2026-11-04 | `assets/models/farola.glb` | Generado por `scripts/blender/mapa.py` en Blender 5.2 | Proyecto | Propia | Geometría y farol que se mece, propios, sin archivos externos |
| 2026-11-04 | `assets/models/pozo.glb` | Generado por `scripts/blender/mapa.py` en Blender 5.2 | Proyecto | Propia | Geometría y cubo que se mece, propios, sin archivos externos |
| 2026-11-04 | `assets/models/cofre.glb` | Generado por `scripts/blender/cofre.py` en Blender 5.2 | Proyecto | Propia | Geometría, materiales y clips `Abrir` y `Cerrar` del script, sin archivos externos |
| 2026-11-04 | `assets/models/castillo.glb` | Generado por `scripts/blender/castillo.py` en Blender 5.2 | Proyecto | Propia | Geometría y materiales del script, sin archivos externos |
| 2026-11-04 | `arte/patrones/` (36 PNG, 36 SVG y catálogo) | Calculados por `src/art/patterns.ts` con `npm run patterns` | Proyecto | Propia | Geometría original inspirada en técnicas panameñas, sin copiar piezas: ver `docs/propuestas/PATRONES_GEOMETRICOS.md` |
| 2026-11-04 | `assets/models/estandarte.glb`, `assets/models/estandarte_castillo.glb` | Generados por `scripts/blender/estandarte.py` en Blender 5.2 | Proyecto | Propia | Con clip `Reposo` y patrones de `arte/patrones/` |
| 2026-10-28 | (geometría del Slice 01) | Generada por código | Proyecto | Propia | Formas grises sin assets externos |
| 2026-10-28 | `@babylonjs/core` 7.54.3 | npm | Babylon.js contributors | Apache-2.0 | Render de evaluación (`PEND-TECH-001`), sólo primitivas |
| 2026-10-28 | `vite` 5.4.21 | npm | Evan You y colaboradores | MIT | Servidor de desarrollo y empaquetado (dev) |
| 2026-10-28 | `typescript` 5.9.3 | npm | Microsoft | Apache-2.0 | Compilador (dev) |
| 2026-10-28 | `vitest` 2.1.9 | npm | Vitest contributors | MIT | Tests de lógica pura (dev) |
| 2026-10-29 | `electron` 33.2.1 | npm | OpenJS Foundation y colaboradores | MIT (Chromium y dependencias: ver `LICENSES.chromium.html` en el paquete) | Contenedor de escritorio Windows |
| 2026-10-29 | `electron-builder` 25.1.8 | npm | electron-userland | MIT | Empaquetado portable (dev); descarga NSIS 3.0.4.1 (zlib/libpng) al empaquetar |
| 2026-10-29 | `esbuild` 0.21.5 | npm | Evan Wallace | MIT | Compila el proceso principal (dev) |
| 2026-10-29 | `@types/node` 20 | npm | DefinitelyTyped | MIT | Tipos del proceso principal (dev) |
| 2026-10-29 | Iconos de la interfaz (`src/ui/menus/icons.ts`) | Generados por código (SVG en línea) | Proyecto | Propia | Provisionales; sin assets externos ni fuentes descargadas |
| 2026-10-31 | Iconos de objeto por tipo (`src/ui/menus/itemIcons.ts`) y piezas 3D de armas y escudos (`heroModel.ts`) | Generados por código (SVG en línea y primitivas de Babylon) | Proyecto | Propia | Rama `equipo-objetos`; sin assets externos |
| 2026-12-24 | Diseños de vida y recurso e iconos de cifras (`src/ui/menus/vitals.ts`, `src/ui/styles/vitales.css`) | Generados por código (SVG en línea y CSS) | Proyecto | Propia | Tambor, totuma, aros y mola dibujados desde cero; sin assets externos |
| 2026-11-20 | Iconos de la creación de personaje: sexo, peinados, cejas y silueta de reserva (`src/ui/menus/screens/creation.ts`) | Generados por código (SVG en línea) | Proyecto | Propia | Sin assets externos |
| 2026-10-31 | `assets/quaternius/ual1/UAL1_Standard.glb` | [Universal Animation Library (Standard), descarga oficial](https://quaternius.itch.io/universal-animation-library) · SHA-256 del ZIP `cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724` | Quaternius | CC0-1.0 | GLB sin root motion; locomoción, combate, magia, impacto y muerte. Archivo de 7.3 MiB, sin texturas enormes. |
| 2026-10-31 | `assets/quaternius/ual1/LICENSE.txt` | Incluida en el ZIP oficial anterior | Quaternius | CC0-1.0 | Copia local de la licencia del paquete. |
| 2026-10-29 | `playwright` (preinstalado en la máquina de la nube, no es dependencia) | — | Microsoft | Apache-2.0 | Sólo para `scripts/capturasMenus.cjs` (capturas headless) |
| 2026-10-29 | `@babylonjs/loaders` 7.54.3 | npm | Babylon.js contributors | Apache-2.0 | Cargador glTF/GLB (Slice 02) |
| 2026-10-29 | `@babylonjs/materials` 7.54.3 | npm | Babylon.js contributors | Apache-2.0 | `TerrainMaterial` (splatmap) del Slice 02 |
| 2026-12-13 | `@babylonjs/core`, `@babylonjs/loaders` y `@babylonjs/materials` 9.39.0 | npm | Babylon.js contributors | Apache-2.0 | ENG-01: subida desde 7.54.3, autorizada por el creador el 2026-12-13. Sustituye a las tres filas de 7.54.3, que se conservan como historial |
| 2026-10-30 | Partículas de lluvia y nieve (`src/render/weatherView.ts`) | Texturas dibujadas por código (DynamicTexture) | Proyecto | Propia | Sin assets externos; las Piedras Pintadas siguen siendo geometría por código |
| 2026-10-30 | `ws` 8.18.0 | npm | Einar Otto Stangvik y colaboradores | MIT | Servidor y cliente WebSocket de la prueba de concepto online (`server/`, dev); sólo en 127.0.0.1 |
| 2026-10-30 | `@types/ws` 8.5.13 | npm | DefinitelyTyped | MIT | Tipos de `ws` (dev) |
| 2026-10-31; pase 2026-11-09; pase 2026-11-18; pase 2026-12-13 | Efectos `src/audio/sfx/generated_original/*.wav` (27: impactos, lanzamientos elementales, curación, seis barridos de arma, aire, agua y rayo canónico; lista exacta comprobada por `tests/audio.test.ts`) | Sintetizados por código con `scripts/generateSfx.mjs` (osciladores, ruido con semilla fija, filtros biquad, eliminación de DC y saturación suave; determinista) | Proyecto | Propia | PCM 16 bits mono 44 100 Hz con bloque LIST/INFO (`ISFT = FrankmanGames scripts/generateSfx.mjs`). El pase de 2026-11-09 añade muestras propias para cada barrido, esquiva, preparación física e impacto de escarcha. El pase de 2026-11-18 añade aire (ráfaga filtrada con barrido), agua (burbuja y chapoteo) y los ids canónicos `cast_lightning`/`impact_lightning` (storm queda como respaldo). `sfxElement` ya no traduce lightning→storm. El pase de 2026-12-13 (AUD-PUL-01, aprobado por el creador como primera versión) rehace por capas los diez más oídos (barridos, golpes, crítico, esquiva, lanzamiento físico y curación), añade a todos una sala propia de tipo Schroeder escrita en el script y los iguala a −13 LUFS. Se incrustan en el build como data URL. Respaldo: recetas de `data/audio/sfx.json` |
| 2026-12-28 | Efectos `src/audio/sfx/generated_original/crit_cascabel_01.wav`, `crit_tambor_01.wav`, `crit_vidrio_01.wav`, `crit_machete_01.wav`, `crit_trueno_01.wav` y `crit_monedas_01.wav` (DANO-02: seis timbres más del crítico, a elegir en Opciones › Sonido) | Sintetizados por código con `scripts/generateSfx.mjs` (golpes afinados, ruido filtrado con semilla fija) | Proyecto | Propia | PCM 16 bits mono 44 100 Hz con bloque LIST/INFO. Sin muestras de nadie. Con estos, la carpeta tiene 37 WAV |
| 2026-12-24 | Efectos `src/audio/sfx/generated_original/crit_trinin_{campanas,voz,marimba,acordeon}_01.wav` (CRIT-SON-01: cuatro timbres del «¡trininín!» del crítico, a elegir por el creador) | Sintetizados por código con `scripts/generateSfx.mjs` (parciales de campana y marimba, sierras desafinadas, voz por formantes con pulso de garganta; semilla fija) | Proyecto | Propia | PCM 16 bits mono 44 100 Hz con bloque LIST/INFO. Sin muestras ni voces de nadie. Con estos, la carpeta tiene 31 WAV |
| 2026-12-13 | Pasos `src/audio/sfx/pasos/footstep_{grass,path,sand,wood,stone,water}_0{1..6}.wav` (36) | Sintetizados por código con `scripts/audio/render_pasos.py` (ruido con semilla fija, senos, síntesis modal y filtros; determinista). Sin muestras ajenas | Proyecto | Propia | AUD-PUL-01, aprobado por el creador el 2026-12-13 como primera versión («aun suenan sinteticos pero como primeras versiones me parecen bien para integrarlos»). Seis superficies con seis variaciones, elegidas por `src/audio/surface.ts`. PCM 16 bits mono 44 100 Hz con LIST/INFO (`ISFT = FrankmanGames scripts/audio/render_pasos.py`). Respaldo: recetas `footstep_<superficie>` de `data/audio/sfx.json` |
| 2026-12-05 | `src/audio/sfx/avisos/aviso_te_vieron.wav`, `src/audio/sfx/avisos/aviso_golpe.wav`, `src/audio/sfx/avisos/aviso_hechizo.wav` | Diseño de sonido propio con instrumentos grabados: `work/claude-audamb01/avisos_v5.py` (T03, G01, H03) y `work/claude-audamb01/exportar_avisos.py`. Instrumentos de VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE) renderizados con sfizz 1.2.3 (BSD-2). Capas grabadas de Freesound, todas CC0 1.0: «Sword Unsheathe» de SecureSubset (freesound.org/people/SecureSubset/sounds/788532/) y «Rest Stop Metal Pole» de yfjesse (freesound.org/people/yfjesse/sounds/734237/) en el golpe; «E flat Tibetan singing bowl struck» de mttvn (freesound.org/people/mttvn/sounds/535950/) en el hechizo. Recortadas, afinadas, ecualizadas y mezcladas; sala propia | FrankmanGames + Claude | Propia del proyecto (fuentes CC0) | Avisos de combate elegidos por el creador el 2026-12-05 («ahora si usa T03, g01 y H03»): «te vieron» (redoble y tambores, 1,55 s), «golpe viene» (espada pesada, 0,74 s) y «hechizo viene» (cuenco y marimba, 1,09 s). PCM 16 bits mono 44 100 Hz a unos −14/−16 LUFS. Se incrustan en el build como data URL; respaldo: recetas `alerted`, `telegraph` y `telegraph_spell` de `data/audio/sfx.json`. Manifiesto de fuentes en `work/claude-audamb01/avisos_v5/FUENTES_EXPORTADAS.json` |
| 2027-01-01 | `src/audio/sfx/avisos/aviso_te_vieron.wav`, `src/audio/sfx/avisos/aviso_te_vieron_02.wav`, `src/audio/sfx/avisos/aviso_te_vieron_03.wav`, `src/audio/sfx/avisos/aviso_te_vieron_04.wav`, `src/audio/sfx/avisos/aviso_golpe.wav`, `src/audio/sfx/avisos/aviso_golpe_02.wav`, `src/audio/sfx/avisos/aviso_golpe_03.wav`, `src/audio/sfx/avisos/aviso_golpe_04.wav`, `src/audio/sfx/avisos/aviso_hechizo.wav`, `src/audio/sfx/avisos/aviso_hechizo_02.wav`, `src/audio/sfx/avisos/aviso_hechizo_03.wav`, `src/audio/sfx/avisos/aviso_hechizo_04.wav`, `src/audio/sfx/avisos/golpe_acierta_01.wav`, `src/audio/sfx/avisos/golpe_acierta_02.wav`, `src/audio/sfx/avisos/golpe_acierta_03.wav`, `src/audio/sfx/avisos/golpe_acierta_04.wav` | Diseño de sonido propio por capas: `work/claude-aud-avisos2/hacer.py`, `taller.py` y `exporta.py`. Grabaciones de Freesound, todas CC0 1.0: «Apple Hits» de Sheyvan (freesound.org/people/Sheyvan/sounds/470122/); «Punch Land Medium 2» de CJspellsfish (freesound.org/people/CJspellsfish/sounds/686320/); «ball hit» de stuniverso (freesound.org/people/stuniverso/sounds/761558/); «Three Low Metal Clangs with Reverb» de Danjocross (freesound.org/people/Danjocross/sounds/507469/); «Machetes sliding 1» de bellick (freesound.org/people/bellick/sounds/151467/); «Sword Unsheathe» de SecureSubset (freesound.org/people/SecureSubset/sounds/788532/); «Swooshes, swish, small, variations, stick» de Oldome (freesound.org/people/Oldome/sounds/855286/); «MAGShim_Reverse, Shimmering, Sweeping, Slow_14» de JW_Audio (freesound.org/people/JW_Audio/sounds/831805/); «E flat Tibetan singing bowl struck» de mttvn (freesound.org/people/mttvn/sounds/535950/); «Glass Marbles Dropping into Singing Bowl» de Solar01 (freesound.org/people/Solar01/sounds/661617/); «Riser Hit sfx 119» de AudioPapkin (freesound.org/people/AudioPapkin/sounds/822419/). Bombo, conga, tumba y gong de VS Chamber Orchestra 2 Community Edition (CC0 1.0, github.com/sgossner/VSCO-2-CE). Recortadas, afinadas, filtradas, comprimidas y mezcladas; refuerzo grave por código; salas propias | FrankmanGames + Claude | Propia del proyecto (fuentes CC0) | Sustituyen a los tres avisos del 2026-12-05 (mismos nombres de archivo para la primera toma) y al golpe físico. Elegidos por el creador el 2027-01-01 («Me gusta» en los cuatro). Cuatro tomas de cada uno, que se alternan. PCM 16 bits estéreo 44 100 Hz; respaldo: recetas `alerted`, `telegraph`, `telegraph_spell` e `impact_physical` de `data/audio/sfx.json` |
| 2027-01-01 | `src/audio/sfx/avisos/monedas_01.wav`, `src/audio/sfx/avisos/monedas_02.wav`, `src/audio/sfx/avisos/monedas_03.wav`, `src/audio/sfx/avisos/monedas_04.wav` | Diseño de sonido propio: `work/claude-aud-avisos2/monedas2.py` y `taller.py`. Golpes de dos grabaciones de Freesound, ambas CC0 1.0: «Coin sounds, spinning, clinking, money, 10.flac» de TRP (freesound.org/people/TRP/sounds/576356/) y «coin(s) spin drop.wav» de Yuval (freesound.org/people/Yuval/sounds/197214/), a partir de las vistas previas MP3 públicas. El timbre que queda sonando se genera por código con las notas medidas en la primera. Recortadas, afinadas, filtradas, comprimidas y mezcladas; sala propia | FrankmanGames + Claude | Propia del proyecto (fuentes CC0) | Sonido de monedas al recoger oro («dos monedas»), elegido por el creador el 2027-01-01 entre tres versiones. Cuatro tomas que se alternan. PCM 16 bits estéreo 44 100 Hz; respaldo: receta `coins` de `data/audio/sfx.json` |
| 2026-12-30 | `assets/audio/voces/heroes/` y `assets/audio/voces/enemigos/` (695 archivos; inventario literal antes de «texturas-personajes») | Voces de esfuerzo, daño y caída (AUD-VOZ-01): `work/claude-aud-voces/reparto.py`, `reparto3.py` y `ajustes4.py`, exportadas con `exporta.py`. Unas son síntesis propia (voz por formantes, modos, ruido filtrado) y otras parten de grabaciones de Freesound, todas CC0 1.0, recortadas, afinadas y mezcladas: «Animal - Dog, Retriever (Teen)» de colinpoh (freesound.org/people/colinpoh/sounds/146343); «Dog's Yelping 7» de unfa (freesound.org/people/unfa/sounds/160478); «Small Dog Cry» de haulaway (freesound.org/people/haulaway/sounds/735365); «Goblin Growl» de qubodup (freesound.org/people/qubodup/sounds/442817); «Goblin Snarl» de qubodup (freesound.org/people/qubodup/sounds/442815); «coyote barks and howls» de dkaufman (freesound.org/people/dkaufman/sounds/256533); «Chihuahua Puppy Whine» de AustinXYZ (freesound.org/people/AustinXYZ/sounds/350593); «Dog Bark1.wav» de MisterTood (freesound.org/people/MisterTood/sounds/9031); «Angry tiger.wav» de schots (freesound.org/people/schots/sounds/439280); «Tiger Roar» de lauramellis (freesound.org/people/lauramellis/sounds/263115); «Tiger.mp3» de Bidone (freesound.org/people/Bidone/sounds/67357); «Tiger roar female» de eZZin (freesound.org/people/eZZin/sounds/811790); «Angry Pig Oinking» de Jofae (freesound.org/people/Jofae/sounds/352698); «Pig in slop squealing» de mrmunk (freesound.org/people/mrmunk/sounds/344972); «Pig - Multiple Snorts 4 - 96kHz.wav» de JarredGibb (freesound.org/people/JarredGibb/sounds/233181); «Pig - Grunt and Squeal 2 - 96kHz.wav» de JarredGibb (freesound.org/people/JarredGibb/sounds/233175); «Pig - Grunt and Squeal 4 - 96kHz.wav» de JarredGibb (freesound.org/people/JarredGibb/sounds/233177); «Pig - Grunt and Squeal 3 - 96kHz.wav» de JarredGibb (freesound.org/people/JarredGibb/sounds/233176); «Goblin Cackle.wav» de spookymodem (freesound.org/people/spookymodem/sounds/202096); «grunt.wav» de Reitanna (freesound.org/people/Reitanna/sounds/242623); «Imp Laugh» de scorpion67890 (freesound.org/people/scorpion67890/sounds/205751); «Goblin Scream.wav» de spookymodem (freesound.org/people/spookymodem/sounds/202100); «Goblin Death.wav» de spookymodem (freesound.org/people/spookymodem/sounds/249813); «oof - qdo.wav» de qdo (freesound.org/people/qdo/sounds/528732); «R21-15-Female Fighting Grunts.wav» de craigsmith (freesound.org/people/craigsmith/sounds/482814); «human grunts 3» de Halgrimm (freesound.org/people/Halgrimm/sounds/218895); «Big Character Grunts» de IENBA (freesound.org/people/IENBA/sounds/770124); «Goblin Scream» de qubodup (freesound.org/people/qubodup/sounds/442816); «Witch's Laugh.wav» de NikoMyth (freesound.org/people/NikoMyth/sounds/348142); «witch (laughing).wav» de ZyryTSounds (freesound.org/people/ZyryTSounds/sounds/237984); «Female Grunts Breaths Struggle» de petebuchwald (freesound.org/people/petebuchwald/sounds/724211); «Male Grunts» de Kodack (freesound.org/people/Kodack/sounds/256603); «GRUNT 2.wav» de vmgraw (freesound.org/people/vmgraw/sounds/257709); «Voice_AdultMale_PainGrunts_09.wav» de MrFossy (freesound.org/people/MrFossy/sounds/547209); «female grunts breaths» de martian (freesound.org/people/martian/sounds/218908); «GRUNT 1.wav» de vmgraw (freesound.org/people/vmgraw/sounds/257710); «EffortNoise.wav» de Keskaowl (freesound.org/people/Keskaowl/sounds/507730); «GruntF.ogg» de egomassive (freesound.org/people/egomassive/sounds/536750); «Voice_Male_Attack_Mono.wav» de Nox_Sound (freesound.org/people/Nox_Sound/sounds/474651); «Alligator Growls 02.wav» de D.jones (freesound.org/people/D.jones/sounds/527844); «monkey angry» de riippumattog (freesound.org/people/riippumattog/sounds/833439); «male_hurt9.ogg» de micahlg (freesound.org/people/micahlg/sounds/413186); «Male Death Sound» de Blankened (freesound.org/people/Blankened/sounds/554443) | FrankmanGames + Claude; autores de las grabaciones, en el origen | Propia del proyecto; grabaciones CC0 1.0 | Elegidas por el creador el 2026-12-29 y el 2026-12-30. Ogg/Opus mono 48 kHz. Sin voces ni sonidos de otros juegos |
| 2026-10-31 | `src/audio/music/` | — | — | — | **Excluida** del repositorio (`.gitignore`): contenía música del juego FATE original. Nada del código la carga |
| 2026-10-31 | `src/audio/music/` (rama `guardado-presets`) | Archivos locales del creador, en su equipo | — | — | Sigue **excluida** (`.gitignore`). A petición del creador, `src/audio/localMusic.ts` la puede reproducir **sólo con `npm run dev`** (Vite la sirve desde el disco del creador) si existe `src/audio/music/local.json`; el módulo se importa tras `import.meta.env.DEV` y el build no lo incluye (comprobado con `grep` en `dist/`). Ninguna canción entra en el repositorio ni en el ejecutable |
| 2026-11-02 | Alzadores en src/render/resurrectorView.ts | Cilindros y anillos generados por codigo | Proyecto | Propia | Sin modelos, texturas ni assets externos |
| 2026-11-02 | Banco del Cruce (`src/scenes/bankScene.ts`) | Primitivas generadas por código | Proyecto | Propia | Edificio, interior, empleado y cofre originales; sin modelos ni texturas externos |

## Geometría de la interfaz (2026-11-04)

Motivos de `src/ui/styles/ventanas.css` (`--geo-mola`, `--geo-chaquira`): SVG escritos a mano para este juego, autor FrankmanGames. Inspirados en el lenguaje geométrico de las molas gunas y las chaquiras ngäbe de Panamá; no reproducen ninguna pieza concreta. Sin recursos externos.

<!-- Inventario literal de las voces de AUD-VOZ-01:
assets/audio/voces/enemigos/alpha_wolf_0/ataca_0.ogg
assets/audio/voces/enemigos/alpha_wolf_0/ataca_1.ogg
assets/audio/voces/enemigos/alpha_wolf_0/cae_0.ogg
assets/audio/voces/enemigos/alpha_wolf_0/dano_0.ogg
assets/audio/voces/enemigos/alpha_wolf_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_bus_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_bus_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_bus_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_bus_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_bus_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_driver_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_driver_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_driver_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_driver_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_driver_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_pavo_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_pavo_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_pavo_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_pavo_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_pavo_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_soul_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_soul_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_soul_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_soul_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_soul_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_soul_1/ataca_0.ogg
assets/audio/voces/enemigos/ancon_soul_1/ataca_1.ogg
assets/audio/voces/enemigos/ancon_soul_1/cae_0.ogg
assets/audio/voces/enemigos/ancon_soul_1/dano_0.ogg
assets/audio/voces/enemigos/ancon_soul_1/dano_1.ogg
assets/audio/voces/enemigos/ancon_titi_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_titi_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_titi_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_titi_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_titi_0/dano_1.ogg
assets/audio/voces/enemigos/ancon_tulivieja_0/ataca_0.ogg
assets/audio/voces/enemigos/ancon_tulivieja_0/ataca_1.ogg
assets/audio/voces/enemigos/ancon_tulivieja_0/cae_0.ogg
assets/audio/voces/enemigos/ancon_tulivieja_0/dano_0.ogg
assets/audio/voces/enemigos/ancon_tulivieja_0/dano_1.ogg
assets/audio/voces/enemigos/ash_alpha_0/ataca_0.ogg
assets/audio/voces/enemigos/ash_alpha_0/ataca_1.ogg
assets/audio/voces/enemigos/ash_alpha_0/cae_0.ogg
assets/audio/voces/enemigos/ash_alpha_0/dano_0.ogg
assets/audio/voces/enemigos/ash_alpha_0/dano_1.ogg
assets/audio/voces/enemigos/baru_elder_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_elder_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_elder_0/cae_0.ogg
assets/audio/voces/enemigos/baru_elder_0/dano_0.ogg
assets/audio/voces/enemigos/baru_elder_0/dano_1.ogg
assets/audio/voces/enemigos/baru_ember_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_ember_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_ember_0/cae_0.ogg
assets/audio/voces/enemigos/baru_ember_0/dano_0.ogg
assets/audio/voces/enemigos/baru_ember_0/dano_1.ogg
assets/audio/voces/enemigos/baru_jaguar_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_jaguar_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_jaguar_0/cae_0.ogg
assets/audio/voces/enemigos/baru_jaguar_0/dano_0.ogg
assets/audio/voces/enemigos/baru_jaguar_0/dano_1.ogg
assets/audio/voces/enemigos/baru_lookout_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_lookout_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_lookout_0/cae_0.ogg
assets/audio/voces/enemigos/baru_lookout_0/dano_0.ogg
assets/audio/voces/enemigos/baru_lookout_0/dano_1.ogg
assets/audio/voces/enemigos/baru_lookout_1/ataca_0.ogg
assets/audio/voces/enemigos/baru_lookout_1/ataca_1.ogg
assets/audio/voces/enemigos/baru_lookout_1/cae_0.ogg
assets/audio/voces/enemigos/baru_lookout_1/dano_0.ogg
assets/audio/voces/enemigos/baru_lookout_1/dano_1.ogg
assets/audio/voces/enemigos/baru_sorcerer_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_sorcerer_0/cae_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_0/dano_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_0/dano_1.ogg
assets/audio/voces/enemigos/baru_sorcerer_1/ataca_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_1/ataca_1.ogg
assets/audio/voces/enemigos/baru_sorcerer_1/cae_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_1/dano_0.ogg
assets/audio/voces/enemigos/baru_sorcerer_1/dano_1.ogg
assets/audio/voces/enemigos/baru_yeti_0/ataca_0.ogg
assets/audio/voces/enemigos/baru_yeti_0/ataca_1.ogg
assets/audio/voces/enemigos/baru_yeti_0/cae_0.ogg
assets/audio/voces/enemigos/baru_yeti_0/dano_0.ogg
assets/audio/voces/enemigos/baru_yeti_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_captain_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_captain_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_captain_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_captain_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_captain_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_drowned_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_drowned_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_drowned_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_drowned_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_drowned_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_drowned_1/ataca_0.ogg
assets/audio/voces/enemigos/bocas_drowned_1/ataca_1.ogg
assets/audio/voces/enemigos/bocas_drowned_1/cae_0.ogg
assets/audio/voces/enemigos/bocas_drowned_1/dano_0.ogg
assets/audio/voces/enemigos/bocas_drowned_1/dano_1.ogg
assets/audio/voces/enemigos/bocas_frog_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_frog_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_frog_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_frog_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_frog_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_jelly_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_jelly_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_jelly_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_jelly_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_jelly_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_pirate_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_pirate_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_pirate_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_pirate_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_pirate_0/dano_1.ogg
assets/audio/voces/enemigos/bocas_pirate_1/ataca_0.ogg
assets/audio/voces/enemigos/bocas_pirate_1/ataca_1.ogg
assets/audio/voces/enemigos/bocas_pirate_1/cae_0.ogg
assets/audio/voces/enemigos/bocas_pirate_1/dano_0.ogg
assets/audio/voces/enemigos/bocas_pirate_1/dano_1.ogg
assets/audio/voces/enemigos/bocas_siren_0/ataca_0.ogg
assets/audio/voces/enemigos/bocas_siren_0/ataca_1.ogg
assets/audio/voces/enemigos/bocas_siren_0/cae_0.ogg
assets/audio/voces/enemigos/bocas_siren_0/dano_0.ogg
assets/audio/voces/enemigos/bocas_siren_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_drizzle_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_drizzle_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_drizzle_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_drizzle_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_drizzle_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_foreman_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_foreman_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_foreman_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_foreman_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_foreman_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_owl_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_owl_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_owl_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_owl_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_owl_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_picker_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_picker_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_picker_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_picker_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_picker_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_picker_1/ataca_0.ogg
assets/audio/voces/enemigos/boquete_picker_1/ataca_1.ogg
assets/audio/voces/enemigos/boquete_picker_1/cae_0.ogg
assets/audio/voces/enemigos/boquete_picker_1/dano_0.ogg
assets/audio/voces/enemigos/boquete_picker_1/dano_1.ogg
assets/audio/voces/enemigos/boquete_quetzal_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_quetzal_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_quetzal_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_quetzal_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_quetzal_0/dano_1.ogg
assets/audio/voces/enemigos/boquete_witch_0/ataca_0.ogg
assets/audio/voces/enemigos/boquete_witch_0/ataca_1.ogg
assets/audio/voces/enemigos/boquete_witch_0/cae_0.ogg
assets/audio/voces/enemigos/boquete_witch_0/dano_0.ogg
assets/audio/voces/enemigos/boquete_witch_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_boar_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_boar_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_boar_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_boar_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_boar_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_farmer_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_farmer_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_farmer_1/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_1/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_farmer_1/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_1/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_farmer_1/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_peccary_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_peccary_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_peccary_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_peccary_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_peccary_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_shaman_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_shaman_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_shaman_1/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_1/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_shaman_1/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_1/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_shaman_1/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_wisp_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_wisp_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_wisp_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_wisp_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_wisp_0/dano_1.ogg
assets/audio/voces/enemigos/cerropunta_wraith_0/ataca_0.ogg
assets/audio/voces/enemigos/cerropunta_wraith_0/ataca_1.ogg
assets/audio/voces/enemigos/cerropunta_wraith_0/cae_0.ogg
assets/audio/voces/enemigos/cerropunta_wraith_0/dano_0.ogg
assets/audio/voces/enemigos/cerropunta_wraith_0/dano_1.ogg
assets/audio/voces/enemigos/chame_caiman_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_caiman_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_caiman_0/cae_0.ogg
assets/audio/voces/enemigos/chame_caiman_0/dano_0.ogg
assets/audio/voces/enemigos/chame_caiman_0/dano_1.ogg
assets/audio/voces/enemigos/chame_chitra_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_chitra_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_chitra_0/cae_0.ogg
assets/audio/voces/enemigos/chame_chitra_0/dano_0.ogg
assets/audio/voces/enemigos/chame_chitra_0/dano_1.ogg
assets/audio/voces/enemigos/chame_crab_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_crab_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_crab_0/cae_0.ogg
assets/audio/voces/enemigos/chame_crab_0/dano_0.ogg
assets/audio/voces/enemigos/chame_crab_0/dano_1.ogg
assets/audio/voces/enemigos/chame_grandcrab_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_grandcrab_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_grandcrab_0/cae_0.ogg
assets/audio/voces/enemigos/chame_grandcrab_0/dano_0.ogg
assets/audio/voces/enemigos/chame_grandcrab_0/dano_1.ogg
assets/audio/voces/enemigos/chame_heron_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_heron_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_heron_0/cae_0.ogg
assets/audio/voces/enemigos/chame_heron_0/dano_0.ogg
assets/audio/voces/enemigos/chame_heron_0/dano_1.ogg
assets/audio/voces/enemigos/chame_witch_0/ataca_0.ogg
assets/audio/voces/enemigos/chame_witch_0/ataca_1.ogg
assets/audio/voces/enemigos/chame_witch_0/cae_0.ogg
assets/audio/voces/enemigos/chame_witch_0/dano_0.ogg
assets/audio/voces/enemigos/chame_witch_0/dano_1.ogg
assets/audio/voces/enemigos/cripta_bruto_0/ataca_0.ogg
assets/audio/voces/enemigos/cripta_bruto_0/ataca_1.ogg
assets/audio/voces/enemigos/cripta_bruto_0/cae_0.ogg
assets/audio/voces/enemigos/cripta_bruto_0/dano_0.ogg
assets/audio/voces/enemigos/cripta_bruto_0/dano_1.ogg
assets/audio/voces/enemigos/cripta_guardian_0/ataca_0.ogg
assets/audio/voces/enemigos/cripta_guardian_0/ataca_1.ogg
assets/audio/voces/enemigos/cripta_guardian_0/cae_0.ogg
assets/audio/voces/enemigos/cripta_guardian_0/dano_0.ogg
assets/audio/voces/enemigos/cripta_guardian_0/dano_1.ogg
assets/audio/voces/enemigos/cripta_rata_0/ataca_0.ogg
assets/audio/voces/enemigos/cripta_rata_0/ataca_1.ogg
assets/audio/voces/enemigos/cripta_rata_0/cae_0.ogg
assets/audio/voces/enemigos/cripta_rata_0/dano_0.ogg
assets/audio/voces/enemigos/cripta_rata_0/dano_1.ogg
assets/audio/voces/enemigos/crypt_warden_0/ataca_0.ogg
assets/audio/voces/enemigos/crypt_warden_0/ataca_1.ogg
assets/audio/voces/enemigos/crypt_warden_0/cae_0.ogg
assets/audio/voces/enemigos/crypt_warden_0/dano_0.ogg
assets/audio/voces/enemigos/crypt_warden_0/dano_1.ogg
assets/audio/voces/enemigos/darien_blowgun_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_blowgun_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_blowgun_0/cae_0.ogg
assets/audio/voces/enemigos/darien_blowgun_0/dano_0.ogg
assets/audio/voces/enemigos/darien_blowgun_0/dano_1.ogg
assets/audio/voces/enemigos/darien_blowgun_1/ataca_0.ogg
assets/audio/voces/enemigos/darien_blowgun_1/ataca_1.ogg
assets/audio/voces/enemigos/darien_blowgun_1/cae_0.ogg
assets/audio/voces/enemigos/darien_blowgun_1/dano_0.ogg
assets/audio/voces/enemigos/darien_blowgun_1/dano_1.ogg
assets/audio/voces/enemigos/darien_harpy_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_harpy_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_harpy_0/cae_0.ogg
assets/audio/voces/enemigos/darien_harpy_0/dano_0.ogg
assets/audio/voces/enemigos/darien_harpy_0/dano_1.ogg
assets/audio/voces/enemigos/darien_mosquito_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_mosquito_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_mosquito_0/cae_0.ogg
assets/audio/voces/enemigos/darien_mosquito_0/dano_0.ogg
assets/audio/voces/enemigos/darien_mosquito_0/dano_1.ogg
assets/audio/voces/enemigos/darien_neque_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_neque_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_neque_0/cae_0.ogg
assets/audio/voces/enemigos/darien_neque_0/dano_0.ogg
assets/audio/voces/enemigos/darien_neque_0/dano_1.ogg
assets/audio/voces/enemigos/darien_tapir_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_tapir_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_tapir_0/cae_0.ogg
assets/audio/voces/enemigos/darien_tapir_0/dano_0.ogg
assets/audio/voces/enemigos/darien_tapir_0/dano_1.ogg
assets/audio/voces/enemigos/darien_witch_0/ataca_0.ogg
assets/audio/voces/enemigos/darien_witch_0/ataca_1.ogg
assets/audio/voces/enemigos/darien_witch_0/cae_0.ogg
assets/audio/voces/enemigos/darien_witch_0/dano_0.ogg
assets/audio/voces/enemigos/darien_witch_0/dano_1.ogg
assets/audio/voces/enemigos/don_cascabelon_0/ataca_0.ogg
assets/audio/voces/enemigos/don_cascabelon_0/ataca_1.ogg
assets/audio/voces/enemigos/don_cascabelon_0/cae_0.ogg
assets/audio/voces/enemigos/don_cascabelon_0/dano_0.ogg
assets/audio/voces/enemigos/don_cascabelon_0/dano_1.ogg
assets/audio/voces/enemigos/espeja_nochebuena_0/ataca_0.ogg
assets/audio/voces/enemigos/espeja_nochebuena_0/ataca_1.ogg
assets/audio/voces/enemigos/espeja_nochebuena_0/cae_0.ogg
assets/audio/voces/enemigos/espeja_nochebuena_0/dano_0.ogg
assets/audio/voces/enemigos/espeja_nochebuena_0/dano_1.ogg
assets/audio/voces/enemigos/espejo_bailarin_0/ataca_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_0/ataca_1.ogg
assets/audio/voces/enemigos/espejo_bailarin_0/cae_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_0/dano_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_0/dano_1.ogg
assets/audio/voces/enemigos/espejo_bailarin_1/ataca_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_1/ataca_1.ogg
assets/audio/voces/enemigos/espejo_bailarin_1/cae_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_1/dano_0.ogg
assets/audio/voces/enemigos/espejo_bailarin_1/dano_1.ogg
assets/audio/voces/enemigos/espejo_cascabelero_0/ataca_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_0/ataca_1.ogg
assets/audio/voces/enemigos/espejo_cascabelero_0/cae_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_0/dano_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_0/dano_1.ogg
assets/audio/voces/enemigos/espejo_cascabelero_1/ataca_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_1/ataca_1.ogg
assets/audio/voces/enemigos/espejo_cascabelero_1/cae_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_1/dano_0.ogg
assets/audio/voces/enemigos/espejo_cascabelero_1/dano_1.ogg
assets/audio/voces/enemigos/espejo_llamador_0/ataca_0.ogg
assets/audio/voces/enemigos/espejo_llamador_0/ataca_1.ogg
assets/audio/voces/enemigos/espejo_llamador_0/cae_0.ogg
assets/audio/voces/enemigos/espejo_llamador_0/dano_0.ogg
assets/audio/voces/enemigos/espejo_llamador_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_archer_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_archer_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_archer_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_archer_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_archer_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_archer_1/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_archer_1/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_archer_1/cae_0.ogg
assets/audio/voces/enemigos/fortuna_archer_1/dano_0.ogg
assets/audio/voces/enemigos/fortuna_archer_1/dano_1.ogg
assets/audio/voces/enemigos/fortuna_coyote_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_coyote_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_coyote_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_coyote_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_coyote_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_flake_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_flake_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_flake_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_flake_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_flake_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_gale_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_gale_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_gale_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_gale_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_gale_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_shaman_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_shaman_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_0/dano_1.ogg
assets/audio/voces/enemigos/fortuna_shaman_1/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_1/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_shaman_1/cae_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_1/dano_0.ogg
assets/audio/voces/enemigos/fortuna_shaman_1/dano_1.ogg
assets/audio/voces/enemigos/fortuna_titan_0/ataca_0.ogg
assets/audio/voces/enemigos/fortuna_titan_0/ataca_1.ogg
assets/audio/voces/enemigos/fortuna_titan_0/cae_0.ogg
assets/audio/voces/enemigos/fortuna_titan_0/dano_0.ogg
assets/audio/voces/enemigos/fortuna_titan_0/dano_1.ogg
assets/audio/voces/enemigos/frio_guardian_0/ataca_0.ogg
assets/audio/voces/enemigos/frio_guardian_0/ataca_1.ogg
assets/audio/voces/enemigos/frio_guardian_0/cae_0.ogg
assets/audio/voces/enemigos/frio_guardian_0/dano_0.ogg
assets/audio/voces/enemigos/frio_guardian_0/dano_1.ogg
assets/audio/voces/enemigos/frio_soplon_0/ataca_0.ogg
assets/audio/voces/enemigos/frio_soplon_0/ataca_1.ogg
assets/audio/voces/enemigos/frio_soplon_0/cae_0.ogg
assets/audio/voces/enemigos/frio_soplon_0/dano_0.ogg
assets/audio/voces/enemigos/frio_soplon_0/dano_1.ogg
assets/audio/voces/enemigos/frio_tigrillo_0/ataca_0.ogg
assets/audio/voces/enemigos/frio_tigrillo_0/ataca_1.ogg
assets/audio/voces/enemigos/frio_tigrillo_0/cae_0.ogg
assets/audio/voces/enemigos/frio_tigrillo_0/dano_0.ogg
assets/audio/voces/enemigos/frio_tigrillo_0/dano_1.ogg
assets/audio/voces/enemigos/frio_zorro_0/ataca_0.ogg
assets/audio/voces/enemigos/frio_zorro_0/ataca_1.ogg
assets/audio/voces/enemigos/frio_zorro_0/cae_0.ogg
assets/audio/voces/enemigos/frio_zorro_0/dano_0.ogg
assets/audio/voces/enemigos/frio_zorro_0/dano_1.ogg
assets/audio/voces/enemigos/gallote_pelon_0/ataca_0.ogg
assets/audio/voces/enemigos/gallote_pelon_0/ataca_1.ogg
assets/audio/voces/enemigos/gallote_pelon_0/cae_0.ogg
assets/audio/voces/enemigos/gallote_pelon_0/dano_0.ogg
assets/audio/voces/enemigos/gallote_pelon_0/dano_1.ogg
assets/audio/voces/enemigos/gallote_rey_0/ataca_0.ogg
assets/audio/voces/enemigos/gallote_rey_0/ataca_1.ogg
assets/audio/voces/enemigos/gallote_rey_0/cae_0.ogg
assets/audio/voces/enemigos/gallote_rey_0/dano_0.ogg
assets/audio/voces/enemigos/gallote_rey_0/dano_1.ogg
assets/audio/voces/enemigos/goblin_veteran_0/ataca_0.ogg
assets/audio/voces/enemigos/goblin_veteran_0/ataca_1.ogg
assets/audio/voces/enemigos/goblin_veteran_0/cae_0.ogg
assets/audio/voces/enemigos/goblin_veteran_0/dano_0.ogg
assets/audio/voces/enemigos/goblin_veteran_0/dano_1.ogg
assets/audio/voces/enemigos/gran_pino_prendido_0/ataca_0.ogg
assets/audio/voces/enemigos/gran_pino_prendido_0/ataca_1.ogg
assets/audio/voces/enemigos/gran_pino_prendido_0/cae_0.ogg
assets/audio/voces/enemigos/gran_pino_prendido_0/dano_0.ogg
assets/audio/voces/enemigos/gran_pino_prendido_0/dano_1.ogg
assets/audio/voces/enemigos/grave_brute_0/ataca_0.ogg
assets/audio/voces/enemigos/grave_brute_0/ataca_1.ogg
assets/audio/voces/enemigos/grave_brute_0/cae_0.ogg
assets/audio/voces/enemigos/grave_brute_0/dano_0.ogg
assets/audio/voces/enemigos/grave_brute_0/dano_1.ogg
assets/audio/voces/enemigos/juguete_ovejita_0/ataca_0.ogg
assets/audio/voces/enemigos/juguete_ovejita_0/ataca_1.ogg
assets/audio/voces/enemigos/juguete_ovejita_0/cae_0.ogg
assets/audio/voces/enemigos/juguete_ovejita_0/dano_0.ogg
assets/audio/voces/enemigos/juguete_ovejita_0/dano_1.ogg
assets/audio/voces/enemigos/juguete_rey_0/ataca_0.ogg
assets/audio/voces/enemigos/juguete_rey_0/ataca_1.ogg
assets/audio/voces/enemigos/juguete_rey_0/cae_0.ogg
assets/audio/voces/enemigos/juguete_rey_0/dano_0.ogg
assets/audio/voces/enemigos/juguete_rey_0/dano_1.ogg
assets/audio/voces/enemigos/juguete_sapito_0/ataca_0.ogg
assets/audio/voces/enemigos/juguete_sapito_0/ataca_1.ogg
assets/audio/voces/enemigos/juguete_sapito_0/cae_0.ogg
assets/audio/voces/enemigos/juguete_sapito_0/dano_0.ogg
assets/audio/voces/enemigos/juguete_sapito_0/dano_1.ogg
assets/audio/voces/enemigos/juguete_soldadito_0/ataca_0.ogg
assets/audio/voces/enemigos/juguete_soldadito_0/ataca_1.ogg
assets/audio/voces/enemigos/juguete_soldadito_0/cae_0.ogg
assets/audio/voces/enemigos/juguete_soldadito_0/dano_0.ogg
assets/audio/voces/enemigos/juguete_soldadito_0/dano_1.ogg
assets/audio/voces/enemigos/la_espeja_0/ataca_0.ogg
assets/audio/voces/enemigos/la_espeja_0/ataca_1.ogg
assets/audio/voces/enemigos/la_espeja_0/cae_0.ogg
assets/audio/voces/enemigos/la_espeja_0/dano_0.ogg
assets/audio/voces/enemigos/la_espeja_0/dano_1.ogg
assets/audio/voces/enemigos/melee_0/ataca_0.ogg
assets/audio/voces/enemigos/melee_0/ataca_1.ogg
assets/audio/voces/enemigos/melee_0/cae_0.ogg
assets/audio/voces/enemigos/melee_0/dano_0.ogg
assets/audio/voces/enemigos/melee_0/dano_1.ogg
assets/audio/voces/enemigos/minion_0/ataca_0.ogg
assets/audio/voces/enemigos/minion_0/ataca_1.ogg
assets/audio/voces/enemigos/minion_0/cae_0.ogg
assets/audio/voces/enemigos/minion_0/dano_0.ogg
assets/audio/voces/enemigos/minion_0/dano_1.ogg
assets/audio/voces/enemigos/minion_1/ataca_0.ogg
assets/audio/voces/enemigos/minion_1/ataca_1.ogg
assets/audio/voces/enemigos/minion_1/cae_0.ogg
assets/audio/voces/enemigos/minion_1/dano_0.ogg
assets/audio/voces/enemigos/minion_1/dano_1.ogg
assets/audio/voces/enemigos/nav_acordeonero_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_acordeonero_0/cae_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_0/dano_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_0/dano_1.ogg
assets/audio/voces/enemigos/nav_acordeonero_1/ataca_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_1/ataca_1.ogg
assets/audio/voces/enemigos/nav_acordeonero_1/cae_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_1/dano_0.ogg
assets/audio/voces/enemigos/nav_acordeonero_1/dano_1.ogg
assets/audio/voces/enemigos/nav_arbolito_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_arbolito_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_arbolito_0/cae_0.ogg
assets/audio/voces/enemigos/nav_arbolito_0/dano_0.ogg
assets/audio/voces/enemigos/nav_arbolito_0/dano_1.ogg
assets/audio/voces/enemigos/nav_bola_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_bola_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_bola_0/cae_0.ogg
assets/audio/voces/enemigos/nav_bola_0/dano_0.ogg
assets/audio/voces/enemigos/nav_bola_0/dano_1.ogg
assets/audio/voces/enemigos/nav_cubo_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_cubo_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_cubo_0/cae_0.ogg
assets/audio/voces/enemigos/nav_cubo_0/dano_0.ogg
assets/audio/voces/enemigos/nav_cubo_0/dano_1.ogg
assets/audio/voces/enemigos/nav_duende_honda_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_duende_honda_0/cae_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_0/dano_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_0/dano_1.ogg
assets/audio/voces/enemigos/nav_duende_honda_1/ataca_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_1/ataca_1.ogg
assets/audio/voces/enemigos/nav_duende_honda_1/cae_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_1/dano_0.ogg
assets/audio/voces/enemigos/nav_duende_honda_1/dano_1.ogg
assets/audio/voces/enemigos/nav_duende_monte_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_duende_monte_0/cae_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_0/dano_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_0/dano_1.ogg
assets/audio/voces/enemigos/nav_duende_monte_1/ataca_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_1/ataca_1.ogg
assets/audio/voces/enemigos/nav_duende_monte_1/cae_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_1/dano_0.ogg
assets/audio/voces/enemigos/nav_duende_monte_1/dano_1.ogg
assets/audio/voces/enemigos/nav_duende_saco_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_duende_saco_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_duende_saco_0/cae_0.ogg
assets/audio/voces/enemigos/nav_duende_saco_0/dano_0.ogg
assets/audio/voces/enemigos/nav_duende_saco_0/dano_1.ogg
assets/audio/voces/enemigos/nav_espejita_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_espejita_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_espejita_0/cae_0.ogg
assets/audio/voces/enemigos/nav_espejita_0/dano_0.ogg
assets/audio/voces/enemigos/nav_espejita_0/dano_1.ogg
assets/audio/voces/enemigos/nav_espejito_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_espejito_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_espejito_0/cae_0.ogg
assets/audio/voces/enemigos/nav_espejito_0/dano_0.ogg
assets/audio/voces/enemigos/nav_espejito_0/dano_1.ogg
assets/audio/voces/enemigos/nav_montuno_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_montuno_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_montuno_0/cae_0.ogg
assets/audio/voces/enemigos/nav_montuno_0/dano_0.ogg
assets/audio/voces/enemigos/nav_montuno_0/dano_1.ogg
assets/audio/voces/enemigos/nav_regalito_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_regalito_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_regalito_0/cae_0.ogg
assets/audio/voces/enemigos/nav_regalito_0/dano_0.ogg
assets/audio/voces/enemigos/nav_regalito_0/dano_1.ogg
assets/audio/voces/enemigos/nav_tamborero_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_tamborero_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_tamborero_0/cae_0.ogg
assets/audio/voces/enemigos/nav_tamborero_0/dano_0.ogg
assets/audio/voces/enemigos/nav_tamborero_0/dano_1.ogg
assets/audio/voces/enemigos/nav_tamborero_1/ataca_0.ogg
assets/audio/voces/enemigos/nav_tamborero_1/ataca_1.ogg
assets/audio/voces/enemigos/nav_tamborero_1/cae_0.ogg
assets/audio/voces/enemigos/nav_tamborero_1/dano_0.ogg
assets/audio/voces/enemigos/nav_tamborero_1/dano_1.ogg
assets/audio/voces/enemigos/nav_vela_0/ataca_0.ogg
assets/audio/voces/enemigos/nav_vela_0/ataca_1.ogg
assets/audio/voces/enemigos/nav_vela_0/cae_0.ogg
assets/audio/voces/enemigos/nav_vela_0/dano_0.ogg
assets/audio/voces/enemigos/nav_vela_0/dano_1.ogg
assets/audio/voces/enemigos/night_sato_0/ataca_0.ogg
assets/audio/voces/enemigos/night_sato_0/ataca_1.ogg
assets/audio/voces/enemigos/night_sato_0/cae_0.ogg
assets/audio/voces/enemigos/night_sato_0/dano_0.ogg
assets/audio/voces/enemigos/night_sato_0/dano_1.ogg
assets/audio/voces/enemigos/papa_nico_0/ataca_0.ogg
assets/audio/voces/enemigos/papa_nico_0/ataca_1.ogg
assets/audio/voces/enemigos/papa_nico_0/cae_0.ogg
assets/audio/voces/enemigos/papa_nico_0/dano_0.ogg
assets/audio/voces/enemigos/papa_nico_0/dano_1.ogg
assets/audio/voces/enemigos/pascua_mayor_0/ataca_0.ogg
assets/audio/voces/enemigos/pascua_mayor_0/ataca_1.ogg
assets/audio/voces/enemigos/pascua_mayor_0/cae_0.ogg
assets/audio/voces/enemigos/pascua_mayor_0/dano_0.ogg
assets/audio/voces/enemigos/pascua_mayor_0/dano_1.ogg
assets/audio/voces/enemigos/pascua_ratero_0/ataca_0.ogg
assets/audio/voces/enemigos/pascua_ratero_0/ataca_1.ogg
assets/audio/voces/enemigos/pascua_ratero_0/cae_0.ogg
assets/audio/voces/enemigos/pascua_ratero_0/dano_0.ogg
assets/audio/voces/enemigos/pascua_ratero_0/dano_1.ogg
assets/audio/voces/enemigos/pascua_tamborero_0/ataca_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_0/ataca_1.ogg
assets/audio/voces/enemigos/pascua_tamborero_0/cae_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_0/dano_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_0/dano_1.ogg
assets/audio/voces/enemigos/pascua_tamborero_1/ataca_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_1/ataca_1.ogg
assets/audio/voces/enemigos/pascua_tamborero_1/cae_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_1/dano_0.ogg
assets/audio/voces/enemigos/pascua_tamborero_1/dano_1.ogg
assets/audio/voces/enemigos/pascua_vejiga_0/ataca_0.ogg
assets/audio/voces/enemigos/pascua_vejiga_0/ataca_1.ogg
assets/audio/voces/enemigos/pascua_vejiga_0/cae_0.ogg
assets/audio/voces/enemigos/pascua_vejiga_0/dano_0.ogg
assets/audio/voces/enemigos/pascua_vejiga_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_fisher_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_fisher_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_fisher_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_fisher_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_fisher_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_oyster_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_oyster_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_oyster_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_oyster_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_oyster_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_pearl_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_pearl_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_pearl_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_pearl_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_pearl_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_shark_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_shark_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_shark_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_shark_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_shark_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_squid_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_squid_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_squid_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_squid_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_squid_0/dano_1.ogg
assets/audio/voces/enemigos/perlas_witch_0/ataca_0.ogg
assets/audio/voces/enemigos/perlas_witch_0/ataca_1.ogg
assets/audio/voces/enemigos/perlas_witch_0/cae_0.ogg
assets/audio/voces/enemigos/perlas_witch_0/dano_0.ogg
assets/audio/voces/enemigos/perlas_witch_0/dano_1.ogg
assets/audio/voces/enemigos/ranged_0/ataca_0.ogg
assets/audio/voces/enemigos/ranged_0/ataca_1.ogg
assets/audio/voces/enemigos/ranged_0/cae_0.ogg
assets/audio/voces/enemigos/ranged_0/dano_0.ogg
assets/audio/voces/enemigos/ranged_0/dano_1.ogg
assets/audio/voces/enemigos/ranged_1/ataca_0.ogg
assets/audio/voces/enemigos/ranged_1/ataca_1.ogg
assets/audio/voces/enemigos/ranged_1/cae_0.ogg
assets/audio/voces/enemigos/ranged_1/dano_0.ogg
assets/audio/voces/enemigos/ranged_1/dano_1.ogg
assets/audio/voces/enemigos/saco_practica_0/ataca_0.ogg
assets/audio/voces/enemigos/saco_practica_0/ataca_1.ogg
assets/audio/voces/enemigos/saco_practica_0/cae_0.ogg
assets/audio/voces/enemigos/saco_practica_0/dano_0.ogg
assets/audio/voces/enemigos/saco_practica_0/dano_1.ogg
assets/audio/voces/enemigos/sato_grande_0/ataca_0.ogg
assets/audio/voces/enemigos/sato_grande_0/ataca_1.ogg
assets/audio/voces/enemigos/sato_grande_0/cae_0.ogg
assets/audio/voces/enemigos/sato_grande_0/dano_0.ogg
assets/audio/voces/enemigos/sato_grande_0/dano_1.ogg
assets/audio/voces/enemigos/summoner_0/ataca_0.ogg
assets/audio/voces/enemigos/summoner_0/ataca_1.ogg
assets/audio/voces/enemigos/summoner_0/cae_0.ogg
assets/audio/voces/enemigos/summoner_0/dano_0.ogg
assets/audio/voces/enemigos/summoner_0/dano_1.ogg
assets/audio/voces/enemigos/summoner_1/ataca_0.ogg
assets/audio/voces/enemigos/summoner_1/ataca_1.ogg
assets/audio/voces/enemigos/summoner_1/cae_0.ogg
assets/audio/voces/enemigos/summoner_1/dano_0.ogg
assets/audio/voces/enemigos/summoner_1/dano_1.ogg
assets/audio/voces/enemigos/talingo_carterista_0/ataca_0.ogg
assets/audio/voces/enemigos/talingo_carterista_0/ataca_1.ogg
assets/audio/voces/enemigos/talingo_carterista_0/cae_0.ogg
assets/audio/voces/enemigos/talingo_carterista_0/dano_0.ogg
assets/audio/voces/enemigos/talingo_carterista_0/dano_1.ogg
assets/audio/voces/enemigos/tijereta_ladrona_0/ataca_0.ogg
assets/audio/voces/enemigos/tijereta_ladrona_0/ataca_1.ogg
assets/audio/voces/enemigos/tijereta_ladrona_0/cae_0.ogg
assets/audio/voces/enemigos/tijereta_ladrona_0/dano_0.ogg
assets/audio/voces/enemigos/tijereta_ladrona_0/dano_1.ogg
assets/audio/voces/enemigos/trapper_0/ataca_0.ogg
assets/audio/voces/enemigos/trapper_0/ataca_1.ogg
assets/audio/voces/enemigos/trapper_0/cae_0.ogg
assets/audio/voces/enemigos/trapper_0/dano_0.ogg
assets/audio/voces/enemigos/trapper_0/dano_1.ogg
assets/audio/voces/enemigos/trapper_1/ataca_0.ogg
assets/audio/voces/enemigos/trapper_1/ataca_1.ogg
assets/audio/voces/enemigos/trapper_1/cae_0.ogg
assets/audio/voces/enemigos/trapper_1/dano_0.ogg
assets/audio/voces/enemigos/trapper_1/dano_1.ogg
assets/audio/voces/heroes/cazador_f/cae_0.ogg
assets/audio/voces/heroes/cazador_f/dano_0.ogg
assets/audio/voces/heroes/cazador_f/dano_1.ogg
assets/audio/voces/heroes/cazador_f/dano_2.ogg
assets/audio/voces/heroes/cazador_f/fuerte_0.ogg
assets/audio/voces/heroes/cazador_f/fuerte_1.ogg
assets/audio/voces/heroes/cazador_f/golpe_0.ogg
assets/audio/voces/heroes/cazador_f/golpe_1.ogg
assets/audio/voces/heroes/cazador_f/golpe_2.ogg
assets/audio/voces/heroes/cazador_f/hechizo_0.ogg
assets/audio/voces/heroes/cazador_m/cae_0.ogg
assets/audio/voces/heroes/cazador_m/dano_0.ogg
assets/audio/voces/heroes/cazador_m/dano_1.ogg
assets/audio/voces/heroes/cazador_m/dano_2.ogg
assets/audio/voces/heroes/cazador_m/fuerte_0.ogg
assets/audio/voces/heroes/cazador_m/fuerte_1.ogg
assets/audio/voces/heroes/cazador_m/golpe_0.ogg
assets/audio/voces/heroes/cazador_m/golpe_1.ogg
assets/audio/voces/heroes/cazador_m/golpe_2.ogg
assets/audio/voces/heroes/cazador_m/hechizo_0.ogg
assets/audio/voces/heroes/tejedora_m/cae_0.ogg
assets/audio/voces/heroes/tejedora_m/dano_0.ogg
assets/audio/voces/heroes/tejedora_m/dano_1.ogg
assets/audio/voces/heroes/tejedora_m/dano_2.ogg
assets/audio/voces/heroes/tejedora_m/fuerte_0.ogg
assets/audio/voces/heroes/tejedora_m/fuerte_1.ogg
assets/audio/voces/heroes/tejedora_m/golpe_0.ogg
assets/audio/voces/heroes/tejedora_m/golpe_1.ogg
assets/audio/voces/heroes/tejedora_m/golpe_2.ogg
assets/audio/voces/heroes/tejedora_m/hechizo_0.ogg
assets/audio/voces/heroes/vanguardia_f/cae_0.ogg
assets/audio/voces/heroes/vanguardia_f/dano_0.ogg
assets/audio/voces/heroes/vanguardia_f/dano_1.ogg
assets/audio/voces/heroes/vanguardia_f/dano_2.ogg
assets/audio/voces/heroes/vanguardia_f/fuerte_0.ogg
assets/audio/voces/heroes/vanguardia_f/fuerte_1.ogg
assets/audio/voces/heroes/vanguardia_f/golpe_0.ogg
assets/audio/voces/heroes/vanguardia_f/golpe_1.ogg
assets/audio/voces/heroes/vanguardia_f/golpe_2.ogg
assets/audio/voces/heroes/vanguardia_f/hechizo_0.ogg
assets/audio/voces/heroes/vanguardia_m/cae_0.ogg
assets/audio/voces/heroes/vanguardia_m/dano_0.ogg
assets/audio/voces/heroes/vanguardia_m/dano_1.ogg
assets/audio/voces/heroes/vanguardia_m/dano_2.ogg
assets/audio/voces/heroes/vanguardia_m/fuerte_0.ogg
assets/audio/voces/heroes/vanguardia_m/fuerte_1.ogg
assets/audio/voces/heroes/vanguardia_m/golpe_0.ogg
assets/audio/voces/heroes/vanguardia_m/golpe_1.ogg
assets/audio/voces/heroes/vanguardia_m/golpe_2.ogg
assets/audio/voces/heroes/vanguardia_m/hechizo_0.ogg
-->

<!-- texturas-personajes: generado por scripts/art/recortarLaminas.py -->

## Texturas de personaje recortadas de las láminas del creador

Autor: el creador (Frankman254), generadas con ChatGPT el 2026-11-05 a partir de su propio encargo. Originales en `docs/texturas_diseño_personajes/`. Recorte reproducible con `scripts/art/recortarLaminas.py` (modo `superficie` = repetible en dos ejes por fundido de bordes; `tira_x`/`tira_y` = repetible en un eje; `pieza` = una vez, con transparencia; `lamina` = una vez).

| Fecha | Archivo | Origen | Autor | Licencia | Uso en el juego |
|---|---|---|---|---|---|
| 2026-11-05 | `assets/textures/personajes/tela_beige.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 13,301–224,493, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Camisa del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/tela_azul.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 229,301–460,493, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Capa del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/tela_roja.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 465,301–691,492, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Faja del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/tela_beige_drapeada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 13,14–326,295, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela con caída pintada |
| 2026-11-05 | `assets/textures/personajes/tela_azul_drapeada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 331,14–649,295, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela con caída pintada |
| 2026-11-05 | `assets/textures/personajes/tela_roja_drapeada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 654,14–954,296, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Faldón de la faja del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cuero_marron.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 13,500–277,676, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Botas, bolsas y brazales del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cuero_costura.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 282,500–457,676, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuero con pespunte |
| 2026-11-05 | `assets/textures/personajes/cuero_costura_cruz.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 460,499–691,676, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuero con pespunte en cruz |
| 2026-11-05 | `assets/textures/personajes/escudo_rombos.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 702,298–947,682, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Cara del escudo del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cenefa_azul_triangulos.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 962,14–1241,139, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_azul_triangulos_fina.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 962,147–1241,250, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Ribete de la capa del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cenefa_roja_zigzag.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 960,260–1241,375, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Cintas de la lanza del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cenefa_roja_greca.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 961,384–1241,518, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Faldón de la faja del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/cenefa_roja_espiral.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 961,529–1241,683, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Mangas de la camisa del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/correa_hebilla.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 16,684–482,776, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa con hebilla |
| 2026-11-05 | `assets/textures/personajes/correa_hebilla_2.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 16,777–482,864, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa con hebilla |
| 2026-11-05 | `assets/textures/personajes/correa_costura_cruz.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 17,870–481,947, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa con remates |
| 2026-11-05 | `assets/textures/personajes/correa_marron.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 109,876–378,940, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Cinturones y correas del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/tachuela_piramide.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 497,688–582,773, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: tachuela |
| 2026-11-05 | `assets/textures/personajes/tachuela_redonda.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 498,781–582,858, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: tachuela |
| 2026-11-05 | `assets/textures/personajes/parche_cuero_cruz.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 499,864–581,947, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: parche de cuero |
| 2026-11-05 | `assets/textures/personajes/metal_dorado.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 608,694–921,752, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Hebillas, punta y virolas del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/barra_dorada_triangulos.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 597,771–934,843, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: barra de metal |
| 2026-11-05 | `assets/textures/personajes/barra_dorada_lisa.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 595,852–936,896, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: barra de metal |
| 2026-11-05 | `assets/textures/personajes/barra_dorada_trenzada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 596,904–935,948, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Aros de la lanza del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/medallon_sol.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 943,688–1106,845, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Broche de la capa del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/placa_dorada_rombo.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 948,850–1241,949, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: placa de metal |
| 2026-11-05 | `assets/textures/personajes/cuerda_trenzada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 13,957–230,1119, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/tela_roja_vendaje.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 234,956–444,1119, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Vendas de los antebrazos del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/empunadura_cuerda.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 460,988–520,1086, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: empuñadura |
| 2026-11-05 | `assets/textures/personajes/empunadura_lino.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 532,988–592,1086, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Puño de la lanza del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/empunadura_roja.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 605,988–664,1086, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: empuñadura |
| 2026-11-05 | `assets/textures/personajes/empunadura_marron.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 677,988–738,1086, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Asta de la lanza del Centinela del Istmo |
| 2026-11-05 | `assets/textures/personajes/empunadura_azul.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 750,988–810,1086, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: empuñadura |
| 2026-11-05 | `assets/textures/personajes/empunadura_trenzada.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 821,972–886,1102, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: empuñadura |
| 2026-11-05 | `assets/textures/personajes/cenefa_marron_espiral.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 13,1134–625,1243, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_azul_espiral.png` | Lámina «centinela» (Imagen de ChatGPT 5 nov 2026, 16_10_02-5.png), recorte 637,1133–1241,1243, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/tela_turquesa_drapeada.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 287,7–527,289, modo `lamina` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela pintada con caída |
| 2026-11-05 | `assets/textures/personajes/tela_violeta_drapeada.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 746,7–951,288, modo `lamina` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela pintada con caída |
| 2026-11-05 | `assets/textures/personajes/tela_violeta_hojas.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 246,297–480,545, modo `lamina` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela pintada |
| 2026-11-05 | `assets/textures/personajes/cenefa_azul_rombos.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 488,298–864,368, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_turquesa_olas.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 488,375–863,419, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_violeta_lunas.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 488,425–863,477, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_plata_hojas.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 488,482–863,511, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/agua_turquesa.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 1090,417–1248,546, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: agua |
| 2026-11-05 | `assets/textures/personajes/panel_greca_violeta.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 8,558–175,727, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/panel_ave.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 183,558–359,728, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/panel_estrella.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 367,558–541,728, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/borla_lino.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 443,751–497,853, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: amuleto |
| 2026-11-05 | `assets/textures/personajes/borla_turquesa.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 505,745–557,861, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: amuleto |
| 2026-11-05 | `assets/textures/personajes/borla_violeta.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 570,750–633,860, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: amuleto |
| 2026-11-05 | `assets/textures/personajes/perla.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 13,749–68,801, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: gema |
| 2026-11-05 | `assets/textures/personajes/gema_turquesa.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 76,747–127,799, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: gema |
| 2026-11-05 | `assets/textures/personajes/gema_azul.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 134,748–180,797, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: gema |
| 2026-11-05 | `assets/textures/personajes/piedra_turquesa.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 243,745–295,798, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: gema |
| 2026-11-05 | `assets/textures/personajes/flor_hibisco.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 1033,742–1245,879, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: adorno de pelo |
| 2026-11-05 | `assets/textures/personajes/corteza_musgo.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 8,873–328,1137, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: corteza |
| 2026-11-05 | `assets/textures/personajes/cenefa_turquesa_olas_ancha.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 10,1151–322,1239, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_violeta_rombos.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 333,1151–610,1239, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_azul_escalones.png` | Lámina «oraculo» (Imagen de ChatGPT 5 nov 2026, 16_10_03-6.png), recorte 618,1151–907,1239, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cuero_oscuro.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 553,20–753,284, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuero |
| 2026-11-05 | `assets/textures/personajes/tela_azul_olas.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 792,7–1033,300, modo `lamina` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela pintada |
| 2026-11-05 | `assets/textures/personajes/cuerda_gruesa.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 1039,12–1251,65, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/cuerda_fina.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 1039,73–1252,109, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/red_cuerda.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 1039,120–1252,299, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: red |
| 2026-11-05 | `assets/textures/personajes/madera_musgo.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 9,321–291,529, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: madera |
| 2026-11-05 | `assets/textures/personajes/madera_tablas.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 312,322–554,530, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: madera |
| 2026-11-05 | `assets/textures/personajes/madera_vertical.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 574,318–673,531, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: madera |
| 2026-11-05 | `assets/textures/personajes/camuflaje.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 5,549–264,818, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela |
| 2026-11-05 | `assets/textures/personajes/hojarasca.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 272,549–534,818, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: follaje |
| 2026-11-05 | `assets/textures/personajes/raices_manglar.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 543,549–808,817, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: raíces |
| 2026-11-05 | `assets/textures/personajes/cenefa_tejida_espiral.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 6,827–391,1028, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/panel_colibri.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 400,828–772,1025, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/cenefa_tejida_greca_azul.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 781,828–1074,1023, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/panel_tejido_cruz.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 1084,829–1247,1020, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/correa_oscura.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 4,1045–303,1125, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa |
| 2026-11-05 | `assets/textures/personajes/correa_oscura_ancha.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 5,1144–529,1231, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa |
| 2026-11-05 | `assets/textures/personajes/cuero_cordon.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 649,1041–760,1236, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuero con cordón |
| 2026-11-05 | `assets/textures/personajes/empunadura_verde.png` | Lámina «cazador» (Imagen de ChatGPT 5 nov 2026, 16_10_04-7.png), recorte 1007,1059–1088,1212, modo `tira_y` | El creador, con ChatGPT | Propia del proyecto | Reserva: empuñadura |
| 2026-11-05 | `assets/textures/personajes/hierro_martillado.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 858,8–1060,254, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: metal |
| 2026-11-05 | `assets/textures/personajes/lava.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1065,8–1248,254, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: magma |
| 2026-11-05 | `assets/textures/personajes/cenefa_greca_naranja.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,260–264,396, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/panel_rana.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 269,260–483,396, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: panel tejido |
| 2026-11-05 | `assets/textures/personajes/cenefa_zigzag_naranja.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 677,260–887,396, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/tela_carbon.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 893,260–1008,396, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela |
| 2026-11-05 | `assets/textures/personajes/tela_gris.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1011,260–1128,396, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela |
| 2026-11-05 | `assets/textures/personajes/tela_naranja.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1131,260–1248,396, modo `superficie` | El creador, con ChatGPT | Propia del proyecto | Reserva: tela |
| 2026-11-05 | `assets/textures/personajes/correa_marron_lisa.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,404–495,468, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa |
| 2026-11-05 | `assets/textures/personajes/correa_tachas.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,475–496,530, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: correa |
| 2026-11-05 | `assets/textures/personajes/bronce_remaches.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 504,405–686,594, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: placa de metal |
| 2026-11-05 | `assets/textures/personajes/hierro_remaches.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 694,405–864,592, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: placa de metal |
| 2026-11-05 | `assets/textures/personajes/cuerda_lino.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1076,409–1247,450, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/cuerda_negra.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1076,462–1247,514, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/cuerda_naranja.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 1076,525–1247,576, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cuerda |
| 2026-11-05 | `assets/textures/personajes/runa_rayo.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,613–203,804, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: runa |
| 2026-11-05 | `assets/textures/personajes/runa_nube.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 211,613–402,804, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: runa |
| 2026-11-05 | `assets/textures/personajes/runa_espiral.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 409,613–595,804, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: runa |
| 2026-11-05 | `assets/textures/personajes/runa_sol.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 602,613–791,804, modo `pieza` | El creador, con ChatGPT | Propia del proyecto | Reserva: runa |
| 2026-11-05 | `assets/textures/personajes/grietas_rayo.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,816–387,906, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_cadena_cian.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 395,817–711,902, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_greca_crema.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 976,918–1247,977, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_rombos_naranja.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 976,984–1247,1042, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/cenefa_olas_crema.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 976,1050–1247,1115, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: cenefa |
| 2026-11-05 | `assets/textures/personajes/barra_bronce_greca.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 8,1136–401,1225, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: barra de metal |
| 2026-11-05 | `assets/textures/personajes/barra_bronce_rayo.png` | Lámina «forjador» (Imagen de ChatGPT 5 nov 2026, 16_10_05-8.png), recorte 410,1135–842,1228, modo `tira_x` | El creador, con ChatGPT | Propia del proyecto | Reserva: barra de metal |
| 2026-11-05 | `assets/textures/personajes/tela_oliva.png` | `assets/textures/personajes/tela_beige.png` teñida por el script (misma trama, otro color) | El creador, con ChatGPT | Propia del proyecto | Pantalón cargo del Centinela del Istmo |

<!-- /texturas-personajes -->
