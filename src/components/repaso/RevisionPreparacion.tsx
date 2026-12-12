import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, EyeOff, ImageOff, Pencil, PenLine, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { preparacionApi, type Contradiccion, type Importancia, type MapaConceptual } from "@/services/preparacion";
import { MapaVista } from "./MapaVista";
import PizarraMapa, { type EdicionMapa } from "./PizarraMapa";
import { ImagenProtegida } from "./ImagenProtegida";
import BarraPreparacion from "./BarraPreparacion";

const ESTADO_MAPA: Record<string, string> = { PUBLICADO: "Publicado", BORRADOR: "Por revisar", APROBADO: "Aprobado por ti", OCULTO: "Oculto" };

/**
 * El docente revisa lo que Aria preparó con su material: el mapa conceptual, del que salen el
 * banco y la clase, y la clase con sus ilustraciones. Ninguna ilustración llega al alumno sin su
 * aprobación.
 */
/** «Aria enseña: …», con la opción de que el docente lo corrija con sus palabras. */
function VersionEditable({ c, guardar }: { c: Contradiccion; guardar: (texto: string) => void }) {
    const [editando, setEditando] = useState(false);
    const [texto, setTexto] = useState(c.versionCorrecta ?? "");
    if (!editando) {
        return (
            <p>
                {c.notaDelDocente ? "Nota del docente: " : "Aria enseña: "}<b>{c.versionCorrecta}</b>{" "}
                <span className="text-muted-foreground">{c.notaDelDocente ? "(lo escribiste tú)" : c.decididoPorDocente ? "(lo elegiste tú)" : "(lo decidió Aria; ya está en uso)"}</span>{" "}
                <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    onClick={() => { setTexto(c.versionCorrecta ?? ""); setEditando(true); }}>
                    <Pencil className="w-3 h-3" /> Corregir
                </button>
            </p>
        );
    }
    return (
        <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">Escribe lo que Aria debe enseñar sobre este punto:</span>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={500} autoFocus
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm leading-snug" />
            <div className="flex gap-2">
                <Button size="sm" disabled={!texto.trim() || texto.trim() === c.versionCorrecta} onClick={() => { guardar(texto.trim()); setEditando(false); }}>Guardar</Button>
                <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>Cancelar</Button>
            </div>
        </div>
    );
}

/**
 * Aviso de una contradicción del material. Mientras Aria la decidió sola, se muestra abierto; cuando
 * el docente ya eligió o escribió qué enseñar, queda plegado en una línea que se puede volver a abrir.
 */
function AvisoContradiccion({ c, guia, decidir, corregir }: {
    c: Contradiccion; guia?: string;
    decidir: (v: Contradiccion["seEnsena"]) => void; corregir: (texto: string) => void;
}) {
    const [abierto, setAbierto] = useState(!c.decididoPorDocente);
    // Al guardar una decisión, el aviso se pliega solo.
    useEffect(() => { if (c.decididoPorDocente) setAbierto(false); }, [c.decididoPorDocente, c.seEnsena, c.versionCorrecta]);
    if (!abierto) {
        return (
            <div data-guide={guia} className="text-sm rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800 px-3 py-2 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                <p className="flex-1 min-w-0">
                    <span className="font-medium">Contradicción resuelta: «{c.tema}».</span>{" "}
                    {c.seEnsena === "NO_EVALUAR"
                        ? <span className="text-muted-foreground">Aria no pregunta ni afirma nada sobre este punto.</span>
                        : <><span className="text-muted-foreground">{c.notaDelDocente ? "Nota del docente:" : "Se enseña:"}</span> {c.versionCorrecta}</>}
                </p>
                <button type="button" onClick={() => setAbierto(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0">
                    Ver o cambiar <ChevronDown className="w-3 h-3" />
                </button>
            </div>
        );
    }
    return (
        <div data-guide={guia} className="text-sm rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 space-y-1.5">
            <p className="font-semibold flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Tu material se contradice en «{c.tema}»</p>
            <p><span className="text-muted-foreground">Los datos muestran:</span> {c.loQueMuestranLosDatos}</p>
            <p><span className="text-muted-foreground">El texto afirma:</span> {c.loQueAfirmaElTexto}</p>
            {c.seEnsena === "NO_EVALUAR"
                ? <p>Aria no pregunta ni afirma nada sobre este punto. <span className="text-muted-foreground">{c.decididoPorDocente ? "(lo elegiste tú)" : "(lo decidió Aria; ya está en uso)"}</span></p>
                : <VersionEditable c={c} guardar={corregir} />}
            <label className="flex flex-wrap items-center gap-2 text-xs">
                <span>¿Prefieres otra cosa?</span>
                <select aria-label={`Qué enseñar sobre ${c.tema}`} value={c.seEnsena}
                    className="text-sm rounded-md border border-border bg-background px-2 py-1"
                    onChange={(e) => decidir(e.target.value as Contradiccion["seEnsena"])}>
                    <option value="DATOS">Seguir los datos</option>
                    <option value="TEXTO">Seguir el texto</option>
                    <option value="NO_EVALUAR">No evaluar este punto</option>
                </select>
                <span className="text-muted-foreground">Si lo cambias, Aria rehace el banco, la clase y las hojas en segundo plano.</span>
            </label>
            {c.decididoPorDocente && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setAbierto(false)}>Dejarlo así</Button>
            )}
        </div>
    );
}

