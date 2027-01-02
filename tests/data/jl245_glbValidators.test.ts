import { describe, it, expect, beforeAll } from 'vitest';
import { readdir } from 'fs/promises';
import { join } from 'path';

const projectRoot = join(import.meta.dirname, '..', '..');
const modelsDir = join(projectRoot, 'assets', 'models');
const blenderDir = join(projectRoot, 'scripts', 'blender');

/**
 * JL-245: Cada GLB de assets/models/ tiene su scripts/blender/validar_<modelo>.py,
 * o está en una lista de excepciones con su motivo.
 *
 * Los validadores de grupo (fauna_chame, enemigos, criptas_variantes…) cubren
 * varios GLB cada uno. Esta prueba solo verifica la cobertura estática:
 * que cada GLB aparece en algún validador o en la lista de excepciones.
 */

// GLB cubiertos por validadores de grupo (no detectables por nombre de archivo)
const GROUP_COVERED = new Set([
  // validar_criaturas_codex.py (CDX-NAV-03)
  'juguete_ovejita.glb', 'juguete_soldadito.glb', 'juguete_sapito.glb', 'juguete_rey.glb', 'pascua_ratero.glb', 'pascua_tamborero.glb', 'pascua_vejiga.glb', 'pascua_mayor.glb', 'frio_zorro.glb', 'frio_tigrillo.glb', 'frio_soplon.glb', 'frio_guardian.glb', 'portal_nacimiento.glb', 'portal_pascua.glb', 'portal_hielo.glb',
  // validar_criaturas_codex.py (CDX-JEFE-01, CDX-ARENA-01)
  'perlas_shark.glb', 'fortuna_titan.glb', 'bocas_captain.glb', 'boquete_foreman.glb', 'ancon_driver.glb', 'arena_costillar_perlas.glb', 'arena_compuerta_fortuna.glb', 'arena_proa_bocas.glb', 'arena_beneficio_boquete.glb', 'arena_frente_diablo_rojo.glb', 'arena_agua_perlas.glb', 'arena_roca_chame.glb', 'arena_retablo_espeja.glb', 'arena_altar_baru.glb', 'arena_nido_darien.glb',
  // validar_isla_navidad.py (ISLA-NAV-01)
  'isla_navidad.glb',
  // validar_navidad_familias.py (ISLA-NAV-01)
  'duende_nav_honda.glb', 'duende_nav_monte.glb', 'duende_nav_saco.glb', 'don_cascabelon.glb', 'regalito.glb', 'arbolito.glb', 'cubo_raspao.glb', 'bola_nieve.glb', 'pino_prendido.glb', 'espejito_escarcha.glb', 'vela_nochebuena.glb', 'muneco_montuno.glb', 'parrandero_tambor.glb', 'parrandero_acordeon.glb', 'papa_nico.glb', 'espejita_helada.glb', 'espeja_nochebuena.glb',
  // validar_mazmorras_tema.py (CDX-MAZ-01…10)
  'mazmorra_losa.glb', 'mazmorra_osario.glb', 'mazmorra_casona.glb', 'mazmorra_bodega.glb', 'mazmorra_bosque.glb', 'mazmorra_mina.glb', 'mazmorra_tunel.glb', 'mazmorra_pantano.glb', 'mazmorra_huaca.glb', 'mazmorra_lava.glb',
  // validar_hada_skins.py (CDX-HADA-02)
  'hada_vela.glb', 'hada_semilla.glb',
  // validar_fauna_chame.py
  'caiman.glb', 'garza.glb',
  // validar_fauna_darien.py
  'neque.glb', 'tapir.glb',
  // validar_fauna_baru.py
  'jaguar.glb', 'jaguar_anciano.glb',
  // validar_fauna_cerropunta.py
  'pecari.glb', 'jabali.glb',
  // validar_fauna_perlas.py
  'ostra.glb', 'calamar.glb',
  // validar_fauna_perlas2.py
  'medusa.glb', 'tiburon.glb',
  // validar_fauna_espiritus.py
  'alma.glb', 'chitra.glb', 'jiron.glb',
  // validar_fauna_medusa_zancudo.py
  'zancudo.glb',
  // validar_fauna_aves.py
  'ave_gallote.glb', 'ave_tijereta.glb', 'quetzal.glb', 'buho.glb', 'pavo_griton.glb',
  // validar_enemigos.py (diablillo) y validar_enemigos_rebanada.py (REB-20: arquero, bestia, chaman)
  'arquero.glb', 'bestia.glb', 'duende_tirapiedras.glb', 'diablillo.glb', 'copito.glb', 'brasita.glb',
  // validar_comejenes.py (REB-17; los duendes con `-- duendes`)
  'comejen_raso.glb', 'comejen_soldado.glb', 'comejen_nido.glb', 'comejenal_mayor.glb',
  'duende_tirapiedras_reb17.glb', 'duende_escondedor.glb', 'duende_ladron.glb',
  // validar_comejenes.py -- practica y validar_templo_practica.py (SACO-01)
  'saco_practica.glb', 'templo_practica_interior.glb',
  // validar_interiores_villa.py (INTERIORES-01)
  'iglesia_interior.glb', 'castillo_interior.glb',
  // validar_flora_rebanada.py (REB-20; valida también la piedra)
  'piedra_rebanada.glb',
  // validar_brujas_sirena.py
  'bruja_bajareque.glb', 'bruja_manglar.glb', 'bruja_perlas.glb', 'sirena_desafinada.glb',
  // validar_chamanes.py
  'chaman.glb', 'chamn_neblina.glb', 'brujo_darien.glb', 'brujo_escarchado.glb',
  // validar_gente_del_cafe.py
  'capataz_cafetal.glb', 'recolector_cafe.glb', 'chofer_sin_frenos.glb',
  // validar_gente_del_mar.py
  'pirata_bocanas.glb', 'marinero_ahogado.glb', 'capitan_calipso.glb',
  // validar_gigantes.py
  'coloso_embalse.glb', 'yeti_baru.glb', 'vigia_crater.glb', 'ventarron.glb',
  // validar_tiradores.py
  'cerbatanero_tapon.glb', 'fresero_tirador.glb', 'pescador_fantasma.glb',
  // validar_lobos.py
  'tigrillo_ceniza.glb', 'coyote_helada.glb', 'buho_chismoso.glb',
  // validar_ranas_cocla.py
  'rana_venenosa.glb', 'rana_ojirroja.glb', 'sapo_canaveral.glb', 'rana_dorada.glb',
  // validar_espantos_ancon.py
  'mono_titi.glb', 'gotita.glb',
  // validar_mascotas.py
  'tortuga.glb', 'perla.glb',
  // validar_aguilas_darien.py
  'aguila_negra.glb', 'aguila_ornada.glb', 'aguila_crestada.glb',
  // validar_criptas_variantes.py (BASE_CLIPS × EMISIVOS)
  'cripta_rata.glb', 'cripta_rata_cueva.glb', 'cripta_rata_huaca.glb',
  'cripta_bruto.glb', 'cripta_bruto_cueva.glb', 'cripta_bruto_huaca.glb',
  'cripta_guardian.glb', 'cripta_guardian_cueva.glb', 'cripta_guardian_huaca.glb',
  // validar_criaturas_codex.py (CDX-VIEJO-07…12; también cubre las nueve de cripta de arriba)
  'sato_cimarron.glb', 'sato_aullador.glb', 'sato_jefe.glb', 'trampero_matorral.glb', 'curandero_huesos.glb',
  'diablico_sucio.glb', 'gallote_pelon.glb', 'gallote_rey.glb', 'talingo_carterista.glb',
  'maton_tulivieja.glb', 'sacristan_sin_cabeza.glb', 'zorro_skins.glb', 'lobo_espiritual_skins.glb',
  // validar_grama_modular.py (CDX-GRAMA-01): los módulos y las matas sueltas
  'grama_matas.glb',
  // validar_cazador_anime.py
  'cazador_anime.glb', 'cazador_f_anime.glb',
  // validar_vegetacion_lod.py también cubre vegetacion.glb
  'vegetacion.glb',
  // validar_arboles_panama.py comprueba arboles_bosque.glb y sus modelos de revisión.
  'arboles_bosque.glb',
  // CDX-VEG-02: une los GLB que validaron validar_arboles_panama.py y los validadores de Codex en work/;
  // tests/modelos.test.ts comprueba sus 48 piezas.
  'arboles_costa.glb',
  // PN1-22: segundo lote de Codex (CDX-VEG-02) unido por integrar_arboles_codex.py interior;
  // tests/world/pn1_22_flora.test.ts comprueba sus piezas y portes.
  'vegetacion_codex.glb',
  // validar_piedra_viaje.py valida la Piedra Pintada de Codex; piedra_viaje.glb es su versión tallada.
  'piedra_viaje.glb',
  // validar_casa_creador.py cubre las variantes de la casa
  'casa_creador_espejo.glb', 'casa_creador_espejo_interior.glb', 'casa_creador_interior.glb',
  // validar_tramos_cripta.py, validar_rompibles.py, validar_entrada_cripta.py, validar_antorchas.py
  // validan mazmorra.glb
  'mazmorra.glb',
  // validar_portero_cripta.py
  'npc_portero_cripta.glb',
  // validar_hilo_retorno.py
  'prop_hilo_retorno.glb',
  // validar_animales_cc0.py (creador, 2026-11-28: monturas y lobo espiritual desde bases CC0)
  'montura_caballo.glb', 'montura_mula.glb', 'montura_tapir.glb', 'lobo_espiritual.glb',
]);

