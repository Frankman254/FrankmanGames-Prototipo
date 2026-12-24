// Arranque: primero la geometría de Blender, para que las vistas la usen sin esperar.
import { loadStaticModels } from './render/staticModels';
import { turnFree } from './render/modelContainer';
import { showStartupError } from './ui/startupError';
import { StartupSplash } from './ui/startupSplash';

/** Lo que la portada de carga espera, como mucho, a que el personaje del título esté puesto. */
const CHARACTER_WAIT_MS = 2500;
const splash = new StartupSplash();

void loadStaticModels((f) => splash.models(f))
    .then(() => splash.game())
    .then(() => import('./main'))
    .then(() => Promise.race([turnFree(), new Promise((r) => setTimeout(r, CHARACTER_WAIT_MS))]))
    .then(() => splash.finish())
    .catch((err: unknown) => {
        console.error(err);
        showStartupError(err);
    });
