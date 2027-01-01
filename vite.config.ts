import { defineConfig } from 'vitest/config';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { editorSavePlugin } from './scripts/editorSave';
import { localMusicPlugin } from './scripts/localMusic';
import { excludedBuildInput } from './scripts/checkPublishable.mjs';
import { EDITOR_FILES, WATCH_IGNORED_FILES } from './src/editor/files';
import type { Plugin } from 'vite';

const projectRoot = dirname(fileURLToPath(import.meta.url));

const packageInputGuard: Plugin = {
    name: 'package-input-guard',
    apply: 'build',
    generateBundle() {
        const rejected = [...this.getModuleIds()]
            .map((id) => ({ id, directory: excludedBuildInput(id, projectRoot) }))
            .filter((input) => input.directory);
        if (rejected.length)
            this.error(
                `El build no puede incluir entradas de work/, reference_assets/ ni arte/omp-*: ${rejected
                    .map(({ id, directory }) => `${id} (${directory})`)
                    .join(', ')}`,
            );
    },
};

export default defineConfig({
    // Rutas relativas: el build se carga con file:// dentro de Electron.
    base: './',
    // Los assets públicos se incorporan mediante imports para que el guardián vea su origen.
    publicDir: false,
    // GLB: Vite no los reconoce como assets por defecto; sin esto, dev:web
    // los sirve sin MIME type y Babylon.js rechaza la carga (JL-166).
    assetsInclude: ['/**/*.glb', '/**/*.gltf'],
    // Guardado del modo edición: sólo con `vite serve` (npm run dev), nunca en el build.
    // Música de pruebas desde una carpeta fuera del repositorio: sólo en desarrollo.
    plugins: [packageInputGuard, editorSavePlugin(), localMusicPlugin()],
    // Ni el vigilante ni la búsqueda de dependencias entran en las copias de referencia, los
    // perfiles de Electron de las pruebas ni el ejecutable empaquetado: con ellos Vite se atasca.
    // Los JSON que guarda el editor y que se importan compilados (`WATCH_IGNORED_FILES`) tampoco:
    // el modo edición los aplica en caliente; si Vite los viera, recargaría la página entera.
    server: {
        port: 5173,
        strictPort: false,
        watch: {
            ignored: [
                '**/reference_assets/**',
                '**/work/**',
                '**/release/**',
                '**/dist/**',
                '**/dist-electron/**',
                '**/data/dungeons/*/floors/*.json',
                '**/data/maps/propios/*.json',
                '**/data/interiores/*.json',
                '**/data/maps/provinces/**/*.json',
                ...WATCH_IGNORED_FILES.map((f) => `**/${EDITOR_FILES[f]}`),
            ],
        },
    },
    // Babylon se sirve tal cual: sus sombreadores se importan bajo demanda y, si Vite los
    // preempaqueta, al reoptimizar en mitad de la partida cambia el hash y falla el import
    // («Failed to fetch dynamically imported module …depth.vertex…»).
    optimizeDeps: {
        entries: ['index.html', 'personajes.html'],
        exclude: ['@babylonjs/core', '@babylonjs/loaders', '@babylonjs/materials'],
    },
    // Los efectos WAV (src/audio/samples.ts) van incrustados como data URL: así
    // Electron no tiene que leerlos con fetch desde file://.
    build: {
        assetsInlineLimit: (file: string) =>
            file.includes('/src/audio/sfx/generated_original/') && file.endsWith('.wav') ? true : undefined,
    },
    test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
