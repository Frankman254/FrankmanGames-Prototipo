import '../../src/ui/styles/menus.css';
import '../../src/ui/styles/ventanas.css';
import { LoadingScreen } from '../../src/ui/loadingScreen';

const params = new URLSearchParams(location.search);
const zone = params.get('zone') ?? 'iguanera';
const titles: Record<string, string> = {
    iguanera: 'Iguanera',
    pedasol: 'Pedasol',
    sabanas: 'Sabanas',
};

document.body.style.margin = '0';
document.body.style.background = '#120e0c';

const hold = new Promise<void>((resolve) => setTimeout(resolve, 10_000));
const screen = new LoadingScreen({
    busy: () => 0,
    ready: () => hold,
    pause: () => undefined,
});

void screen.run(
    {
        kicker: 'Viajando a',
        title: titles[zone] ?? zone,
        sub: 'Rebanada 1–10',
        zone,
    },
    () => undefined,
);
