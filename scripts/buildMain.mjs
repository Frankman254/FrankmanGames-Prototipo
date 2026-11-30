// Compila el proceso principal de Electron (TypeScript → CJS) con esbuild.
import { build } from 'esbuild';
import { excludedBuildInput } from './checkPublishable.mjs';

export async function buildMain() {
    const result = await build({
        entryPoints: { main: 'electron/main.ts', preload: 'electron/preload.ts' },
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node20',
        external: ['electron'],
        outdir: 'dist-electron',
        outExtension: { '.js': '.cjs' },
        metafile: true,
        logLevel: 'warning',
    });
    const rejected = Object.keys(result.metafile.inputs)
        .map((input) => ({ input, directory: excludedBuildInput(input, process.cwd()) }))
        .filter((entry) => entry.directory);
    if (rejected.length)
        throw new Error(
            `El bundle de Electron no puede incluir entradas de work/, reference_assets/ ni arte/omp-*: ${rejected
                .map(({ input, directory }) => `${input} (${directory})`)
                .join(', ')}`,
        );
}

if (process.argv[1]?.endsWith('buildMain.mjs')) {
    await buildMain();
}
