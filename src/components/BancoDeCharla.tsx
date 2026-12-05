import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronRight, Loader2, Pencil, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { preparacionApi, type EdicionPreguntaBanco, type PreguntaDeCharla } from "@/services/preparacion";
import { TextoBase } from "@/components/practice/TextoBase";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/**
 * Las preguntas que Aria preparó para las charlas de la semana, para que el docente las revise.
 *
 * Por qué existe: el banco se arma solo al subir el material y de él sale la primera charla de
 * cada alumno, pero el docente no lo veía. Aquí se ven tal como las verá el alumno, con su
 * respuesta y por qué es correcta.
 *
 * Revisión del docente (04/12/2026): el docente es quien decide qué llega a sus alumnos. Las
 * preguntas nuevas quedan pendientes; puede aprobarlas todas de una vez o revisarlas una por una,
 * corregirlas o rechazarlas. Lo que corrige se guarda como borrador y el alumno sigue viendo la
 * versión anterior hasta que el docente apruebe.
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

const sinEtiqueta = (o: string) => o.replace(/^\s*[A-Fa-f1-6][).:-]\s*/, "").trim();

/** El backend responde los errores como {"error": "..."}; el cliente HTTP los trae como texto. */
function mensajeDe(e: unknown, porDefecto: string): string {
    const crudo = (e as { message?: string })?.message;
    if (!crudo) return porDefecto;
    try {
        return JSON.parse(crudo)?.error ?? porDefecto;
    } catch {
        return porDefecto;
    }
}

const campo = "w-full text-sm rounded-lg border border-border bg-background px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/40";
const etiqueta = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1 block";

function Editor({ p, alGuardar, alCancelar, guardando }: {
    p: PreguntaDeCharla; alGuardar: (c: EdicionPreguntaBanco) => void; alCancelar: () => void; guardando: boolean;
}) {
    const [enunciado, setEnunciado] = useState(p.enunciado ?? "");
    const [textoBase, setTextoBase] = useState(p.textoBase ?? "");
    const [opciones, setOpciones] = useState<string[]>(p.opciones.map(sinEtiqueta));
    const [correcta, setCorrecta] = useState(() => Math.max(0, p.opciones.findIndex((o) => sinEtiqueta(o) === sinEtiqueta(p.respuesta ?? ""))));
    const [respuesta, setRespuesta] = useState(p.respuesta ?? "");
    const [justificacion, setJustificacion] = useState(p.justificacion ?? "");
    const om = p.tipo === "OPCION_MULTIPLE";
    const vf = p.tipo === "VERDADERO_FALSO";

    const guardar = () => {
        const c: EdicionPreguntaBanco = { enunciado, textoBase, justificacion };
        if (om) {
            const etiquetadas = opciones.map((o, i) => `${String.fromCharCode(65 + i)}) ${o.trim()}`);
            c.opciones = etiquetadas;
            c.respuesta = etiquetadas[correcta];
        } else {
            c.respuesta = respuesta;
        }
        alGuardar(c);
    };

    return (
        <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
            <label className="block">
                <span className={etiqueta}>Enunciado</span>
                <textarea className={campo} rows={2} value={enunciado} onChange={(e) => setEnunciado(e.target.value)} />
            </label>
            <label className="block">
                <span className={etiqueta}>Texto base (opcional)</span>
                <textarea className={campo} rows={3} value={textoBase} onChange={(e) => setTextoBase(e.target.value)} />
            </label>
            {om && (
                <fieldset>
                    <legend className={etiqueta}>Alternativas (marca la correcta)</legend>
                    <div className="space-y-1.5">
                        {opciones.map((o, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <input type="radio" name={`correcta-${p.id}`} checked={correcta === i} onChange={() => setCorrecta(i)}
                                    aria-label={`Alternativa ${String.fromCharCode(65 + i)} es la correcta`} className="accent-primary" />
                                <span className="text-xs font-bold w-4">{String.fromCharCode(65 + i)})</span>
                                <input className={campo} value={o} onChange={(e) => setOpciones(opciones.map((x, j) => (j === i ? e.target.value : x)))} />
                            </div>
                        ))}
                    </div>
                </fieldset>
            )}
            {vf && (
                <label className="block">
                    <span className={etiqueta}>Respuesta correcta</span>
                    <select className={campo} value={/verdadero/i.test(respuesta) ? "VERDADERO" : "FALSO"} onChange={(e) => setRespuesta(e.target.value)}>
                        <option value="VERDADERO">Verdadero</option>
                        <option value="FALSO">Falso</option>
                    </select>
                </label>
            )}
            {!om && !vf && (
                <label className="block">
                    <span className={etiqueta}>Qué se espera en la respuesta (rúbrica)</span>
                    <textarea className={campo} rows={3} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
                </label>
            )}
            <label className="block">
                <span className={etiqueta}>Por qué es correcta</span>
                <textarea className={campo} rows={2} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} />
            </label>
            <p className="text-xs text-muted-foreground">Los cambios se guardan como borrador. Tus alumnos los verán cuando apruebes la pregunta o todo el lote.</p>
            <div className="flex gap-2">
                <button type="button" onClick={guardar} disabled={guardando}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary text-primary-foreground disabled:opacity-60">
                    {guardando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Guardar cambios
                </button>
                <button type="button" onClick={alCancelar} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-muted-foreground">Cancelar</button>
            </div>
        </div>
    );
}

