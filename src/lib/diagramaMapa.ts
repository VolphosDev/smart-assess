/**
 * Acomodo de un mapa conceptual a la manera de Novak y Cañas (2008): una jerarquía, de lo general
 * a lo particular, más unos pocos enlaces cruzados entre ramas.
 *
 * 1. Cada concepto cuelga de un solo concepto más general (su «padre»): se recorre el mapa desde
 *    las raíces siguiendo la dirección de las relaciones. Lo que queda fuera de ese árbol son los
 *    enlaces cruzados, que se dibujan punteados y sin frase hasta que el lector se fija en ellos.
 * 2. Bajo cada concepto, sus hijos se agrupan por frase de enlace: la frase aparece una vez y de
 *    ella salen las ramas ("El agua — se encuentra en → sólido / líquido / gaseoso").
 * 3. El árbol se dibuja ordenado (cada padre centrado sobre sus hijos). Un grupo de muchas hojas se
 *    acomoda en filas escalonadas, para que el mapa no se estire de lado.
 * 4. Si hay varios árboles (varios temas), se colocan en bandas que no pasan del ancho máximo.
 */

export interface NodoEntrada { id: string; lineas: string[]; prioridad?: number }
export interface RelacionEntrada { desde: string; hacia: string; etiqueta?: string }

export interface Caja { id: string; x: number; y: number; ancho: number; alto: number; lineas: string[] }
export interface Enlace {
    desde: string;
    hacia: string;
    etiqueta: string;
    puntos: { x: number; y: number }[];
    /** Centro de la frase de enlace, si se dibuja (compartida entre hermanos con la misma frase). */
    etiquetaEn?: { x: number; y: number; ancho: number };
    /** Enlace cruzado entre ramas: punteado, con la frase solo al enfocarlo. */
    cruzado?: boolean;
    /** El concepto de abajo apunta al de arriba ("Hielo — es ejemplo de → Estado sólido"). */
    haciaArriba?: boolean;
}

export const ANCHO_CAJA = 150;
const SEP = 22;
const ALTO_LINEA = 16;
const BAJADA_CON_FRASE = 74;
const BAJADA_SIN_FRASE = 40;
const ENTRE_FILAS_DE_HOJAS = 22;
const HOJAS_POR_FILA = 4;
// Ancho de una banda: con más, el mapa se achica tanto en el panel que la letra no se lee.
const ANCHO_MAXIMO = 780;
const MARGEN = 24;

export const altoCaja = (lineas: string[]) => 20 + lineas.length * ALTO_LINEA;
export const anchoEtiqueta = (texto: string) => Math.min(176, Math.max(44, texto.length * 6.3 + 18));

/** Padre de cada concepto en la jerarquía; las relaciones que no son del árbol, aparte. */
export function jerarquia(nodos: NodoEntrada[], rel: RelacionEntrada[]) {
    const ids = nodos.map((n) => n.id);
    const prioridad = new Map(nodos.map((n, i) => [n.id, (n.prioridad ?? 0) * 1000 - i]));
    const salen = new Map<string, RelacionEntrada[]>(ids.map((i) => [i, []]));
    const entran = new Map<string, number>(ids.map((i) => [i, 0]));
    rel.forEach((r) => { salen.get(r.desde)!.push(r); entran.set(r.hacia, entran.get(r.hacia)! + 1); });
    const alcance = (i: string) => salen.get(i)!.length;
    const padre = new Map<string, RelacionEntrada | null>();
    const recorrer = (raiz: string) => {
        padre.set(raiz, null);
        const cola = [raiz];
        while (cola.length) {
            const u = cola.shift()!;
            const hijos = [...salen.get(u)!].sort((a, b) => (prioridad.get(b.hacia)! - prioridad.get(a.hacia)!));
            for (const r of hijos) {
                if (padre.has(r.hacia)) continue;
                padre.set(r.hacia, r);
                cola.push(r.hacia);
            }
        }
    };
    // Raíces: lo que nadie explica, empezando por lo que más explica.
    const porImportancia = (a: string, b: string) => alcance(b) - alcance(a) || prioridad.get(b)! - prioridad.get(a)!;
    ids.filter((i) => entran.get(i) === 0).sort(porImportancia).forEach((i) => { if (!padre.has(i)) recorrer(i); });
    // Lo que quedó en ciclos: se empieza por el que más relaciones tiene.
    while (padre.size < ids.length) {
        const resto = ids.filter((i) => !padre.has(i)).sort(porImportancia);
        recorrer(resto[0]);
    }
    // Un concepto que nadie explica y que solo apunta a conceptos ya ubicados (un ejemplo, una
    // parte) cuelga debajo de aquel al que apunta, con la flecha hacia arriba: así lo pone Novak.
    const tieneHijos = (i: string) => [...padre.values()].some((r) => r && r.desde === i);
    const colgados = new Set<RelacionEntrada>();
    for (const i of ids) {
        if (padre.get(i) !== null || tieneHijos(i) || !salen.get(i)!.length) continue;
        const r = salen.get(i)![0];
        padre.set(i, r);
        colgados.add(r);
    }
    const delArbol = new Set([...padre.values()].filter((r): r is RelacionEntrada => !!r));
    const cruzadas = rel.filter((r) => !delArbol.has(r));
    const raices = ids.filter((i) => padre.get(i) === null);
    return { padre, raices, cruzadas, colgados };
}

