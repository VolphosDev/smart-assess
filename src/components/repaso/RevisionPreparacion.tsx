import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, EyeOff, ImageOff, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { preparacionApi, type Contradiccion, type Importancia, type MapaConceptual } from "@/services/preparacion";
import { MapaVista } from "./MapaVista";
import { ImagenProtegida } from "./ImagenProtegida";

const NOMBRE_IMPORTANCIA: Record<Importancia, string> = { ESENCIAL: "Esencial", APOYO: "De apoyo", ACCESORIO: "Accesorio" };
const ESTADO_MAPA: Record<string, string> = { PUBLICADO: "Publicado", BORRADOR: "Por revisar", APROBADO: "Aprobado por ti", OCULTO: "Oculto" };

/**
 * El docente revisa lo que Aria preparó con su material: el mapa conceptual, del que salen el
 * banco y la clase, y la clase con sus ilustraciones. Ninguna ilustración llega al alumno sin su
 * aprobación.
 */
export default function RevisionPreparacion({ semanaId }: { semanaId: string }) {
    const qc = useQueryClient();
    const { toast } = useToast();
    const [ver, setVer] = useState<"lista" | "dibujo">("dibujo");
    const { data: mapas = [] } = useQuery({ queryKey: ["mapas", semanaId, "docente"], queryFn: () => preparacionApi.mapas(semanaId), enabled: !!semanaId });
    const { data: revision } = useQuery({ queryKey: ["clases", semanaId, "docente"], queryFn: () => preparacionApi.revisionClases(semanaId), enabled: !!semanaId });
    const refrescar = () => {
        qc.invalidateQueries({ queryKey: ["mapas", semanaId, "docente"] });
        qc.invalidateQueries({ queryKey: ["clases", semanaId, "docente"] });
    };
    const avisar = (r: { mensaje?: string }) => { if (r?.mensaje) toast({ title: r.mensaje }); setTimeout(refrescar, 1500); };
    const fallo = () => toast({ title: "No se pudo guardar el cambio", variant: "destructive" });

    const revisarMapa = useMutation({
        mutationFn: (v: { id: number; importancias?: Record<string, Importancia>; quitar?: string[]; estado?: string; decisiones?: Record<string, Contradiccion["seEnsena"]> }) => preparacionApi.revisarMapa(v.id, v),
        onSuccess: refrescar, onError: fallo,
    });
    const regenerarMapa = useMutation({ mutationFn: (id: number) => preparacionApi.regenerarMapa(id), onSuccess: avisar, onError: fallo });
    const revisarClase = useMutation({ mutationFn: (v: { id: number; estado: string }) => preparacionApi.revisarClase(v.id, v.estado), onSuccess: refrescar, onError: fallo });
    const revisarImagen = useMutation({ mutationFn: (v: { id: number; estado: "APROBADA" | "RECHAZADA" }) => preparacionApi.revisarImagen(v.id, v.estado), onSuccess: refrescar, onError: fallo });
    const otraImagen = useMutation({ mutationFn: (id: number) => preparacionApi.otraImagen(id), onSuccess: avisar, onError: fallo });

    const clases = revision?.clases ?? [];
    const enBanco = Object.values(revision?.banco ?? {}).reduce((a, b) => a + b, 0);

    const Mapa = ({ m }: { m: MapaConceptual }) => {
        const nodos = m.contenido.nodos ?? [];
        const sinRespaldo = nodos.filter((n) => !n.conEvidencia);
        return (
            <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">Mapa conceptual</span>
                    <Badge variant="secondary">{ESTADO_MAPA[m.estado] ?? m.estado}</Badge>
                    <span className="text-xs text-muted-foreground">
                        {m.nodos} nodos · {m.seccionesCubiertas ?? 0} de {m.seccionesTotal ?? 0} secciones del material cubiertas
                        {(m.contenido.preguntasDelMaterial ?? []).length > 0 && ` · ${m.contenido.preguntasDelMaterial!.length} preguntas propias del material detectadas`}
                    </span>
                    <div className="ml-auto flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setVer(ver === "dibujo" ? "lista" : "dibujo")}>{ver === "dibujo" ? "Ver lista" : "Ver dibujo"}</Button>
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
                {(m.contenido.contradicciones ?? []).map((c) => (
                    <div key={c.tema} className="text-sm rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 space-y-1.5">
                        <p className="font-semibold flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Tu material se contradice en «{c.tema}»</p>
                        <p><span className="text-muted-foreground">Los datos muestran:</span> {c.loQueMuestranLosDatos}</p>
                        <p><span className="text-muted-foreground">El texto afirma:</span> {c.loQueAfirmaElTexto}</p>
                        <p>
                            {c.seEnsena === "NO_EVALUAR"
                                ? "Aria no pregunta ni afirma nada sobre este punto."
                                : <>Aria enseña: <b>{c.versionCorrecta}</b></>}
                            {" "}<span className="text-muted-foreground">{c.decididoPorDocente ? "(lo elegiste tú)" : "(lo decidió Aria; ya está en uso)"}</span>
                        </p>
                        <label className="flex flex-wrap items-center gap-2 text-xs">
                            <span>¿Prefieres otra cosa?</span>
                            <select aria-label={`Qué enseñar sobre ${c.tema}`} value={c.seEnsena}
                                className="text-sm rounded-md border border-border bg-background px-2 py-1"
                                onChange={(e) => revisarMapa.mutate({ id: m.id, decisiones: { [c.tema]: e.target.value as Contradiccion["seEnsena"] } })}>
                                <option value="DATOS">Seguir los datos</option>
                                <option value="TEXTO">Seguir el texto</option>
                                <option value="NO_EVALUAR">No evaluar este punto</option>
                            </select>
                            <span className="text-muted-foreground">Si lo cambias, Aria rehace el banco, la clase y las hojas en segundo plano.</span>
                        </label>
                    </div>
                ))}
                {ver === "dibujo" ? (
                    <div className="rounded-lg bg-muted/30 p-2"><MapaVista nodos={nodos} relaciones={m.contenido.relaciones ?? []} avisoOcultos /></div>
                ) : (
                    <ul className="divide-y divide-border p-0">
                        {nodos.map((n) => (
                            <li key={n.id} className="list-none py-2 flex flex-wrap items-center gap-2">
                                <span className="font-medium">{n.nombre}</span>
                                {!n.conEvidencia && <AlertTriangle className="w-4 h-4 text-amber-600" aria-label="Sin respaldo en el material" />}
                                <span className="text-xs text-muted-foreground flex-1 min-w-[12rem]">{n.definicion}</span>
                                <select aria-label={`Importancia de ${n.nombre}`} value={n.importancia} className="text-sm rounded-md border border-border bg-background px-2 py-1"
                                    onChange={(e) => revisarMapa.mutate({ id: m.id, importancias: { [n.id]: e.target.value as Importancia } })}>
                                    {(Object.keys(NOMBRE_IMPORTANCIA) as Importancia[]).map((k) => <option key={k} value={k}>{NOMBRE_IMPORTANCIA[k]}</option>)}
                                </select>
                                <Button size="sm" variant="ghost" aria-label={`Quitar ${n.nombre}`} onClick={() => revisarMapa.mutate({ id: m.id, quitar: [n.id] })}><Trash2 className="w-4 h-4" /></Button>
                            </li>
                        ))}
                    </ul>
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
