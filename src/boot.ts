// Arranque: primero la geometría de Blender, para que las vistas la usen sin esperar.
import { loadStaticModels } from './render/staticModels';
import { showStartupError } from './ui/startupError';
import { StartupSplash } from './ui/startupSplash';

const splash = new StartupSplash();

void loadStaticModels((f) => splash.models(f))
    .then(() => splash.game())
    .then(() => import('./main'))
    .then(() => splash.finish())
    .catch((err: unknown) => {
        console.error(err);
        showStartupError(err);
    });