export default function RevisionPreparacion({ semanaId }: { semanaId: string }) {
    const qc = useQueryClient();
    const { toast } = useToast();
    const [pizarra, setPizarra] = useState<number | null>(null);
    const { data: mapas = [] } = useQuery({ queryKey: ["mapas", semanaId, "docente"], queryFn: () => preparacionApi.mapas(semanaId), enabled: !!semanaId });
    const { data: revision } = useQuery({ queryKey: ["clases", semanaId, "docente"], queryFn: () => preparacionApi.revisionClases(semanaId), enabled: !!semanaId });
    const refrescar = () => {
        qc.invalidateQueries({ queryKey: ["mapas", semanaId, "docente"] });
        qc.invalidateQueries({ queryKey: ["clases", semanaId, "docente"] });
    };
    const avisar = (r: { mensaje?: string }) => { if (r?.mensaje) toast({ title: r.mensaje }); setTimeout(refrescar, 1500); };
    const fallo = (e?: unknown) => {
        const m = e instanceof Error ? e.message : "";
        let detalle = "";
        try { detalle = JSON.parse(m.slice(m.indexOf("{"))).error ?? ""; } catch { /* sin detalle */ }
        toast({ title: "No se pudo guardar el cambio", description: detalle || undefined, variant: "destructive" });
    };

    const revisarMapa = useMutation({
        mutationFn: (v: { id: number; importancias?: Record<string, Importancia>; quitar?: string[]; estado?: string; decisiones?: Record<string, Contradiccion["seEnsena"]>; versiones?: Record<string, string> }) => preparacionApi.revisarMapa(v.id, v),
        onSuccess: refrescar, onError: fallo,
    });
    const editarMapa = useMutation({
        mutationFn: (v: { id: number } & EdicionMapa) => preparacionApi.revisarMapa(v.id, { nodos: v.nodos, relaciones: v.relaciones }),
        onSuccess: () => { refrescar(); setPizarra(null); toast({ title: "Mapa guardado", description: "Aria vuelve a escribir la clase con tu versión." }); },
        onError: fallo,
    });
    const regenerarMapa = useMutation({ mutationFn: (id: number) => preparacionApi.regenerarMapa(id), onSuccess: avisar, onError: fallo });
    const revisarClase = useMutation({ mutationFn: (v: { id: number; estado: string }) => preparacionApi.revisarClase(v.id, v.estado), onSuccess: refrescar, onError: fallo });
    const revisarImagen = useMutation({ mutationFn: (v: { id: number; estado: "APROBADA" | "RECHAZADA" }) => preparacionApi.revisarImagen(v.id, v.estado), onSuccess: refrescar, onError: fallo });
    const otraImagen = useMutation({ mutationFn: (id: number) => preparacionApi.otraImagen(id), onSuccess: avisar, onError: fallo });

    const clases = revision?.clases ?? [];
    const enBanco = Object.values(revision?.banco ?? {}).reduce((a, b) => a + b, 0);

    const Mapa = ({ m }: { m: MapaConceptual }) => {
        const nodos = m.contenido.nodos ?? [];
        const sinRespaldo = nodos.filter((n) => !n.conEvidencia && !n.agregadoPorDocente);
        return (
            <div className="rounded-lg border border-border p-4 space-y-3" data-guide="docente-mapa">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">Mapa conceptual</span>
                    <Badge variant="secondary">{ESTADO_MAPA[m.estado] ?? m.estado}</Badge>
                    <span className="text-xs text-muted-foreground">
                        {m.nodos} nodos · {m.seccionesCubiertas ?? 0} de {m.seccionesTotal ?? 0} secciones del material cubiertas
                        {(m.contenido.preguntasDelMaterial ?? []).length > 0 && ` · ${m.contenido.preguntasDelMaterial!.length} preguntas propias del material detectadas`}
                    </span>
                    <div className="ml-auto flex gap-1">
                        <Button size="sm" variant="outline" data-guide="docente-pizarra" onClick={() => setPizarra(m.id)}><PenLine className="w-4 h-4 mr-1" /> Editar en la pizarra</Button>
                        {m.estado !== "APROBADO" && <Button size="sm" variant="ghost" onClick={() => revisarMapa.mutate({ id: m.id, estado: "APROBADO" })}><Check className="w-4 h-4 mr-1" /> Aprobar</Button>}
                        <Button size="sm" variant="ghost" onClick={() => regenerarMapa.mutate(m.id)}><RefreshCw className="w-4 h-4 mr-1" /> Rehacer</Button>
                    </div>
                </div>
                {sinRespaldo.length > 0 && (
                    <p className="text-xs flex items-start gap-2 rounded-md bg-amber-50 dark:bg-amber-950/40 p-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        La cita de estos conceptos no aparece en tu material; podrían ser inventados: {sinRespaldo.map((n) => n.nombre).join(", ")}.
                    </p>
                )}
                {(m.contenido.contradicciones ?? []).map((c, i) => (
                    <AvisoContradiccion key={c.tema} c={c} guia={i === 0 ? "docente-contradiccion" : undefined}
                        decidir={(v) => revisarMapa.mutate({ id: m.id, decisiones: { [c.tema]: v } })}
                        corregir={(texto) => revisarMapa.mutate({ id: m.id, versiones: { [c.tema]: texto } })} />
                ))}
                <div className="rounded-lg bg-muted/30 p-2"><MapaVista nodos={nodos} relaciones={m.contenido.relaciones ?? []} avisoOcultos /></div>
                {pizarra === m.id && (
                    <PizarraMapa nodos={nodos} relaciones={m.contenido.relaciones ?? []} guardando={editarMapa.isPending}
                        onGuardar={(e) => editarMapa.mutate({ id: m.id, ...e })} onCerrar={() => setPizarra(null)} />
                )}
                <p className="text-xs text-muted-foreground">
                    Los esenciales siempre se evalúan; los de apoyo, a veces; los accesorios no, salvo que los marques como esenciales.
                    Al corregir el mapa, Aria vuelve a escribir la clase.
                </p>
            </div>
        );
    };

    return (
        <div className="space-y-4">
            <div>
                <h2 className="font-display font-bold text-xl">Lo que Aria preparó con tu material</h2>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                    Al subir un material, Aria lo lee completo, arma su mapa conceptual y, sobre él, un banco de preguntas por grado
                    {enBanco > 0 ? ` (${enBanco} preguntas listas)` : ""} para la primera charla y una clase con preguntas intercaladas.
                </p>
            </div>
            <BarraPreparacion semanaId={semanaId} />
            {mapas.length === 0 && <p className="text-sm text-muted-foreground">Aria todavía está leyendo el material. Tarda unos minutos.</p>}
            {mapas.map((m) => <Mapa key={m.id} m={m} />)}

            {clases.map((c) => (
                <details key={c.id} className="rounded-lg border border-border p-4 space-y-3 group">
                    <summary className="cursor-pointer font-semibold">
                        Clase de Aria · {c.grado || "Sin grado definido"}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {(c.contenido.pasos ?? []).length} pasos
                            {c.imagenes.filter((im) => im.estado === "PENDIENTE").length > 0 && ` · ${c.imagenes.filter((im) => im.estado === "PENDIENTE").length} imágenes esperan tu aprobación`}
                            {c.estado === "BORRADOR" && " · por revisar"}
                        </span>
                    </summary>
                    <div className="flex flex-wrap items-center gap-2 pt-3">
                        <span className="font-semibold">{c.contenido.titulo}</span>
                        <Badge variant="secondary">{c.estado === "BORRADOR" ? "Por revisar" : c.estado === "APROBADA" ? "Aprobada por ti" : c.estado === "OCULTA" ? "Oculta" : "Publicada"}</Badge>
                        <div className="ml-auto flex gap-1">
                            {c.estado !== "APROBADA" && <Button size="sm" variant="ghost" onClick={() => revisarClase.mutate({ id: c.id, estado: "APROBADA" })}><Check className="w-4 h-4 mr-1" /> Aprobar</Button>}
                            {c.estado !== "OCULTA" && <Button size="sm" variant="ghost" onClick={() => revisarClase.mutate({ id: c.id, estado: "OCULTA" })}><EyeOff className="w-4 h-4 mr-1" /> Ocultar</Button>}
                        </div>
                    </div>
                    {c.observaciones && <p className="text-xs whitespace-pre-line rounded-md bg-amber-50 dark:bg-amber-950/40 p-2">{c.observaciones}</p>}
                    <ol className="space-y-3 pl-5 list-decimal">
                        {(c.contenido.pasos ?? []).map((p, i) => {
                            const img = c.imagenes.find((im) => im.paso === i);
                            return (
                                <li key={i} className="space-y-1">
                                    <p className="font-medium">{p.titulo}</p>
                                    <p className="text-sm">{p.explicacion}</p>
                                    <p className="text-xs text-muted-foreground">Pregunta: {p.pregunta.enunciado} · Correcta: {p.pregunta.correcta}</p>
                                    {img && (
                                        <div className="flex flex-wrap items-start gap-3 rounded-md bg-muted/30 p-2">
                                            {img.url ? (
                                                <ImagenProtegida url={img.url} alt={p.ilustracion || p.titulo} className="w-48 rounded-md border border-border" />
                                            ) : <ImageOff className="w-8 h-8 text-muted-foreground" />}
                                            <div className="space-y-1 flex-1 min-w-[12rem]">
                                                <p className="text-xs"><span className="font-semibold">Ilustración ({img.estilo === "MATERIAL" ? "tomada de tu material" : img.estilo === "ANIMALES" ? "con animales" : "sobria"}):</span> {p.ilustracion}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {img.estado === "PENDIENTE" ? "Espera tu aprobación." : img.estado === "APROBADA" ? "Aprobada: la ven tus alumnos." : img.estado === "RECHAZADA" ? "Rechazada." : "El validador la descartó o no se pudo generar."}
                                                    {img.validacion ? ` Validador: ${img.validacion}` : ""}
                                                </p>
                                                <div className="flex gap-1">
                                                    {img.url && img.estado !== "APROBADA" && <Button size="sm" variant="outline" onClick={() => revisarImagen.mutate({ id: img.id, estado: "APROBADA" })}>Aprobar</Button>}
                                                    {img.estado !== "RECHAZADA" && <Button size="sm" variant="ghost" onClick={() => revisarImagen.mutate({ id: img.id, estado: "RECHAZADA" })}>Rechazar</Button>}
                                                    <Button size="sm" variant="ghost" onClick={() => otraImagen.mutate(img.id)}>Pedir otra</Button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </details>
            ))}
        </div>
    );
}
