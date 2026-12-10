// HADA-01: datos del hada guía y de las luces de prueba (PROPUESTA, `data/fairy.json`).
import fairyJson from '../../data/fairy.json';
import type { FairyDef } from './fairyFollow';

export const FAIRY: FairyDef = fairyJson as unknown as FairyDef;