type Bloque = { ancho: number; alto: number; dibujar: (x0: number, y0: number) => void };
type CajaConDesvio = Caja & { desvio?: { x: number; y: number } };

export function diagramar(nodos: NodoEntrada[], relaciones: RelacionEntrada[], conEtiquetas: boolean) {
    const porId = new Map(nodos.map((n) => [n.id, n]));
    const rel = relaciones.filter((r) => porId.has(r.desde) && porId.has(r.hacia) && r.desde !== r.hacia);
    const { padre, raices, cruzadas, colgados } = jerarquia(nodos, rel);
    // En el árbol, una relación colgada se recorre al revés: el de arriba es su destino.
    const arriba = (r: RelacionEntrada) => (colgados.has(r) ? r.hacia : r.desde);
    const abajo = (r: RelacionEntrada) => (colgados.has(r) ? r.desde : r.hacia);
    const hijos = new Map<string, RelacionEntrada[]>(nodos.map((n) => [n.id, []]));
    padre.forEach((r) => { if (r) hijos.get(arriba(r))!.push(r); });

    const cajas = new Map<string, CajaConDesvio>();
    const enlaces: Enlace[] = [];
    const bajada = conEtiquetas ? BAJADA_CON_FRASE : BAJADA_SIN_FRASE;
    const frase = (r: RelacionEntrada) => (conEtiquetas && r.etiqueta ? r.etiqueta.trim() : "");

    /** Bloque de un concepto con todo lo que cuelga de él. */
    const bloque = (id: string): Bloque => {
        const n = porId.get(id)!;
        const alto = altoCaja(n.lineas);
        // Hijos agrupados por frase de enlace, en el orden en que aparecen.
        const grupos = new Map<string, RelacionEntrada[]>();
        // Sin frases (mapa compacto), cada rama es su propio grupo: así también se reparten en filas.
        hijos.get(id)!.forEach((r) => { const f = frase(r).toLowerCase() || `#${abajo(r)}`; grupos.set(f, [...(grupos.get(f) ?? []), r]); });
        const subbloques: { texto: string; rels: RelacionEntrada[]; b: Bloque; ancho: number }[] = [];
        for (const rels of grupos.values()) {
            const soloHojas = rels.every((r) => hijos.get(abajo(r))!.length === 0);
            const b = soloHojas && rels.length > HOJAS_POR_FILA ? filasDeHojas(rels) : fila(rels);
            const texto = frase(rels[0]);
            // Cada grupo ocupa al menos el ancho de su frase: dos frases vecinas nunca se tocan.
            subbloques.push({ texto, rels, b, ancho: Math.max(b.ancho, texto ? anchoEtiqueta(texto) + 10 : 0) });
        }
        // Si los grupos no caben en una fila, se reparten en varias. Las líneas hacia una fila de abajo
        // bajan por los pasillos que quedan entre los grupos de las filas de arriba.
        const filasGrupos: (typeof subbloques)[] = [];
        let actual: typeof subbloques = [];
        let usadoFila = 0;
        const total = subbloques.reduce((s2, x) => s2 + x.ancho, 0) + Math.max(0, subbloques.length - 1) * SEP;
        // Si hay que partir, los grupos bajos van arriba: así ninguna línea recorre una rama larga.
        const enOrden = total > ANCHO_MAXIMO - 2 * MARGEN ? [...subbloques].sort((a2, b2) => a2.b.alto - b2.b.alto) : subbloques;
        for (const sb of enOrden) {
            if (actual.length && usadoFila + SEP + sb.ancho > ANCHO_MAXIMO - 2 * MARGEN) { filasGrupos.push(actual); actual = []; usadoFila = 0; }
            usadoFila += (actual.length ? SEP : 0) + sb.ancho;
            actual.push(sb);
        }
        if (actual.length) filasGrupos.push(actual);
        const anchoFila = (f: typeof subbloques) => f.reduce((s2, x) => s2 + x.ancho, 0) + Math.max(0, f.length - 1) * SEP;
        const altoFila = (f: typeof subbloques) => Math.max(0, ...f.map((x) => x.b.alto));
        const ancho = Math.max(ANCHO_CAJA, ...filasGrupos.map(anchoFila));
        return {
            ancho,
            alto: alto + filasGrupos.reduce((s2, f) => s2 + bajada + altoFila(f), 0),
            dibujar: (x0, y0) => {
                const cx = x0 + ancho / 2;
                cajas.set(id, { id, x: cx, y: y0 + alto / 2, ancho: ANCHO_CAJA, alto, lineas: n.lineas });
                const pasillosDeArriba: { arriba: number; abajo: number; xs: number[] }[] = [];
                let cursor = y0 + alto;
                for (const f of filasGrupos) {
                    const arribaFila = cursor + bajada;
                    let x = x0 + (ancho - anchoFila(f)) / 2;
                    const xs: number[] = [x - SEP / 2];
                    for (const s of f) {
                        s.b.dibujar(x + (s.ancho - s.b.ancho) / 2, arribaFila);
                        const centro = x + s.ancho / 2;
                        // La frase va sobre su grupo, a media bajada.
                        const fy = arribaFila - bajada * 0.5;
                        const fx = centro;
                        const salida = { x: cx + Math.max(-ANCHO_CAJA * 0.35, Math.min(ANCHO_CAJA * 0.35, (centro - cx) * 0.25)), y: y0 + alto };
                        // Por cada fila de arriba, el pasillo más cercano al grupo.
                        const pasos = pasillosDeArriba.flatMap((p) => {
                            const gx = p.xs.reduce((m, v) => (Math.abs(v - centro) < Math.abs(m - centro) ? v : m), p.xs[0]);
                            return [{ x: gx, y: p.arriba - 12 }, { x: gx, y: p.abajo + 12 }];
                        });
                        for (const r of s.rels) {
                            const h = cajas.get(abajo(r))!;
                            const llegada = { x: h.x, y: h.y - h.alto / 2 - 3 };
                            const desvio = h.desvio ? [h.desvio] : [];
                            const puntos = s.texto ? [salida, ...pasos, { x: fx, y: fy }, ...desvio, llegada] : [salida, ...pasos, ...desvio, llegada];
                            enlaces.push({
                                desde: r.desde, hacia: r.hacia, etiqueta: s.texto, puntos, haciaArriba: colgados.has(r),
                                etiquetaEn: s.texto ? { x: fx, y: fy, ancho: anchoEtiqueta(s.texto) } : undefined,
                            });
                        }
                        x += s.ancho + SEP;
                        xs.push(x - SEP / 2);
                    }
                    pasillosDeArriba.push({ arriba: arribaFila, abajo: arribaFila + altoFila(f), xs });
                    cursor = arribaFila + altoFila(f);
                }
            },
        };
    };

    /** Hermanos uno al lado del otro. */
    const fila = (rels: RelacionEntrada[]): Bloque => {
        const bs = rels.map((r) => bloque(abajo(r)));
        return {
            ancho: bs.reduce((s, b) => s + b.ancho, 0) + Math.max(0, bs.length - 1) * SEP,
            alto: Math.max(...bs.map((b) => b.alto)),
            dibujar: (x0, y0) => { let x = x0; bs.forEach((b) => { b.dibujar(x, y0); x += b.ancho + SEP; }); },
        };
    };

    /** Muchas hojas con la misma frase: filas escalonadas; la línea baja por el hueco de la fila de arriba. */
    const filasDeHojas = (rels: RelacionEntrada[]): Bloque => {
        const altoFila = Math.max(...rels.map((r) => altoCaja(porId.get(abajo(r))!.lineas)));
        const filas = Math.ceil(rels.length / HOJAS_POR_FILA);
        const paso = ANCHO_CAJA + SEP;
        const ancho = HOJAS_POR_FILA * paso - SEP + paso / 2;
        return {
            ancho,
            alto: filas * altoFila + (filas - 1) * ENTRE_FILAS_DE_HOJAS,
            dibujar: (x0, y0) => {
                rels.forEach((r, i) => {
                    const f = Math.floor(i / HOJAS_POR_FILA), k = i % HOJAS_POR_FILA;
                    const n = porId.get(abajo(r))!;
                    const x = x0 + ANCHO_CAJA / 2 + k * paso + (f % 2 ? paso / 2 : 0);
                    const y = y0 + f * (altoFila + ENTRE_FILAS_DE_HOJAS) + altoFila / 2;
                    const c: CajaConDesvio = { id: abajo(r), x, y, ancho: ANCHO_CAJA, alto: altoCaja(n.lineas), lineas: n.lineas };
                    if (f > 0) c.desvio = { x, y: y0 - 8 };
                    cajas.set(abajo(r), c);
                });
            },
        };
    };

    // Bandas de árboles, sin pasar del ancho máximo. Los conceptos sueltos van juntos al final.
    const arboles = raices.filter((r) => hijos.get(r)!.length > 0).map((r) => bloque(r));
    const sueltos = raices.filter((r) => hijos.get(r)!.length === 0);
    const bloques: Bloque[] = [...arboles];
    if (sueltos.length) bloques.push(fila(sueltos.map((s) => ({ desde: "", hacia: s }))));
    const limite = Math.max(ANCHO_MAXIMO, ...bloques.map((b) => b.ancho));
    const bandas: Bloque[][] = [];
    let banda: Bloque[] = [];
    let usado = 0;
    for (const b of bloques) {
        if (banda.length && usado + SEP * 2 + b.ancho > limite) { bandas.push(banda); banda = []; usado = 0; }
        usado += (banda.length ? SEP * 2 : 0) + b.ancho;
        banda.push(b);
    }
    if (banda.length) bandas.push(banda);
    const anchoDe = (bs: Bloque[]) => bs.reduce((s, b) => s + b.ancho, 0) + (bs.length - 1) * SEP * 2;
    const anchoFinal = Math.max(...bandas.map(anchoDe)) + 2 * MARGEN;
    let y = MARGEN;
    for (const bs of bandas) {
        let x = (anchoFinal - anchoDe(bs)) / 2;
        for (const b of bs) { b.dibujar(x, y); x += b.ancho + SEP * 2; }
        y += Math.max(...bs.map((b) => b.alto)) + 56;
    }

    // Enlaces cruzados: arco suave de borde a borde, punteado.
    for (const r of cruzadas) {
        const a = cajas.get(r.desde)!, b = cajas.get(r.hacia)!;
        const dx = b.x - a.x, dy = b.y - a.y;
        const horizontal = Math.abs(dx) / (ANCHO_CAJA / 2) > Math.abs(dy) / (a.alto / 2);
        const p0 = horizontal ? { x: a.x + Math.sign(dx) * a.ancho / 2, y: a.y } : { x: a.x, y: a.y + Math.sign(dy) * a.alto / 2 };
        const p1 = horizontal ? { x: b.x - Math.sign(dx) * (b.ancho / 2 + 3), y: b.y } : { x: b.x, y: b.y - Math.sign(dy) * (b.alto / 2 + 3) };
        const texto = conEtiquetas && r.etiqueta ? r.etiqueta.trim() : "";
        enlaces.push({
            desde: r.desde, hacia: r.hacia, etiqueta: texto, cruzado: true, puntos: [p0, p1],
            etiquetaEn: texto ? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2, ancho: anchoEtiqueta(texto) } : undefined,
        });
    }

    const lista: Caja[] = [...cajas.values()].map(({ id, x, y: cy, ancho, alto, lineas }) => ({ id, x, y: cy, ancho, alto, lineas }));
    return { cajas: lista, enlaces, ancho: anchoFinal, alto: y - 56 + MARGEN };
}

/** Curva suave que pasa por todos los puntos; los enlaces cruzados, como un arco. */
export function trazo(puntos: { x: number; y: number }[], cruzado = false) {
    if (puntos.length < 2) return "";
    const f = (n: number) => n.toFixed(1);
    if (cruzado) {
        const [a, b] = puntos;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const curva = Math.min(60, d * 0.18);
        return `M${f(a.x)} ${f(a.y)} Q${f(mx - (dy / d) * curva)} ${f(my + (dx / d) * curva)} ${f(b.x)} ${f(b.y)}`;
    }
    let d = `M${f(puntos[0].x)} ${f(puntos[0].y)}`;
    for (let i = 1; i < puntos.length; i++) {
        const a = puntos[i - 1], b = puntos[i];
        const my = (a.y + b.y) / 2;
        d += ` C${f(a.x)} ${f(my)} ${f(b.x)} ${f(my)} ${f(b.x)} ${f(b.y)}`;
    }
    return d;
}
