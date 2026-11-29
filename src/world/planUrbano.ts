import villaRaspaduraJson from '../../data/urbanismo/villa_raspadura.json';
import { calleAncho, insideLot, type Calle, type Lote, type Urbanizacion } from './urbanizacion';

export interface PuntoUrbano {
    x: number;
    y: number;
}

export interface RectanguloUrbano {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

export type FrenteUrbano = 'N' | 'S' | 'E' | 'W';

export interface PerfilViaUrbana {
    calzada: number;
    cordon: number;
    grama: number;
    acera: number;
}

export interface ViaUrbanaDef {
    id: string;
    clase: string;
    cerrada?: boolean;
    puntos: [number, number][];
}

export interface ManzanaUrbanaDef extends RectanguloUrbano {
    id: string;
    frente: FrenteUrbano;
    lotes: number;
    retiro: number;
    uso?: string;
}

export interface PuertaUrbana {
    id: string;
    x: number;
    y: number;
    via: string;
}

export interface AreaUrbana extends RectanguloUrbano {
    id: string;
}

export interface PlanUrbanoPlantilla {
    nombre: string;
    limite: RectanguloUrbano;
    perfiles: Record<string, PerfilViaUrbana>;
    plaza: { id: string } & RectanguloUrbano;
    vias: ViaUrbanaDef[];
    puertas: PuertaUrbana[];
    manzanas: ManzanaUrbanaDef[];
    arboledas: AreaUrbana[];
    reglas: {
        loteMinimo: { ancho: number; fondo: number };
        arbolesSoloEn: string[];
        nadaEnCalzada: boolean;
    };
}

export interface SegmentoViaUrbana {
    id: string;
    viaId: string;
    clase: string;
    desde: PuntoUrbano;
    hasta: PuntoUrbano;
    anchoCalzada: number;
    anchoTotal: number;
}

export interface CruceUrbano extends PuntoUrbano {
    vias: string[];
}

export interface ManzanaUrbana extends RectanguloUrbano {
    id: string;
    frente: FrenteUrbano;
    retiro: number;
    uso?: string;
}

export interface LoteUrbano extends RectanguloUrbano {
    id: string;
    manzanaId: string;
    frente: FrenteUrbano;
    ancho: number;
    fondo: number;
    retiro: number;
    uso?: string;
}

export interface PlanoUrbano {
    nombre: string;
    limite: RectanguloUrbano;
    plaza: { id: string } & RectanguloUrbano;
    perfiles: Record<string, PerfilViaUrbana>;
    vias: SegmentoViaUrbana[];
    cruces: CruceUrbano[];
    manzanas: ManzanaUrbana[];
    lotes: LoteUrbano[];
    puertas: PuertaUrbana[];
    arboledas: AreaUrbana[];
    loteMinimo: { ancho: number; fondo: number };
}

export interface ErrorPlanoUrbano {
    codigo: string;
    elemento: string;
}

export interface UbicacionUrbana extends PuntoUrbano {
    id: string;
}

export interface ColocacionesUrbanas {
    arboles?: UbicacionUrbana[];
    piedras?: UbicacionUrbana[];
}

const EPSILON = 1e-6;
const plantillaVilla = villaRaspaduraJson as unknown as PlanUrbanoPlantilla;

export const VILLA_RASPADURA: PlanUrbanoPlantilla = plantillaVilla;

export function crearPlanUrbano(plantilla: PlanUrbanoPlantilla = VILLA_RASPADURA): PlanoUrbano {
    const vias = segmentosDeVias(plantilla);
    const manzanas: ManzanaUrbana[] = plantilla.manzanas.map((manzana) => ({
        id: manzana.id,
        x0: manzana.x0,
        y0: manzana.y0,
        x1: manzana.x1,
        y1: manzana.y1,
        frente: manzana.frente,
        retiro: manzana.retiro,
        ...(manzana.uso ? { uso: manzana.uso } : {}),
    }));

    return {
        nombre: plantilla.nombre,
        limite: { ...plantilla.limite },
        plaza: { ...plantilla.plaza },
        perfiles: Object.fromEntries(
            Object.entries(plantilla.perfiles).map(([clase, perfil]) => [clase, { ...perfil }]),
        ),
        vias,
        cruces: calcularCruces(vias),
        manzanas,
        lotes: plantilla.manzanas.flatMap(dividirManzana),
        puertas: plantilla.puertas.map((puerta) => ({ ...puerta })),
        arboledas: plantilla.arboledas.map((arboleda) => ({ ...arboleda })),
        loteMinimo: { ...plantilla.reglas.loteMinimo },
    };
}

export function validarPlanUrbano(plano: PlanoUrbano): ErrorPlanoUrbano[] {
    const errores: ErrorPlanoUrbano[] = [];

    if (!rectanguloValido(plano.limite)) errores.push({ codigo: 'limite-invalido', elemento: plano.nombre });
    for (const via of plano.vias) {
        if (
            !puntoValido(via.desde) ||
            !puntoValido(via.hasta) ||
            !Number.isFinite(via.anchoCalzada) ||
            via.anchoCalzada <= 0 ||
            !Number.isFinite(via.anchoTotal) ||
            via.anchoTotal < via.anchoCalzada
        ) {
            errores.push({ codigo: 'via-invalida', elemento: via.id });
        }
    }

    for (const lote of plano.lotes) {
        if (
            !rectanguloValido(lote) ||
            !Number.isFinite(lote.retiro) ||
            lote.retiro < 0 ||
            lote.ancho + EPSILON < plano.loteMinimo.ancho ||
            lote.fondo + EPSILON < plano.loteMinimo.fondo
        ) {
            errores.push({ codigo: 'lote-invalido', elemento: lote.id });
        }
        if (!frenteConectado(lote, plano.vias)) errores.push({ codigo: 'lote-sin-calle', elemento: lote.id });
        if (loteSobreCalzada(lote, plano.vias)) errores.push({ codigo: 'lote-sobre-calzada', elemento: lote.id });
    }

    for (let i = 0; i < plano.lotes.length; i++) {
        for (let j = i + 1; j < plano.lotes.length; j++) {
            if (rectangulosSeSolapan(plano.lotes[i]!, plano.lotes[j]!)) {
                errores.push({ codigo: 'lotes-solapados', elemento: `${plano.lotes[i]!.id}/${plano.lotes[j]!.id}` });
            }
        }
    }

    errores.push(...validarConectividad(plano));
    return errores;
}

export function validarColocacionesUrbano(plano: PlanoUrbano, colocaciones: ColocacionesUrbanas): ErrorPlanoUrbano[] {
    const errores: ErrorPlanoUrbano[] = [];
    const urbanizacion: Urbanizacion = {
        calles: [],
        lotes: plano.lotes.map((lote): Lote => ({
            id: lote.id,
            x0: lote.x0,
            y0: lote.y0,
            ancho: lote.x1 - lote.x0,
            fondo: lote.y1 - lote.y0,
            retiro: lote.retiro,
            modelo: lote.uso ?? '',
        })),
    };

    for (const arbol of colocaciones.arboles ?? []) {
        if (!puntoEnLimite(arbol, plano.limite)) errores.push({ codigo: 'arbol-fuera-del-limite', elemento: arbol.id });
        if (!enArboleda(plano, arbol) && !enGramaDeAvenida(plano, arbol)) {
            errores.push({ codigo: 'arbol-fuera-de-zona-verde', elemento: arbol.id });
        }
        if (insideLot(arbol.x, arbol.y, urbanizacion)) errores.push({ codigo: 'arbol-en-lote', elemento: arbol.id });
        if (enCalzada(arbol, plano.vias)) errores.push({ codigo: 'arbol-en-calzada', elemento: arbol.id });
    }

    for (const piedra of colocaciones.piedras ?? []) {
        if (!puntoEnLimite(piedra, plano.limite))
            errores.push({ codigo: 'piedra-fuera-del-limite', elemento: piedra.id });
        if (insideLot(piedra.x, piedra.y, urbanizacion))
            errores.push({ codigo: 'piedra-en-lote', elemento: piedra.id });
        if (enDerechoDeVia(piedra, plano.vias)) errores.push({ codigo: 'piedra-en-calle', elemento: piedra.id });
    }
    return errores;
}

function segmentosDeVias(plantilla: PlanUrbanoPlantilla): SegmentoViaUrbana[] {
    const segmentos: SegmentoViaUrbana[] = [];
    for (const via of plantilla.vias) {
        const perfil = plantilla.perfiles[via.clase];
        if (!perfil || via.puntos.length < 2) continue;
        const anchoTotal = calleAncho({ id: via.id, x0: 0, x1: 1, y: 0, ...perfil } satisfies Calle);
        const puntos = via.puntos.map(([x, y]) => ({ x, y }));
        const pares: [PuntoUrbano, PuntoUrbano][] = [];
        for (let i = 1; i < puntos.length; i++) pares.push([puntos[i - 1]!, puntos[i]!]);
        if (via.cerrada) pares.push([puntos[puntos.length - 1]!, puntos[0]!]);
        pares.forEach(([desde, hasta], index) => {
            segmentos.push({
                id: `${via.id}:${index}`,
                viaId: via.id,
                clase: via.clase,
                desde,
                hasta,
                anchoCalzada: perfil.calzada,
                anchoTotal,
            });
        });
    }
    return segmentos;
}

function dividirManzana(manzana: ManzanaUrbanaDef): LoteUrbano[] {
    const divideX = manzana.frente === 'N' || manzana.frente === 'S';
    const longitud = divideX ? manzana.x1 - manzana.x0 : manzana.y1 - manzana.y0;
    const tramo = longitud / manzana.lotes;
    return Array.from({ length: manzana.lotes }, (_, index) => {
        const x0 = divideX ? manzana.x0 + tramo * index : manzana.x0;
        const x1 = divideX ? manzana.x0 + tramo * (index + 1) : manzana.x1;
        const y0 = divideX ? manzana.y0 : manzana.y0 + tramo * index;
        const y1 = divideX ? manzana.y1 : manzana.y0 + tramo * (index + 1);
        return {
            id: `${manzana.id}_${index + 1}`,
            manzanaId: manzana.id,
            x0,
            y0,
            x1,
            y1,
            ancho: x1 - x0,
            fondo: y1 - y0,
            frente: manzana.frente,
            retiro: manzana.retiro,
            ...(manzana.uso ? { uso: manzana.uso } : {}),
        };
    });
}

function calcularCruces(vias: SegmentoViaUrbana[]): CruceUrbano[] {
    const cruces = new Map<string, CruceUrbano>();
    for (let i = 0; i < vias.length; i++) {
        for (let j = i + 1; j < vias.length; j++) {
            const a = vias[i]!;
            const b = vias[j]!;
            for (const punto of intersecciones(a, b)) {
                const clave = `${Math.round(punto.x / EPSILON)},${Math.round(punto.y / EPSILON)}`;
                const cruce = cruces.get(clave) ?? { ...punto, vias: [] };
                if (!cruce.vias.includes(a.viaId)) cruce.vias.push(a.viaId);
                if (!cruce.vias.includes(b.viaId)) cruce.vias.push(b.viaId);
                cruces.set(clave, cruce);
            }
        }
    }
    return [...cruces.values()].filter((cruce) => cruce.vias.length > 1);
}

function validarConectividad(plano: PlanoUrbano): ErrorPlanoUrbano[] {
    const idsVias = [...new Set(plano.vias.map((via) => via.viaId))];
    const grafo = new Map(idsVias.map((id) => [id, new Set<string>()]));
    for (let i = 0; i < plano.vias.length; i++) {
        for (let j = i + 1; j < plano.vias.length; j++) {
            const a = plano.vias[i]!;
            const b = plano.vias[j]!;
            if (a.viaId === b.viaId || !viasConectadas(a, b)) continue;
            grafo.get(a.viaId)?.add(b.viaId);
            grafo.get(b.viaId)?.add(a.viaId);
        }
    }

    const errores: ErrorPlanoUrbano[] = [];
    if (plano.puertas.length === 0) return [{ codigo: 'sin-puertas', elemento: plano.nombre }];
    for (const puerta of plano.puertas) {
        const inicial = plano.vias.find((via) => via.viaId === puerta.via);
        if (!inicial) {
            errores.push({ codigo: 'puerta-sin-via', elemento: puerta.id });
            continue;
        }
        if (
            !plano.vias.some(
                (via) =>
                    via.viaId === puerta.via && distanciaPuntoSegmento(puerta, via) <= via.anchoTotal / 2 + EPSILON,
            )
        ) {
            errores.push({ codigo: 'puerta-fuera-de-via', elemento: puerta.id });
            continue;
        }
        const alcanzables = recorrerGrafo(puerta.via, grafo);
        for (const viaId of idsVias) {
            if (!alcanzables.has(viaId))
                errores.push({ codigo: 'plano-desconectado', elemento: `${puerta.id}/${viaId}` });
        }
    }
    return errores;
}

function recorrerGrafo(inicial: string, grafo: Map<string, Set<string>>): Set<string> {
    const vistos = new Set([inicial]);
    const pendientes = [inicial];
    while (pendientes.length > 0) {
        const actual = pendientes.shift()!;
        for (const vecino of grafo.get(actual) ?? []) {
            if (vistos.has(vecino)) continue;
            vistos.add(vecino);
            pendientes.push(vecino);
        }
    }
    return vistos;
}

function frenteConectado(lote: LoteUrbano, vias: SegmentoViaUrbana[]): boolean {
    const [desde, hasta] = segmentoFrontal(lote);
    const centro = { x: (desde.x + hasta.x) / 2, y: (desde.y + hasta.y) / 2 };
    return vias.some((via) => puntoSobreVia(centro, via, via.anchoTotal / 2));
}

function segmentoFrontal(lote: LoteUrbano): [PuntoUrbano, PuntoUrbano] {
    switch (lote.frente) {
        case 'N':
            return [
                { x: lote.x0, y: lote.y0 },
                { x: lote.x1, y: lote.y0 },
            ];
        case 'S':
            return [
                { x: lote.x0, y: lote.y1 },
                { x: lote.x1, y: lote.y1 },
            ];
        case 'E':
            return [
                { x: lote.x1, y: lote.y0 },
                { x: lote.x1, y: lote.y1 },
            ];
        case 'W':
            return [
                { x: lote.x0, y: lote.y0 },
                { x: lote.x0, y: lote.y1 },
            ];
    }
}

function loteSobreCalzada(lote: LoteUrbano, vias: SegmentoViaUrbana[]): boolean {
    const rectangulo = { x0: lote.x0, y0: lote.y0, x1: lote.x1, y1: lote.y1 };
    return vias.some((via) => {
        const distancia = distanciaSegmentoRectangulo(via.desde, via.hasta, rectangulo);
        if (distancia >= via.anchoCalzada / 2 - EPSILON) return false;
        return !tocaSoloEsquina(via, rectangulo);
    });
}

function tocaSoloEsquina(via: SegmentoViaUrbana, rectangulo: RectanguloUrbano): boolean {
    const esquinas = [
        { x: rectangulo.x0, y: rectangulo.y0 },
        { x: rectangulo.x1, y: rectangulo.y0 },
        { x: rectangulo.x0, y: rectangulo.y1 },
        { x: rectangulo.x1, y: rectangulo.y1 },
    ];
    const extremoEnEsquina = [via.desde, via.hasta].some((extremo) =>
        esquinas.some((esquina) => distanciaPuntos(extremo, esquina) <= EPSILON),
    );
    return extremoEnEsquina && !segmentoEntraEnRectangulo(via.desde, via.hasta, rectangulo);
}

function segmentoEntraEnRectangulo(a: PuntoUrbano, b: PuntoUrbano, rectangulo: RectanguloUrbano): boolean {
    const interior = {
        x0: rectangulo.x0 + EPSILON,
        y0: rectangulo.y0 + EPSILON,
        x1: rectangulo.x1 - EPSILON,
        y1: rectangulo.y1 - EPSILON,
    };
    const intervalo = recortarSegmento(a, b, interior);
    return intervalo !== null && intervalo[1] - intervalo[0] > EPSILON;
}

function recortarSegmento(a: PuntoUrbano, b: PuntoUrbano, r: RectanguloUrbano): [number, number] | null {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    let inicio = 0;
    let fin = 1;
    const limites: [number, number][] = [
        [-dx, a.x - r.x0],
        [dx, r.x1 - a.x],
        [-dy, a.y - r.y0],
        [dy, r.y1 - a.y],
    ];
    for (const [p, q] of limites) {
        if (Math.abs(p) < EPSILON) {
            if (q < 0) return null;
            continue;
        }
        const t = q / p;
        if (p < 0) inicio = Math.max(inicio, t);
        else fin = Math.min(fin, t);
        if (inicio > fin) return null;
    }
    return [inicio, fin];
}

function viasConectadas(a: SegmentoViaUrbana, b: SegmentoViaUrbana): boolean {
    const limite = (a.anchoTotal + b.anchoTotal) / 2;
    return distanciaSegmentos(a.desde, a.hasta, b.desde, b.hasta) <= limite + EPSILON;
}

function enArboleda(plano: PlanoUrbano, punto: PuntoUrbano): boolean {
    return plano.arboledas.some(
        (area) => punto.x >= area.x0 && punto.x <= area.x1 && punto.y >= area.y0 && punto.y <= area.y1,
    );
}

function enGramaDeAvenida(plano: PlanoUrbano, punto: PuntoUrbano): boolean {
    return plano.vias.some((via) => {
        if (via.clase !== 'avenida') return false;
        const distancia = distanciaPuntoSegmento(punto, via);
        const bordeInterior = via.anchoCalzada / 2 + (plano.perfiles[via.clase]?.cordon ?? 0);
        const bordeExterior = bordeInterior + (plano.perfiles[via.clase]?.grama ?? 0);
        return distancia >= bordeInterior - EPSILON && distancia <= bordeExterior + EPSILON;
    });
}

function enCalzada(punto: PuntoUrbano, vias: SegmentoViaUrbana[]): boolean {
    return vias.some((via) => distanciaPuntoSegmento(punto, via) <= via.anchoCalzada / 2 + EPSILON);
}

function enDerechoDeVia(punto: PuntoUrbano, vias: SegmentoViaUrbana[]): boolean {
    return vias.some((via) => distanciaPuntoSegmento(punto, via) <= via.anchoTotal / 2 + EPSILON);
}

function puntoEnLimite(punto: PuntoUrbano, limite: RectanguloUrbano): boolean {
    return punto.x >= limite.x0 && punto.x <= limite.x1 && punto.y >= limite.y0 && punto.y <= limite.y1;
}

function puntoSobreVia(punto: PuntoUrbano, via: SegmentoViaUrbana, radio: number): boolean {
    const dx = via.hasta.x - via.desde.x;
    const dy = via.hasta.y - via.desde.y;
    if (Math.abs(dx) <= EPSILON) {
        return (
            Math.abs(punto.x - via.desde.x) <= radio + EPSILON &&
            punto.y >= Math.min(via.desde.y, via.hasta.y) - radio - EPSILON &&
            punto.y <= Math.max(via.desde.y, via.hasta.y) + radio + EPSILON
        );
    }
    if (Math.abs(dy) <= EPSILON) {
        return (
            Math.abs(punto.y - via.desde.y) <= radio + EPSILON &&
            punto.x >= Math.min(via.desde.x, via.hasta.x) - radio - EPSILON &&
            punto.x <= Math.max(via.desde.x, via.hasta.x) + radio + EPSILON
        );
    }
    return distanciaPuntoSegmento(punto, via) <= radio + EPSILON;
}

function rectanguloValido(r: RectanguloUrbano): boolean {
    return [r.x0, r.y0, r.x1, r.y1].every(Number.isFinite) && r.x0 < r.x1 && r.y0 < r.y1;
}

function puntoValido(punto: PuntoUrbano): boolean {
    return Number.isFinite(punto.x) && Number.isFinite(punto.y);
}

function rectangulosSeSolapan(a: RectanguloUrbano, b: RectanguloUrbano): boolean {
    return a.x0 < b.x1 - EPSILON && a.x1 > b.x0 + EPSILON && a.y0 < b.y1 - EPSILON && a.y1 > b.y0 + EPSILON;
}

function distanciaSegmentoRectangulo(a: PuntoUrbano, b: PuntoUrbano, r: RectanguloUrbano): number {
    if (recortarSegmento(a, b, r) !== null) return 0;
    const esquinas = [
        { x: r.x0, y: r.y0 },
        { x: r.x1, y: r.y0 },
        { x: r.x0, y: r.y1 },
        { x: r.x1, y: r.y1 },
    ];
    return Math.min(
        distanciaPuntoRectangulo(a, r),
        distanciaPuntoRectangulo(b, r),
        ...esquinas.map((esquina) => distanciaPuntoSegmento(esquina, { desde: a, hasta: b })),
    );
}

function distanciaPuntoRectangulo(punto: PuntoUrbano, r: RectanguloUrbano): number {
    const x = Math.max(r.x0, Math.min(r.x1, punto.x));
    const y = Math.max(r.y0, Math.min(r.y1, punto.y));
    return distanciaPuntos(punto, { x, y });
}

function distanciaPuntoSegmento(punto: PuntoUrbano, segmento: Pick<SegmentoViaUrbana, 'desde' | 'hasta'>): number {
    const dx = segmento.hasta.x - segmento.desde.x;
    const dy = segmento.hasta.y - segmento.desde.y;
    const largo2 = dx * dx + dy * dy;
    const t =
        largo2 === 0
            ? 0
            : Math.max(
                  0,
                  Math.min(1, ((punto.x - segmento.desde.x) * dx + (punto.y - segmento.desde.y) * dy) / largo2),
              );
    return distanciaPuntos(punto, { x: segmento.desde.x + t * dx, y: segmento.desde.y + t * dy });
}

function distanciaSegmentos(a: PuntoUrbano, b: PuntoUrbano, c: PuntoUrbano, d: PuntoUrbano): number {
    if (intersecciones({ desde: a, hasta: b }, { desde: c, hasta: d }).length > 0) return 0;
    return Math.min(
        distanciaPuntoSegmento(a, { desde: c, hasta: d }),
        distanciaPuntoSegmento(b, { desde: c, hasta: d }),
        distanciaPuntoSegmento(c, { desde: a, hasta: b }),
        distanciaPuntoSegmento(d, { desde: a, hasta: b }),
    );
}

function intersecciones(
    a: Pick<SegmentoViaUrbana, 'desde' | 'hasta'>,
    b: Pick<SegmentoViaUrbana, 'desde' | 'hasta'>,
): PuntoUrbano[] {
    const r = { x: a.hasta.x - a.desde.x, y: a.hasta.y - a.desde.y };
    const s = { x: b.hasta.x - b.desde.x, y: b.hasta.y - b.desde.y };
    const divisor = cruz(r, s);
    const q = { x: b.desde.x - a.desde.x, y: b.desde.y - a.desde.y };
    if (Math.abs(divisor) <= EPSILON) {
        if (Math.abs(cruz(q, r)) > EPSILON) return [];
        return [a.desde, a.hasta, b.desde, b.hasta].filter(
            (punto) => puntoEnSegmento(punto, a.desde, a.hasta) && puntoEnSegmento(punto, b.desde, b.hasta),
        );
    }
    const t = cruz(q, s) / divisor;
    const u = cruz(q, r) / divisor;
    if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON) return [];
    return [{ x: a.desde.x + t * r.x, y: a.desde.y + t * r.y }];
}

function puntoEnSegmento(punto: PuntoUrbano, a: PuntoUrbano, b: PuntoUrbano): boolean {
    if (Math.abs(cruz({ x: punto.x - a.x, y: punto.y - a.y }, { x: b.x - a.x, y: b.y - a.y })) > EPSILON) return false;
    return (
        punto.x >= Math.min(a.x, b.x) - EPSILON &&
        punto.x <= Math.max(a.x, b.x) + EPSILON &&
        punto.y >= Math.min(a.y, b.y) - EPSILON &&
        punto.y <= Math.max(a.y, b.y) + EPSILON
    );
}

function cruz(a: PuntoUrbano, b: PuntoUrbano): number {
    return a.x * b.y - a.y * b.x;
}

function distanciaPuntos(a: PuntoUrbano, b: PuntoUrbano): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}
