import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rpgRawFiles } from '../../src/data';

type ItemSource = { level: number; setId?: string };
type EnemySource = { level: number; lootTable: string | null };
type LootTableSource = { entries: { itemId: string }[] };

const raw = rpgRawFiles();
const items = (raw.items as { items: Record<string, ItemSource> }).items;
const enemies = (raw.enemies as { enemies: Record<string, EnemySource> }).enemies;
const tables = (raw.loot as { tables: Record<string, LootTableSource> }).tables;

const TONIC_EXCEPTIONS = 58; // 60 hasta el 2026-12-31: las dos de la cripta se cuentan aparte
const NAVIDAD_EXCEPTIONS = 78;
// Eran 934. EQ-HUECOS-01 (creador, 2026-12-30: «Sí, créalos») añade a esas mismas tablas los conjuntos de 85 a 200,
// y cada tabla la comparten enemigos de niveles distintos: 577 más. La huella de los demás enemigos no cambia.
// 2026-12-31 (creador: «hay bichos en la isla de navidad que no dropean partes de set»): los cuatro duendes sueltan
// también conjuntos de nivel 29 a 41, que son los que se llevan al llegar allí: 229 más.
const CRIPTA_EXCEPTIONS = 15;
// Ese mismo día («Zonas viejas»), los conjuntos de 132 a 192 que no caían en ningún sitio: 172 más.
const ISLA_EXCEPTIONS = 1912;
// 2026-12-31 (creador: «Zonas viejas»): las tablas de Chame a Ancón ganan conjuntos cercanos a su nivel
// (`scripts/balance/botinZonas.mjs`). Se cuentan aparte: la huella de las 457 de antes no cambia.
const ZONAS_EXCEPTIONS = 566;
const ZONAS_TABLE = /^(chame|boquete|cerro_punta|baru|darien|bocas|perlas|fortuna|ancon)_/;
const ZONAS_SET = /^(route|spec|learning)_\d\d|^bi_|^pot_/;

describe('JL-409: nivel de los objetos de botín', () => {
    it('mantiene identificadas todas las excepciones al margen de ±5', () => {
        const missing: string[] = [];
        const exceptions: string[] = [];

        // Navidad (2026-12-26): sus tres familias reutilizan tablas que ya existían; se cuentan aparte
        // para que la huella siga comprobando los enemigos de antes.
        const navidad: string[] = [];
        // 2026-12-31: los bichos de la cripta dejan la tabla de los esbirros y sueltan conjuntos de principiante.
        const cripta: string[] = [];
        const isNavidad = (id: string) => /^(juguete|pascua|frio)_/.test(id);
        // ISLA-NAV-01 (2026-12-28): las cuatro familias de la isla tienen tablas nuevas; también aparte.
        const isla: string[] = [];
        const isIsla = (id: string) => /^(nav_|don_cascabelon$|gran_pino_prendido$|espeja_nochebuena$|papa_nico$)/.test(id);
        const zonas: string[] = [];
        const isZonas = (table: string, itemId: string) => ZONAS_TABLE.test(table) && ZONAS_SET.test(items[itemId]!.setId ?? '');
        for (const [enemyId, enemy] of Object.entries(enemies)) {
            if (!enemy.lootTable) continue;

            const table = tables[enemy.lootTable];
            if (!table) {
                missing.push(`${enemyId}: tabla ${enemy.lootTable} inexistente`);
                continue;
            }

            for (const entry of table.entries) {
                const item = items[entry.itemId];
                if (!item) {
                    missing.push(`${enemyId}: objeto ${entry.itemId} inexistente`);
                    continue;
                }

                const delta = item.level - enemy.level;
                if (Math.abs(delta) > 5)
                    (enemyId.startsWith('cripta_') ? cripta : isIsla(enemyId) ? isla : isZonas(enemy.lootTable, entry.itemId) ? zonas : isNavidad(enemyId) ? navidad : exceptions).push([enemyId, enemy.level, enemy.lootTable, entry.itemId, item.level, delta].join('|'));
            }
        }

        // BAL-RECURSO (creador, 2026-12-09): todos los monstruos sueltan el tónico de
        // recurso (nivel 1), que vale a cualquier nivel porque recupera un % del máximo.
        // Esas excepciones se cuentan aparte (11 antes, 60 ahora); las otras 463 son las
        // mismas que antes (huella comprobada con los datos de 63cc3abb).
        const tonic = exceptions.filter((x) => x.split('|')[3] === 'resource_tonic');
        // PN1-14: el sato grande suelta lo mismo que el sato cimarrón, a su mismo nivel; sus
        // excepciones son exactamente las de `melee` y no entran en la huella.
        const big = exceptions.filter((x) => x.startsWith('sato_grande|') && x.split('|')[3] !== 'resource_tonic');
        const small = exceptions.filter((x) => x.startsWith('melee|') && x.split('|')[3] !== 'resource_tonic');
        expect(big.map((x) => x.replace(/^sato_grande\|/, ''))).toEqual(small.map((x) => x.replace(/^melee\|/, '')));
        const sortedExceptions = exceptions
            .filter((x) => x.split('|')[3] !== 'resource_tonic' && !x.startsWith('sato_grande|'))
            .sort();
        const fingerprint = createHash('sha256').update(sortedExceptions.join('\n')).digest('hex');

        expect(Object.keys(enemies), 'no se encontraron enemigos RPG').not.toHaveLength(0);
        expect(missing).toEqual([]);
        expect(navidad).toHaveLength(NAVIDAD_EXCEPTIONS);
        expect(cripta).toHaveLength(CRIPTA_EXCEPTIONS);
        expect(isla).toHaveLength(ISLA_EXCEPTIONS);
        expect(zonas).toHaveLength(ZONAS_EXCEPTIONS);
        // Las piezas añadidas nunca se alejan más de 10 niveles de quien las suelta.
        expect(zonas.filter((x) => Math.abs(Number(x.split('|')[5])) > 10)).toEqual([]);
        expect(tonic).toHaveLength(TONIC_EXCEPTIONS);
        // Eran 463: las 6 de la cripta se cuentan aparte desde el 2026-12-31. La huella es la de esas mismas 457
        // con los datos de e0d697ca: los demás enemigos no han cambiado.
        expect(sortedExceptions).toHaveLength(457);
        expect(fingerprint).toBe('ed718927d13ca0c6d4cee5af5204c90da529e46171eb14deb8d85d86d6955105');
    });
});
