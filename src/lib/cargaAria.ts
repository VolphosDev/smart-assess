/** Tiempos y frases de la pantalla de carga de la charla (CargaConAria). */

/** Una charla en vivo tarda unos 20 s (artículo 2, D1): con esta curva Aria va por el 82 % a los 20 s. */
const CONSTANTE_S = 9;
const TOPE = 0.92;
/** Más allá de esto la carga es más lenta de lo normal: Aria se sienta a leer y lo dice. */
export const SEGUNDOS_LENTA = 25;
export const CIERRE_MS = 500;
export const LECTURA_MS = 650;

export const FRASES_PRIMARIA = ["Estoy leyendo el material de tu profe", "Afilando mis preguntas", "Buscando algo que te rete", "Ya casi, no te vayas"];
export const FRASES_SECUNDARIA = ["Revisando el material de tu profe", "Armando preguntas que te reten", "Ajustando el nivel", "Un momento más"];
export const LENTA_PRIMARIA = ["Este tema está largo, ya casi", "Sigo leyendo, no me olvido de ti"];
export const LENTA_SECUNDARIA = ["El tema es largo, ya casi", "Sigo en eso, no te vayas"];

/**
 * Avance que se muestra a los t segundos. No es el avance real (el servidor no lo informa): sube
 * rápido al principio y frena cerca de los libros, sin llegar nunca antes de que estén las preguntas.
 */
export function avanceEstimado(segundos: number): number {
    return TOPE * (1 - Math.exp(-Math.max(0, segundos) / CONSTANTE_S));
}
