// Vigila el tamaño de un elemento y avisa en el fotograma siguiente, una vez por fotograma.
// Recolocar algo dentro del propio aviso cambia tamaños mientras el navegador los reparte, y
// entonces lanza «ResizeObserver loop completed with undelivered notifications».
export function resizeWatch(changed: () => void): ResizeObserver {
    let waiting = false;
    return new ResizeObserver(() => {
        if (waiting) return;
        waiting = true;
        requestAnimationFrame(() => {
            waiting = false;
            changed();
        });
    });
}
