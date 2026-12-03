import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { preparacionApi, type PreguntaDeCharla } from "@/services/preparacion";
import { TextoBase } from "@/components/practice/TextoBase";
import { cn } from "@/lib/utils";

/**
 * Las preguntas que Aria preparó para las charlas de la semana, para que el docente las revise.
 *
 * Por qué existe: el banco se arma solo al subir el material y de él sale la primera charla de
 * cada alumno, pero el docente no lo veía. La sección "Banco de preguntas" solo mostraba las
 * evaluaciones generadas a pedido y decía "Todavía no se ha generado ninguna pregunta" aunque
 * hubiera 25 listas. Aquí se ven tal como las verá el alumno, con su respuesta y por qué es correcta.
 */

const NOMBRE_TIPO: Record<string, string> = {
    OPCION_MULTIPLE: "Opción múltiple",
    VERDADERO_FALSO: "Verdadero o falso",
    ABIERTA: "Abierta",
    DETECCION_ERRORES: "Detección de errores",
};

const COLOR_NIVEL: Record<string, string> = {
    Comprender: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    Aplicar: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    Analizar: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    Evaluar: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
};

function Fila({ p, n }: { p: PreguntaDeCharla; n: number }) {
    const [abierta, setAbierta] = useState(false);
    return (
        <li className="border-b border-border last:border-b-0">
            <button type="button" onClick={() => setAbierta((v) => !v)}
                className="w-full text-left px-4 py-3 hover:bg-muted/40 transition-colors flex items-start gap-3">
                {abierta
                    ? <ChevronDown className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" />
                    : <ChevronRight className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug"><span className="text-muted-foreground mr-1">{n}.</span>{p.enunciado}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md", COLOR_NIVEL[p.nivel] ?? "bg-muted text-muted-foreground")}>
                            {p.nivel}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                            {NOMBRE_TIPO[p.tipo] ?? p.tipo}
                        </span>
                        {p.concepto && <span className="text-[11px] text-muted-foreground">{p.concepto}</span>}
                        <span className="text-[11px] text-muted-foreground ml-auto">
                            {p.entregas === 0 ? "aún no la ve ningún alumno" : `la vieron ${p.entregas} alumno(s)`}
                        </span>
                    </div>
                </div>
            </button>
            {abierta && (
                <div className="px-4 pb-4 pl-11 space-y-3">
                    {p.textoBase && <TextoBase texto={p.textoBase} />}
                    {p.opciones.length > 0 && (
                        <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Opciones</h4>
                            <ul className="text-sm space-y-0.5">
                                {p.opciones.map((o, i) => <li key={i} className="text-muted-foreground">· {o}</li>)}
                            </ul>
                        </div>
                    )}
                    {p.respuesta && (
                        <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                                {p.tipo === "ABIERTA" ? "Qué se espera en la respuesta" : "Respuesta correcta"}
                            </h4>
                            <p className="text-sm bg-muted/50 rounded-lg px-3 py-2 whitespace-pre-wrap">{p.respuesta}</p>
                        </div>
                    )}
                    {p.justificacion && (
                        <p className="text-xs text-muted-foreground"><span className="font-semibold">Por qué:</span> {p.justificacion}</p>
                    )}
                </div>
            )}
        </li>
    );
}

export default function BancoDeCharla({ semanaId }: { semanaId: string }) {
    const { data, isLoading, isError } = useQuery({
        queryKey: ["banco-charla", semanaId],
        queryFn: () => preparacionApi.bancoDeCharla(semanaId),
        enabled: !!semanaId,
    });

    if (isLoading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
    if (isError) return <p className="text-sm text-muted-foreground">No se pudo cargar el banco de la charla.</p>;
    const preguntas = data?.preguntas ?? [];
    if (preguntas.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Aria aún no prepara las preguntas de la charla. Se arman solas al subir el material; tardan unos minutos.
            </p>
        );
    }

    const porTipo = preguntas.reduce<Record<string, number>>((c, p) => ({ ...c, [p.tipo]: (c[p.tipo] ?? 0) + 1 }), {});
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-primary/10 text-primary">{preguntas.length} preguntas listas</span>
                {Object.entries(porTipo).map(([t, c]) => (
                    <span key={t} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-muted text-muted-foreground">
                        {NOMBRE_TIPO[t] ?? t}: {c}
                    </span>
                ))}
            </div>
            <ul className="border border-border rounded-xl overflow-hidden bg-card">
                {preguntas.map((p, i) => <Fila key={p.id} p={p} n={i + 1} />)}
            </ul>
        </div>
    );
}
