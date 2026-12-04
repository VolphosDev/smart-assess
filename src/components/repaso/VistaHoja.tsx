import { useState } from "react";
import { AlertTriangle, Eye, Footprints, Lightbulb, Shuffle } from "lucide-react";
import type { ContenidoHoja } from "@/services/hojasRepaso";
import { cn } from "@/lib/utils";

/**
 * Una hoja de repaso. El puente va primero: si el tema supera el grado, el alumno recorre las
 * ideas previas antes de la explicación. Las respuestas de "para comprobar" se descubren al tocar,
 * para que intente primero.
 */
export function VistaHoja({ hoja, compacta = false }: { hoja: ContenidoHoja; compacta?: boolean }) {
    const [vistas, setVistas] = useState<Record<number, boolean>>({});
    const bloque = "rounded-2xl border-2 border-[var(--j-tinta,#2B2140)] p-4";
    const titulo = "font-juego text-lg font-extrabold flex items-center gap-2";
    const lista = (l?: string[]) => (l ?? []).filter((x) => x && x.trim());

    return (
        <div className={cn("space-y-4", compacta && "text-sm")}>
            {hoja.ideaCentral && (
                <p className="font-juego text-xl md:text-2xl font-extrabold leading-snug">{hoja.ideaCentral}</p>
            )}

            {lista(hoja.antesDeEmpezar).length > 0 && (
                <section className={cn(bloque, "bg-[#EEF6FF] dark:bg-sky-950/40")}>
                    <h3 className={titulo}><Footprints className="w-5 h-5" /> {hoja.temaPorEncimaDelGrado ? "Paso a paso hasta el tema" : "Antes de empezar"}</h3>
                    <ol className="mt-2 space-y-2 p-0">
                        {lista(hoja.antesDeEmpezar).map((paso, i) => (
                            <li key={i} className="list-none flex gap-3">
                                <span className="shrink-0 w-7 h-7 rounded-full bg-[var(--j-indigo,#5B3FD9)] text-white grid place-items-center font-extrabold text-sm">{i + 1}</span>
                                <span className="pt-0.5">{paso}</span>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {lista(hoja.explicacion).length > 0 && (
                <section className={cn(bloque, "bg-card")}>
                    <h3 className={titulo}><Lightbulb className="w-5 h-5" /> La idea, explicada</h3>
                    <ul className="mt-2 space-y-1.5 pl-5 list-disc">
                        {lista(hoja.explicacion).map((p, i) => <li key={i}>{p}</li>)}
                    </ul>
                    {hoja.ejemplo && <p className="mt-3 font-bold">Ejemplo: <span className="font-normal">{hoja.ejemplo}</span></p>}
                </section>
            )}

            {hoja.analogia?.comparacion && (
                <section className={cn(bloque, "bg-[#FFF7E0] dark:bg-amber-950/40")}>
                    <h3 className={titulo}><Shuffle className="w-5 h-5" /> Imagínalo así</h3>
                    <p className="mt-2">{hoja.analogia.comparacion}</p>
                    {hoja.analogia.dondeFalla && (
                        <p className="mt-2 text-sm"><span className="font-extrabold">Ojo, aquí no se parece: </span>{hoja.analogia.dondeFalla}</p>
                    )}
                </section>
            )}

            {lista(hoja.erroresComunes).length > 0 && (
                <section className={cn(bloque, "bg-card")}>
                    <h3 className={titulo}><AlertTriangle className="w-5 h-5" /> Para no confundirte</h3>
                    <ul className="mt-2 space-y-1.5 pl-5 list-disc">
                        {lista(hoja.erroresComunes).map((p, i) => <li key={i}>{p}</li>)}
                    </ul>
                </section>
            )}

            {(hoja.paraComprobar ?? []).length > 0 && (
                <section className={cn(bloque, "bg-card")}>
                    <h3 className={titulo}><Eye className="w-5 h-5" /> ¿Lo tienes?</h3>
                    <ul className="mt-2 space-y-3 p-0">
                        {(hoja.paraComprobar ?? []).map((c, i) => (
                            <li key={i} className="list-none">
                                <p className="font-bold">{c.pregunta}</p>
                                {vistas[i] ? (
                                    <p className="mt-1 rounded-xl bg-[#E8FBEF] dark:bg-emerald-950/40 px-3 py-2">{c.respuesta}</p>
                                ) : (
                                    <button type="button" onClick={() => setVistas((v) => ({ ...v, [i]: true }))}
                                        className="mt-1 min-h-[40px] px-3 rounded-xl border-2 border-dashed border-[var(--j-tinta,#2B2140)] font-bold text-sm">
                                        Piénsalo y luego toca para ver la respuesta
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
