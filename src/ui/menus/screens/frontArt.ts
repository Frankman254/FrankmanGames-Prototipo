// Ilustración propia de Iguanera registrada en el catálogo de arte del juego.
import coast from '/assets/art/carga/iguanera.jpg?url';

export function frontBackdrop(screen: HTMLElement, background = coast): HTMLElement {
    screen.style.setProperty('--front-background', `url(${JSON.stringify(background)})`);
    return screen;
}

/** Firma visual compartida por la selección y el creador. */
export function compassMark(): string {
    return '<svg viewBox="0 0 48 48" aria-hidden="true" class="front-compass"><circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M24 2 28 19 46 24 28 28 24 46 20 28 2 24 20 19Z" fill="currentColor"/><path d="M24 2 24 24 46 24 24 28 24 46 20 24 2 24 24 19Z" fill="#754c28"/><circle cx="24" cy="24" r="3" fill="#fff2be"/></svg>';
}
