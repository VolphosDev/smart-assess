import { useMemo, useState } from "react";
import type { NodoMapa, RelacionMapa } from "@/services/preparacion";
import { diagramar, trazo } from "@/lib/diagramaMapa";

/**
 * Mapa conceptual por capas, como lo dibuja Novak: lo general arriba, lo particular abajo, y cada
 * flecha con su frase de enlace se lee como una proposición ("Vapor — al enfriarse forma → Nubes").
 * El acomodo está en lib/diagramaMapa (método de Sugiyama): las etiquetas tienen su propio lugar y
 * las flechas largas rodean a los conceptos.
 *
 * Los accesorios no se dibujan: distraen (detalles "seductores"). `actual` resalta el nodo que Aria
 * está explicando en la clase. Al pasar el cursor (o tocar) un concepto, se resaltan sus relaciones.
 */
function partir(t: string) {
    const lineas: string[] = [];
    let linea = "";
    for (const w of t.split(" ")) {
        if ((linea + " " + w).trim().length > 19 && linea) { lineas.push(linea); linea = w; } else linea = (linea + " " + w).trim();
    }
    if (linea) lineas.push(linea);
    if (lineas.length > 3) { lineas.length = 3; lineas[2] = lineas[2].replace(/.$/, "…"); }
    return lineas;
}

const corta = (t: string) => (t.length > 26 ? t.slice(0, 25).trimEnd() + "…" : t);

