/**
 * «Faltan unos 15 minutos»: el estimado del servidor redondeado hacia arriba a la siguiente marca
 * de 5 minutos, para no prometer de más. Es un aproximado: Gemini a veces tarda más.
 */
export function textoTiempoRestante(segundos?: number | null): string | null {
    if (segundos == null || segundos <= 0) return null;
    const minutos = segundos / 60;
    if (minutos <= 2) return "Ya casi termina";
    if (minutos <= 5) return "Faltan menos de 5 minutos";
    return `Faltan unos ${Math.ceil(minutos / 5) * 5} minutos`;
}
