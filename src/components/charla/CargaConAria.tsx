import { useContext, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { AriaSvg } from "@/components/Aria";
import { AriaCaminando } from "@/components/gamificacion/AriaCaminando";
import { AriaPatinando } from "@/components/gamificacion/AriaPatinando";
import { AccesoriosAriaContext, VarianteAriaContext } from "@/lib/ariaAccesorios";
import { cn } from "@/lib/utils";
import { avanceEstimado, CIERRE_MS, FRASES_PRIMARIA, FRASES_SECUNDARIA, LECTURA_MS, LENTA_PRIMARIA, LENTA_SECUNDARIA, SEGUNDOS_LENTA } from "@/lib/cargaAria";

/**
 * Pantalla de carga de la charla: Aria va hacia una pila de libros mientras se preparan las
 * preguntas. La juvenil va en su skate; la clásica, el perro y la dorada caminan. Lleva los
 * accesorios que el alumno tiene puestos (los toma del contexto, como el resto de Aria).
 *
 * `listo` avisa que las preguntas llegaron: Aria termina la carrera en medio segundo, se sienta a
 * leer y recién entonces llama a `onTerminar`. Con movimiento reducido no hay carrera: Aria lee
 * quieta y `onTerminar` se llama al instante.
 */
export function CargaConAria({ primaria, listo, onTerminar, className }: {
    primaria: boolean;
    listo: boolean;
    onTerminar: () => void;
    className?: string;
}) {
    const reducir = useReducedMotion();
    const puestos = useContext(AccesoriosAriaContext);
    const variante = useContext(VarianteAriaContext);
    const enSkate = variante === "nocturna" && !puestos.includes("dorada");
    const inicio = useRef(Date.now());
    const [segundos, setSegundos] = useState(0);
    const [cierre, setCierre] = useState<{ desde: number; avance: number } | null>(null);
    const [sentada, setSentada] = useState(false);
    const caja = useRef<HTMLDivElement>(null);
    const corredora = useRef<HTMLDivElement>(null);
    const libros = useRef<SVGSVGElement>(null);
    const terminar = useRef(onTerminar);
    terminar.current = onTerminar;

    useEffect(() => {
        if (reducir) return;
        const id = setInterval(() => setSegundos((Date.now() - inicio.current) / 1000), 100);
        return () => clearInterval(id);
    }, [reducir]);

    useEffect(() => {
        if (!listo) return;
        if (reducir) { terminar.current(); return; }
        const t = (Date.now() - inicio.current) / 1000;
        setCierre({ desde: Date.now(), avance: avanceEstimado(Math.min(t, SEGUNDOS_LENTA)) });
        const a = setTimeout(() => setSentada(true), CIERRE_MS);
        const b = setTimeout(() => terminar.current(), CIERRE_MS + LECTURA_MS);
        return () => { clearTimeout(a); clearTimeout(b); };
    }, [listo, reducir]);

    const lenta = !listo && segundos > SEGUNDOS_LENTA;
    const leyendo = reducir || sentada || lenta;
    const avance = cierre
        ? Math.min(1, cierre.avance + (1 - cierre.avance) * Math.min(1, (Date.now() - cierre.desde) / CIERRE_MS))
        : avanceEstimado(Math.min(segundos, SEGUNDOS_LENTA));
    const frases = lenta ? (primaria ? LENTA_PRIMARIA : LENTA_SECUNDARIA) : (primaria ? FRASES_PRIMARIA : FRASES_SECUNDARIA);
    const frase = listo ? (primaria ? "¡Listo, vamos!" : "Listo, empecemos") : frases[Math.floor(segundos / (lenta ? 3 : 2.6)) % frases.length];
    const anchoAria = enSkate ? "w-40 sm:w-52" : "w-36 sm:w-48";
    // El camino va desde el borde izquierdo hasta los libros, menos el ancho de Aria.
    const recorrido = Math.max(0, (caja.current?.clientWidth ?? 0) - (corredora.current?.offsetWidth ?? 0) - (libros.current?.clientWidth ?? 0) - 12);

    return (
        <div ref={caja} className={cn("relative w-full h-72 sm:h-80", className)} role="status" aria-live="polite">
            <div className="absolute left-1/2 top-2 -translate-x-1/2 pieza rounded-3xl bg-card text-[var(--j-tinta)] px-5 py-2.5 font-juego text-lg sm:text-xl font-extrabold whitespace-nowrap max-w-[92%] truncate">
                {frase}
            </div>

            {/* Libros al final del camino. La clásica y la dorada traen su propia pila al sentarse. */}
            {!(leyendo && !enSkate) && (
                <svg ref={libros} aria-hidden viewBox="0 0 120 110" className="absolute right-1 bottom-6 w-20 sm:w-28">
                    <rect x="8" y="78" width="104" height="22" rx="5" fill="#FF7A2F" stroke="#2B2140" strokeWidth="3" />
                    <rect x="16" y="56" width="90" height="22" rx="5" fill="#5B3BEF" stroke="#2B2140" strokeWidth="3" />
                    <rect x="4" y="34" width="98" height="22" rx="5" fill="#22C55E" stroke="#2B2140" strokeWidth="3" />
                    <rect x="20" y="12" width="80" height="22" rx="5" fill="#FFC83D" stroke="#2B2140" strokeWidth="3" />
                    <line x1="24" y1="89" x2="96" y2="89" stroke="#fff" strokeWidth="3" />
                    <line x1="30" y1="67" x2="90" y2="67" stroke="#fff" strokeWidth="3" />
                </svg>
            )}

            <div className="absolute left-3 right-24 sm:right-32 bottom-2 h-3 rounded-full bg-white border-[2.5px] border-[var(--j-tinta)] overflow-hidden"
                 role="progressbar" aria-label="Preparando tus preguntas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}>
                <div className={cn("h-full rounded-full", primaria ? "bg-[var(--j-oro)]" : "bg-[#2DD4BF]")} style={{ width: `${avance * 100}%` }} />
            </div>

            {leyendo ? (
                <div className={cn("absolute bottom-5", enSkate ? "right-20 sm:right-28 w-24 sm:w-32" : "right-1 w-24 sm:w-32")}>
                    <AriaSvg estado="leyendo" className="w-full h-auto" />
                </div>
            ) : (
                <div ref={corredora} className={cn("absolute bottom-5", anchoAria)} style={{ left: avance * recorrido, transition: "left .1s linear" }}>
                    {enSkate ? <AriaPatinando estado="emocionado" /> : <AriaCaminando estado="emocionado" />}
                </div>
            )}
        </div>
    );
}