export function MapaVista({ nodos, relaciones, actual, vistos = [], compacto = false, avisoOcultos = false }: {
    nodos: NodoMapa[];
    relaciones: RelacionMapa[];
    actual?: string;
    vistos?: string[];
    compacto?: boolean;
    /** Solo el docente tiene «Ver lista»: al alumno no se le menciona. */
    avisoOcultos?: boolean;
}) {
    const [foco, setFoco] = useState<string | null>(null);
    const { dibujo, porId, ocultos } = useMemo(() => {
        // Un mapa completo puede tener decenas de detalles: se dibujan primero los esenciales y,
        // si cabe, los de apoyo, en el orden del material. El resto queda en la lista.
        const tope = compacto ? 14 : 22;
        const candidatos = nodos.filter((n) => n.importancia !== "ACCESORIO");
        const elegidos = new Set([...candidatos.filter((n) => n.importancia === "ESENCIAL"), ...candidatos.filter((n) => n.importancia !== "ESENCIAL")]
            .slice(0, tope).map((n) => n.id));
        const visibles = candidatos.filter((n) => elegidos.has(n.id));
        const d = diagramar(visibles.map((n) => ({ id: n.id, lineas: partir(n.nombre), prioridad: n.importancia === "ESENCIAL" ? 1 : 0 })), relaciones, !compacto);
        return { dibujo: d, porId: new Map(visibles.map((n) => [n.id, n])), ocultos: candidatos.length - visibles.length };
    }, [nodos, relaciones, compacto]);

    if (dibujo.cajas.length === 0) return null;
    const { cajas, enlaces, ancho } = dibujo;
    const conLeyenda = !compacto && enlaces.some((e) => e.cruzado);
    const conAviso = ocultos > 0 && avisoOcultos && !compacto;
    const alto = dibujo.alto + (conLeyenda ? 22 : 0) + (conAviso ? 22 : 0);
    const vecinos = new Set(foco ? enlaces.filter((e) => e.desde === foco || e.hacia === foco).flatMap((e) => [e.desde, e.hacia]) : []);
    const tocaFoco = (e: { desde: string; hacia: string }) => !foco || e.desde === foco || e.hacia === foco;
    // Con muchos enlaces cruzados, el mapa se vuelve una telaraña: se muestran al enfocar un concepto.
    const cruces = enlaces.filter((e) => e.cruzado).length;
    const muchosCruces = cruces > 4;
    // Un enlace cruzado muy largo atraviesa medio mapa: también espera a que se enfoque.
    const largo = (e: (typeof enlaces)[number]) =>
        Math.hypot(e.puntos[e.puntos.length - 1].x - e.puntos[0].x, e.puntos[e.puntos.length - 1].y - e.puntos[0].y) > 320;
    // Una frase compartida por varias flechas se dibuja una vez; se resalta si alguna toca el foco.
    const primeraEtiqueta = (e: (typeof enlaces)[number], i: number) =>
        enlaces.findIndex((o) => o.etiquetaEn && o.etiquetaEn.x === e.etiquetaEn!.x && o.etiquetaEn.y === e.etiquetaEn!.y
            && (!foco || tocaFoco(o) === tocaFoco(e) || tocaFoco(o))) === i
        || (!!foco && tocaFoco(e));

    return (
        <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${ancho} ${alto}`} className="h-auto mx-auto block" role="img" aria-label="Mapa conceptual del tema"
                style={{ width: "100%", minWidth: ancho > 900 ? Math.min(ancho, 1400) * 0.75 : undefined, maxWidth: Math.max(ancho, 560) }}
                onMouseLeave={() => setFoco(null)}>
                <defs>
                    <marker id="punta-mapa" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                        <path d="M1 1.5L8.5 5L1 8.5" fill="none" stroke="#7C7891" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </marker>
                    <marker id="punta-mapa-foco" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                        <path d="M1 1.5L8.5 5L1 8.5" fill="none" stroke="#5B3FD9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </marker>
                </defs>

                {/* Primero todas las líneas, después las etiquetas encima: ninguna línea tapa un texto. */}
                {enlaces.map((e, i) => {
                    const activo = foco && tocaFoco(e);
                    return (
                        <path key={`l${i}`} d={trazo(e.puntos, e.cruzado)} fill="none"
                            stroke={activo ? "#5B3FD9" : e.cruzado ? "#C9C5D8" : "#B4B0C6"} strokeWidth={activo ? 2.2 : e.cruzado ? 1.3 : 1.5}
                            strokeDasharray={e.cruzado ? "5 5" : undefined}
                            opacity={e.cruzado && (muchosCruces || largo(e)) && !activo ? 0 : tocaFoco(e) ? 1 : 0.15}
                            markerEnd={e.haciaArriba ? undefined : `url(#${activo ? "punta-mapa-foco" : "punta-mapa"})`}
                            markerStart={e.haciaArriba ? `url(#${activo ? "punta-mapa-foco" : "punta-mapa"})` : undefined}
                            style={{ transition: "opacity .15s" }} />
                    );
                })}
                {/* Las frases de los enlaces cruzados solo aparecen al fijarse en uno de sus conceptos. */}
                {enlaces.map((e, i) => e.etiquetaEn && (!e.cruzado || (foco && tocaFoco(e))) && primeraEtiqueta(e, i) && (
                    <g key={`t${i}`} opacity={tocaFoco(e) ? 1 : 0.18} style={{ transition: "opacity .15s" }}>
                        <title>{e.etiqueta}</title>
                        <rect x={e.etiquetaEn.x - e.etiquetaEn.ancho / 2} y={e.etiquetaEn.y - 10} width={e.etiquetaEn.ancho} height={20} rx={10}
                            fill="#FFFFFF" stroke={foco && tocaFoco(e) ? "#C9BEF5" : "#E6E3EF"} />
                        <text x={e.etiquetaEn.x} y={e.etiquetaEn.y + 4} textAnchor="middle" fill="#55506A" style={{ fontSize: 11.5, fontStyle: "italic" }}>
                            {corta(e.etiqueta)}
                        </text>
                    </g>
                ))}

                {cajas.map((c) => {
                    const n = porId.get(c.id)!;
                    const esActual = actual && n.nombre === actual;
                    const visto = vistos.includes(n.nombre);
                    const esencial = n.importancia === "ESENCIAL";
                    const fondo = esActual ? "var(--j-oro, #FFC83D)" : visto ? "#DCF7E6" : esencial ? "#EEE9FF" : "#F6F6F8";
                    const apagado = foco && foco !== c.id && !vecinos.has(c.id);
                    return (
                        <g key={c.id} opacity={apagado ? 0.3 : 1} style={{ cursor: "pointer", transition: "opacity .15s" }}
                            onMouseEnter={() => setFoco(c.id)} onClick={() => setFoco(foco === c.id ? null : c.id)}>
                            <title>{n.definicion ? `${n.nombre}: ${n.definicion}` : n.nombre}</title>
                            <rect x={c.x - c.ancho / 2} y={c.y - c.alto / 2} width={c.ancho} height={c.alto} rx={14}
                                fill={fondo} stroke={esActual || foco === c.id ? "#2B2140" : esencial ? "#6E56E0" : "#B5B3C0"}
                                strokeWidth={esActual || foco === c.id ? 2.6 : esencial ? 1.6 : 1.2} />
                            {c.lineas.map((l, i) => (
                                <text key={i} x={c.x} y={c.y - (c.lineas.length * 16) / 2 + 12 + i * 16} textAnchor="middle"
                                    style={{ fontSize: 13, fontWeight: esencial ? 700 : 500 }} fill="#2B2140">{l}</text>
                            ))}
                        </g>
                    );
                })}

                {conLeyenda && (
                    <text x={ancho / 2} y={dibujo.alto + 6} textAnchor="middle" fill="#7C7891" style={{ fontSize: 11.5 }}>
                        {muchosCruces
                            ? `Hay ${cruces} relaciones entre ramas: pasa el cursor sobre un concepto (o tócalo) para verlas.`
                            : "Las líneas punteadas unen conceptos de ramas distintas; su frase aparece al pasar el cursor."}
                    </text>
                )}
                {conAviso && (
                    <text x={ancho / 2} y={alto - 12} textAnchor="middle" fill="#5B5670" style={{ fontSize: 12 }}>
                        Se dibujan los {cajas.length} conceptos principales; los otros {ocultos} están en «Ver lista».
                    </text>
                )}
            </svg>
        </div>
    );
}
