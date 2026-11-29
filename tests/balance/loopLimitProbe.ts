import { buildData, openField, rawData } from '../../scripts/balance/data';
import { farmRun, fishRun } from '../../scripts/balance/economy';
import { runFiel } from '../../scripts/balance/fiel';
import { makeSession, runScenario } from '../../scripts/balance/scenarios';
import { runZoneWithSession, ZONE_FULL } from '../../scripts/balance/zones';

const data = buildData(rawData());
const target = process.argv[process.argv.length - 1];

try {
    switch (target) {
        case 'farm':
            farmRun(data, 'ember_vanguard', 'medio', 1, Infinity);
            break;
        case 'fish':
            fishRun(data, 0.8, 1, Infinity);
            break;
        case 'scenario':
            runScenario(data, {
                scenario: { id: 'sin-enemigos', label: 'Sin enemigos', kind: 'grupo', spawns: [], limit: Infinity },
                classId: 'ember_vanguard',
                skill: 'medio',
                prep: 'inicial',
                seed: 1,
            });
            break;
        case 'zone':
            runZoneWithSession(
                data,
                data.zones.zones.find((zone) => zone.id === 'azuero')!,
                makeSession(data, 'ember_vanguard', 'inicial', 1),
                'medio',
                1,
                { ...ZONE_FULL, group: 0, limit: Infinity },
            );
            break;
        case 'fiel':
            runFiel(openField(data), {
                classId: 'ember_vanguard',
                foe: { id: 'melee', role: 'normal' },
                count: 0,
                profile: 'sin_puntos',
                skill: 'medio',
                seed: 1,
                limit: Infinity,
            });
            break;
        default:
            throw new Error(`Unknown probe target: ${target}`);
    }
} catch (error) {
    if (error instanceof RangeError && error.message === 'El límite de simulación debe ser finito') {
        console.log('Infinite simulation limit rejected');
    } else {
        throw error;
    }
}
