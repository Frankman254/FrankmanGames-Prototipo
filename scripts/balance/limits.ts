export function assertFiniteSimulationLimit(limit: number): void {
    if (!Number.isFinite(limit)) throw new RangeError('El límite de simulación debe ser finito');
}