// Excepciones: GLB sin validador dedicado, con motivo
const EXCEPTIONS: Record<string, string> = {
  // Héroes base (no-anime): validador heroes_cc0.py trabaja en heroes_cc0/, no en assets/models/
  'cazador.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  'cazador_f.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  'centinela.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  'centinela_f.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  'oraculo.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  'oraculo_f.glb': 'Héroe base; validador heroes_cc0.py trabaja en subdirectorio heroes_cc0/',
  // Héroes anime sin validador propio
  'centinela_anime.glb': 'Héroe anime; sin validador dedicado (pendiente OMP)',
  'centinela_f_anime.glb': 'Héroe anime; sin validador dedicado (pendiente OMP)',
  'oraculo_anime.glb': 'Héroe anime; sin validador dedicado (pendiente OMP)',
  'oraculo_f_anime.glb': 'Héroe anime; sin validador dedicado (pendiente OMP)',
  // Estructuras del mundo (no son personajes ni enemigos)
  'casa.glb': 'Estructura genérica del mundo; sin contrato de validación',
  'casa_dorada.glb': 'Estructura decorativa; sin contrato de validación',
  'castillo.glb': 'Estructura del editor; sin contrato de validación',
  'iglesia.glb': 'Estructura del editor; sin contrato de validación',
  // Props de mazmorra (nodos individuales exportados)
  'cofre.glb': 'Prop de mazmorra; validado por validar_tramos_cripta.py en mazmorra.glb',
  'pozo.glb': 'Prop de mazmorra; validado por validar_tramos_cripta.py en mazmorra.glb',
  'estandarte.glb': 'Prop de mazmorra; validado por validar_tramos_cripta.py en mazmorra.glb',
  'estandarte_castillo.glb': 'Prop de mazmorra; validado por validar_tramos_cripta.py en mazmorra.glb',
  'farola.glb': 'Prop de iluminación; sin contrato de validación',
  'interiores.glb': 'Kit de interiores; sin contrato de validación',
  'trapiche.glb': 'Prop decorativo; sin contrato de validación',
  // Modelos especiales
  'fantasma.glb': 'Enemigo especial; sin validador dedicado (JL-90 documenta clips faltantes)',
  'lancha.glb': 'Vehículo; sin contrato de validación',
  'montura.glb': 'Kit genérico de montura; sin clips propios',
  'objetos.glb': 'Catálogo de objetos; sin contrato de validación',
  // Enemigos sin validador de grupo
  'arquero_ventisca.glb': 'Enemigo; sin validador de grupo asignado',
  'diablo_rojo.glb': 'Enemigo; sin validador de grupo asignado',
  'hechicero_volcan.glb': 'Enemigo; sin validador de grupo asignado',
  'zorro.glb': 'Enemigo; sin validador de grupo asignado',
  // CDX-PN1-02 y CDX-PN1-03: validados por Codex en su entrega; el taller se aligera con scripts/blender/aligerar_taller_pescadores.py
  'estanque.glb': 'Kit del estanque de Codex unido por scripts/integrar_estanque.py; validado en work/codex-cdxpn1-02/ (validar.py) y en tests/render/cdx_pn1_02_estanque.test.ts',
  'taller_pescadores_iguanera_exterior.glb': 'Taller de Codex; validado en work/codex-cdxpn1-03/ (validar.py), aligerado con scripts/blender/aligerar_taller_pescadores.py',
  'taller_pescadores_iguanera_interior.glb': 'Taller de Codex; validado en work/codex-cdxpn1-03/ (validar.py), aligerado con scripts/blender/aligerar_taller_pescadores.py',
  // MASC-SKINS (creador, 2026-12-22): mascotas de Codex con seis aspectos; su validación está en la entrega
  'buho_skins.glb': 'Mascota de Codex con KHR_materials_variants; validada en work/codex-mascotas-skins/ (validar.py), sin validador en scripts/blender/',
  'tortuga_skins.glb': 'Mascota de Codex con KHR_materials_variants; validada en work/codex-mascotas-skins/ (validar.py), sin validador en scripts/blender/',
};