function Fila({ p, n, semanaId }: { p: PreguntaDeCharla; n: number; semanaId: string }) {
    const [abierta, setAbierta] = useState(false);
    const [editando, setEditando] = useState(false);
    const qc = useQueryClient();
    const { toast } = useToast();
    const refrescar = () => qc.invalidateQueries({ queryKey: ["banco-charla", semanaId] });
    const fallo = (porDefecto: string) => (e: unknown) => toast({ title: mensajeDe(e, porDefecto), variant: "destructive" });

    const editar = useMutation({
        mutationFn: (c: EdicionPreguntaBanco) => preparacionApi.editarPreguntaBanco(p.id, c),
        onSuccess: () => { setEditando(false); refrescar(); toast({ title: "Cambios guardados. Apruébalos para que los vean tus alumnos." }); },
        onError: fallo("No se pudieron guardar los cambios."),
    });
    const aprobar = useMutation({ mutationFn: () => preparacionApi.aprobarPreguntaBanco(p.id), onSuccess: refrescar, onError: fallo("No se pudo aprobar.") });
    const descartar = useMutation({ mutationFn: () => preparacionApi.descartarCambiosBanco(p.id), onSuccess: refrescar, onError: fallo("No se pudieron descartar los cambios.") });
    const rechazar = useMutation({
        mutationFn: () => preparacionApi.rechazarPreguntaBanco(p.id),
        onSuccess: () => { refrescar(); toast({ title: "Pregunta quitada del banco." }); },
        onError: fallo("No se pudo quitar la pregunta."),
    });

    const pendiente = p.estado === "PENDIENTE";
    const porAprobar = pendiente || p.cambiosSinAprobar;
    return (
        <li className={cn("border-b border-border last:border-b-0", porAprobar && "bg-amber-500/5")}>
            <button type="button" onClick={() => setAbierta((v) => !v)}
                className="w-full text-left px-4 py-3 hover:bg-muted/40 transition-colors flex items-start gap-3">
                {abierta
                    ? <ChevronDown className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" />
                    : <ChevronRight className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug"><span className="text-muted-foreground mr-1">{n}.</span>{p.enunciado}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {pendiente && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300">Pendiente</span>}
                        {!pendiente && p.cambiosSinAprobar && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300">Cambios sin aprobar</span>}
                        {!porAprobar && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Aprobada</span>}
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
                    {editando ? (
                        <Editor p={p} guardando={editar.isPending} alGuardar={(c) => editar.mutate(c)} alCancelar={() => setEditando(false)} />
                    ) : (
                        <>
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
                            <div className="flex flex-wrap gap-2 pt-1">
                                {porAprobar && (
                                    <button type="button" onClick={() => aprobar.mutate()} disabled={aprobar.isPending}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white disabled:opacity-60">
                                        <Check className="w-3.5 h-3.5" /> Aprobar
                                    </button>
                                )}
                                <button type="button" onClick={() => setEditando(true)}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-foreground">
                                    <Pencil className="w-3.5 h-3.5" /> Editar
                                </button>
                                {p.cambiosSinAprobar && (
                                    <button type="button" onClick={() => descartar.mutate()} disabled={descartar.isPending}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-foreground disabled:opacity-60">
                                        <Undo2 className="w-3.5 h-3.5" /> Descartar cambios
                                    </button>
                                )}
                                <button type="button" disabled={rechazar.isPending}
                                    onClick={() => { if (window.confirm("¿Quitar esta pregunta del banco? Tus alumnos no la recibirán.")) rechazar.mutate(); }}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-500/10 text-red-700 dark:text-red-300 disabled:opacity-60">
                                    <Trash2 className="w-3.5 h-3.5" /> Rechazar
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </li>
    );
}

export default function BancoDeCharla({ semanaId }: { semanaId: string }) {
    const qc = useQueryClient();
    const { toast } = useToast();
    const { data, isLoading, isError } = useQuery({
        queryKey: ["banco-charla", semanaId],
        queryFn: () => preparacionApi.bancoDeCharla(semanaId),
        enabled: !!semanaId,
    });
    const refrescar = () => qc.invalidateQueries({ queryKey: ["banco-charla", semanaId] });
    const aprobarLote = useMutation({
        mutationFn: () => preparacionApi.aprobarLoteBanco(semanaId),
        onSuccess: (r) => { refrescar(); toast({ title: `${r.aprobadas} pregunta(s) aprobada(s). Tus alumnos ya pueden practicarlas.` }); },
        onError: (e) => toast({ title: mensajeDe(e, "No se pudo aprobar el lote."), variant: "destructive" }),
    });
    const reponer = useMutation({
        mutationFn: () => preparacionApi.reponerBanco(semanaId),
        onSuccess: () => { toast({ title: "Aria está preparando preguntas nuevas. Aparecerán como pendientes en unos minutos." }); setTimeout(refrescar, 60_000); },
        onError: (e) => toast({ title: mensajeDe(e, "No se pudo pedir preguntas nuevas."), variant: "destructive" }),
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

    const porAprobar = preguntas.filter((p) => p.estado === "PENDIENTE" || p.cambiosSinAprobar).length;
    const aprobadas = preguntas.filter((p) => p.estado !== "PENDIENTE").length;
    const porTipo = preguntas.reduce<Record<string, number>>((c, p) => ({ ...c, [p.tipo]: (c[p.tipo] ?? 0) + 1 }), {});
    return (
        <div className="space-y-3" data-guide="docente-banco-charla">
            <p className="text-sm text-muted-foreground">
                Tus alumnos solo reciben las preguntas que apruebas. Puedes aprobar todo de una vez, o revisarlas una por una para corregirlas o rechazarlas.
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">{aprobadas} aprobadas</span>
                {porAprobar > 0 && <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-800 dark:text-amber-300">{porAprobar} por revisar</span>}
                {Object.entries(porTipo).map(([t, c]) => (
                    <span key={t} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-muted text-muted-foreground">
                        {NOMBRE_TIPO[t] ?? t}: {c}
                    </span>
                ))}
                <div className="ml-auto flex gap-2">
                    <button type="button" data-guide="docente-reponer" onClick={() => reponer.mutate()} disabled={reponer.isPending}
                        title="Aria completa los tipos que quedaron con menos preguntas, por ejemplo después de rechazar alguna"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-foreground disabled:opacity-60">
                        <RefreshCw className={cn("w-3.5 h-3.5", reponer.isPending && "animate-spin")} /> Reponer preguntas
                    </button>
                    {porAprobar > 0 && (
                        <button type="button" data-guide="docente-aprobar-todo" onClick={() => aprobarLote.mutate()} disabled={aprobarLote.isPending}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white disabled:opacity-60">
                            {aprobarLote.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Aprobar todo ({porAprobar})
                        </button>
                    )}
                </div>
            </div>
            <ul className="border border-border rounded-xl overflow-hidden bg-card">
                {/* Lo que falta revisar va primero; el orden entre ellas no cambia. */}
                {[...preguntas].sort((x, y) => Number(!(x.estado === "PENDIENTE" || x.cambiosSinAprobar)) - Number(!(y.estado === "PENDIENTE" || y.cambiosSinAprobar)))
                    .map((p, i) => <Fila key={p.id} p={p} n={i + 1} semanaId={semanaId} />)}
            </ul>
        </div>
    );
}
