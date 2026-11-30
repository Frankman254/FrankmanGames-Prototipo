export declare const FORBIDDEN_DIRS: string[];
export declare const OUTPUT_DIRS: string[];
/** Devuelve el directorio local excluido del que procede una entrada del build, si lo hay. */
export declare function excludedBuildInput(
    input: string,
    root: string,
): 'work' | 'reference_assets' | 'arte/omp-*' | null;
/** Problemas encontrados: copias de archivos vetados y textos que citan carpetas vetadas. */
export declare function findUnpublishable(root: string, forbidden?: string[], outputs?: string[]): string[];