describe('JL-245: cobertura de validadores Blender para GLB', () => {
  let glbFiles: string[] = [];
  let validatorFiles: string[] = [];

  beforeAll(async () => {
    glbFiles = (await readdir(modelsDir))
      .filter((f) => f.endsWith('.glb'))
      .sort();

    validatorFiles = (await readdir(blenderDir))
      .filter((f) => f.startsWith('validar_') && f.endsWith('.py'))
      .sort();
  });

  it('tiene al menos un validador por GLB o una excepción documentada', () => {
    const uncovered: string[] = [];

    for (const glb of glbFiles) {
      const name = glb.replace('.glb', '');

      // 1. ¿Hay un validador directo?
      const directValidator = `validar_${name}.py`;
      if (validatorFiles.includes(directValidator)) {
        continue;
      }

      // 2. ¿Está en un grupo?
      if (GROUP_COVERED.has(glb)) {
        continue;
      }

      // 3. ¿Es una excepción documentada?
      if (EXCEPTIONS[glb]) {
        continue;
      }

      uncovered.push(glb);
    }

    expect(uncovered, 'GLB sin validador ni excepción').toEqual([]);
  });

  it('cada excepción existe como archivo', () => {
    for (const glb of Object.keys(EXCEPTIONS)) {
      expect(
        glbFiles.includes(glb),
        `${glb} está en EXCEPTIONS pero no existe en assets/models/`
      ).toBe(true);
    }
  });

  it('cada grupo cubierto existe como archivo', () => {
    for (const glb of GROUP_COVERED) {
      expect(
        glbFiles.includes(glb),
        `${glb} está en GROUP_COVERED pero no existe en assets/models/`
      ).toBe(true);
    }
  });

  it('la cobertura es mayoritaria', () => {
    const covered = glbFiles.length - Object.keys(EXCEPTIONS).length;
    expect(
      covered / glbFiles.length,
      `Solo ${covered}/${glbFiles.length} GLB con validador`
    ).toBeGreaterThan(0.7);
  });

  it('lista de excepciones con motivo', () => {
    // Esta prueba siempre pasa; su propósito es documentar la lista
    const summary = Object.entries(EXCEPTIONS)
      .map(([glb, motivo]) => `  ${glb}: ${motivo}`)
      .join('\n');
    expect(summary.length).toBeGreaterThan(0);
  });
});
