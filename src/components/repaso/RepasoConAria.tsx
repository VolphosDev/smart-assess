import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BookMarked, Footprints, GraduationCap, Loader2 } from "lucide-react";
import { preparacionApi } from "@/services/preparacion";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { hojasRepasoApi, type HojaRepaso } from "@/services/hojasRepaso";
import { VistaHoja } from "./VistaHoja";
import { cn } from "@/lib/utils";

/**
 * El alumno elige un tema para repasar antes de charlar, o el resumen general si lo prefiere.
 * Mientras Aria escribe las hojas de su grado, se le avisa y se vuelve a consultar.
 */
export function RepasoConAria({ semanaId, primaria, sobrio, claseHref }: { semanaId: string; primaria: boolean; sobrio: boolean; claseHref: string }) {
    const [abierta, setAbierta] = useState<HojaRepaso | null>(null);
    const { data: clase } = useQuery({ queryKey: ["clase-aria", semanaId], queryFn: () => preparacionApi.clase(semanaId), enabled: !!semanaId });
    const { data, isLoading } = useQuery({
        queryKey: ["hojas-repaso", semanaId],
        queryFn: () => hojasRepasoApi.deSemana(semanaId),
        enabled: !!semanaId,
        refetchInterval: (q) => (q.state.data?.preparando ? 20000 : false),
    });
    const hojas = data?.hojas ?? [];
    const temas = hojas.filter((h) => !h.global);
    const global = hojas.find((h) => h.global);
    const chip = "boton-juego bg-card font-bold min-h-[44px] px-4 flex items-center gap-2 max-w-full text-left";

    return (
        <section className="pieza rounded-3xl bg-card p-5">
            <h2 className="font-juego text-2xl font-extrabold flex items-center gap-2">
                <BookMarked className="w-5 h-5" /> {sobrio ? "Repaso" : primaria ? "Repasa con Aria" : "Repasa antes de charlar"}
            </h2>
            {clase?.clase && (
                <Link to={claseHref} className="mt-3 boton-juego flex items-center gap-3 px-5 py-4 bg-[var(--j-indigo)] text-white">
                    <GraduationCap className="w-7 h-7 shrink-0" />
                    <span>
                        <span className="block font-juego text-xl font-extrabold">{primaria ? "La clase de Aria" : "Clase de Aria"}</span>
                        <span className="block text-sm text-white/85">
                            {(clase.clase.contenido.pasos ?? []).length} pasos con el mapa del tema y preguntas cortas. No cuenta para tu nota.
                        </span>
                    </span>
                </Link>
            )}
            <p className="mt-3 text-muted-foreground">
                {primaria ? "O elige un tema y Aria te lo cuenta en una hoja." : "O elige un tema. El resumen general es opcional."}
            </p>

            {isLoading ? (
                <p className="mt-3 flex items-center gap-2 font-bold"><Loader2 className="w-4 h-4 animate-spin" /> Buscando tus hojas</p>
            ) : hojas.length === 0 ? (
                <p className="mt-3 font-bold">
                    {data?.preparando ? "Aria está escribiendo tus hojas de repaso. Vuelve en unos minutos." : "Todavía no hay hojas de repaso para esta semana."}
                </p>
            ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                    {temas.map((h) => (
                        <button key={h.id} type="button" onClick={() => setAbierta(h)} className={chip}>
                            {h.conPuente && <Footprints className="w-4 h-4 shrink-0" aria-label="Con paso a paso" />}
                            <span className="truncate">{h.contenido.titulo || h.tema}</span>
                        </button>
                    ))}
                    {global && (
                        <button type="button" onClick={() => setAbierta(global)} className={cn(chip, "bg-[var(--j-oro)] text-[var(--j-tinta)]")}>
                            Resumen general
                        </button>
                    )}
                    {data?.preparando && <span className="self-center text-sm text-muted-foreground">Aria sigue escribiendo más temas…</span>}
                </div>
            )}

            <Dialog open={!!abierta} onOpenChange={(o) => !o && setAbierta(null)}>
                <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="font-juego text-2xl">{abierta?.contenido.titulo || abierta?.tema}</DialogTitle>
                        <DialogDescription>Escrita por Aria con el material de tu profe.</DialogDescription>
                    </DialogHeader>
                    {abierta && <VistaHoja hoja={abierta.contenido} />}
                </DialogContent>
            </Dialog>
        </section>
    );
}
