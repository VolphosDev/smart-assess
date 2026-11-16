import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { librosApi, type AnalisisLibro } from "@/services/libros";
import { cn } from "@/lib/utils";

interface Semana { id: string; numSem?: string; nombreTema?: string }

/** Destino de un capítulo: no guardarlo, una semana existente o una semana nueva (numerada). */
type Destino = { tipo: "no" } | { tipo: "existente"; id: string } | { tipo: "nueva"; n: number };

const clave = (d: Destino) => (d.tipo === "no" ? "no" : d.tipo === "existente" ? `e:${d.id}` : `n:${d.n}`);
const desdeClave = (k: string): Destino => (k === "no" ? { tipo: "no" } : k.startsWith("e:") ? { tipo: "existente", id: k.slice(2) } : { tipo: "nueva", n: Number(k.slice(2)) });

/**
 * Subir un libro o cuaderno completo y repartirlo por semanas.
 *
 * Paso 1: se sube y Aria detecta sus capítulos, unidades, fichas o sesiones. Paso 2: el docente elige
 * cuáles guardar y a qué semana va cada uno; varios capítulos pueden ir a la misma semana. Paso 3: el
 * PDF se corta y cada semana recibe solo su parte, que Aria prepara como cualquier material.
 */
export function RepartirLibro({ courseId, semanas }: { courseId: string; semanas: Semana[] }) {
    const qc = useQueryClient();
    const archivo = useRef<HTMLInputElement>(null);
    const [abierto, setAbierto] = useState(false);
    const [analizando, setAnalizando] = useState(false);
    const [repartiendo, setRepartiendo] = useState(false);
    const [analisis, setAnalisis] = useState<AnalisisLibro | null>(null);
    const [destinos, setDestinos] = useState<Record<number, Destino>>({});
    const [nombres, setNombres] = useState<Record<string, string>>({});
    const [resultado, setResultado] = useState<{ semanaId: string; nombreArchivo: string; paginas: number }[] | null>(null);

    const analizar = async (f: File) => {
        setAnalizando(true);
        setResultado(null);
        try {
            const a = await librosApi.analizar(courseId, f);
            setAnalisis(a);
            // Por defecto: cada capítulo a su propia semana nueva, salvo la presentación.
            const d: Record<number, Destino> = {};
            let n = 1;
            a.capitulos.forEach((c) => { d[c.indice] = /^presentaci/i.test(c.titulo) ? { tipo: "no" } : { tipo: "nueva", n: n++ }; });
            setDestinos(d);
            setNombres({});
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "No se pudo leer el libro");
        } finally {
            setAnalizando(false);
        }
    };

    const grupos = useMemo(() => {
        const g = new Map<string, number[]>();
        Object.entries(destinos).forEach(([i, d]) => { if (d.tipo !== "no") g.set(clave(d), [...(g.get(clave(d)) ?? []), Number(i)]); });
        return g;
    }, [destinos]);
    const nuevasUsadas = [...grupos.keys()].filter((k) => k.startsWith("n:")).length;
    const maxNueva = Math.max(0, ...Object.values(destinos).map((d) => (d.tipo === "nueva" ? d.n : 0)));

    const todas = (como: "una" | "ninguna" | "juntas") => {
        if (!analisis) return;
        const d: Record<number, Destino> = {};
        let n = 1;
        analisis.capitulos.forEach((c) => { d[c.indice] = como === "ninguna" ? { tipo: "no" } : { tipo: "nueva", n: como === "juntas" ? 1 : n++ }; });
        setDestinos(d);
    };

    const confirmar = async () => {
        if (!analisis || grupos.size === 0) return;
        setRepartiendo(true);
        try {
            const asignaciones = [...grupos.entries()].map(([k, caps]) => {
                const d = desdeClave(k);
                const primero = analisis.capitulos.find((c) => c.indice === Math.min(...caps));
                return {
                    capitulos: caps.sort((a, b) => a - b),
                    semanaId: d.tipo === "existente" ? d.id : null,
                    nombreTema: nombres[k]?.trim() || (d.tipo === "nueva" ? primero?.titulo ?? null : null),
                };
            });
            const r = await librosApi.repartir(analisis.libroId, courseId, asignaciones);
            setResultado(r.partes);
            setAnalisis(null);
            qc.invalidateQueries({ queryKey: ["semanas", courseId] });
            toast.success(`Libro repartido en ${r.partes.length} semana(s). Aria está preparando cada parte.`);
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "No se pudo repartir el libro");
        } finally {
            setRepartiendo(false);
        }
    };

    const opciones = () => (
        <>
            <option value="no">No guardar</option>
            <optgroup label="Semanas nuevas">
                {Array.from({ length: Math.max(maxNueva + 1, 1) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={`n:${n}`}>Semana nueva {n}</option>
                ))}
            </optgroup>
            {semanas.length > 0 && (
                <optgroup label="Semanas existentes">
                    {semanas.map((s) => <option key={s.id} value={`e:${s.id}`}>{s.numSem}{s.nombreTema ? `: ${s.nombreTema}` : ""}</option>)}
                </optgroup>
            )}
        </>
    );

    return (
        <>
            <Button variant="outline" onClick={() => setAbierto(true)} className="inline-flex items-center gap-2 rounded-xl font-bold text-sm shrink-0">
                <BookOpen className="w-4 h-4" /> Subir libro por semanas
            </Button>
            <Dialog open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) { setAnalisis(null); setResultado(null); } }}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Subir un libro o cuaderno y repartirlo por semanas</DialogTitle>
                        <DialogDescription>
                            Aria detecta sus capítulos, unidades o fichas. Tú eliges cuáles guardar y en qué semana va cada uno; cada semana recibe solo su parte del PDF.
                        </DialogDescription>
                    </DialogHeader>

                    {!analisis && !resultado && (
                        <div className="rounded-xl border-2 border-dashed border-border p-8 text-center space-y-3">
                            <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">PDF, Word o texto, de hasta 200 MB. Se guardan solo las partes que elijas.</p>
                            <input ref={archivo} type="file" accept=".pdf,.doc,.docx,.txt" className="hidden"
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) analizar(f); e.target.value = ""; }} />
                            <Button onClick={() => archivo.current?.click()} disabled={analizando}>
                                {analizando ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Aria está leyendo el libro…</> : "Elegir archivo"}
                            </Button>
                        </div>
                    )}

                    {analisis && (
                        <div className="space-y-3">
                            <p className="text-sm">
                                <b>{analisis.nombre}</b> · {analisis.paginas} {analisis.esPdf ? "páginas" : "secciones"} · {analisis.capitulos.length} partes encontradas por {analisis.metodo}.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="outline" onClick={() => todas("una")}>Una semana por parte</Button>
                                <Button size="sm" variant="outline" onClick={() => todas("juntas")}>Todo en una semana</Button>
                                <Button size="sm" variant="outline" onClick={() => todas("ninguna")}>No guardar nada</Button>
                            </div>
                            <ul className="divide-y divide-border rounded-lg border border-border p-0">
                                {analisis.capitulos.map((c) => {
                                    const d = destinos[c.indice] ?? { tipo: "no" };
                                    return (
                                        <li key={c.indice} className={cn("list-none p-3 flex flex-col md:flex-row md:items-center gap-2", d.tipo === "no" && "opacity-60")}>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-sm">{c.titulo}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {analisis.esPdf ? `Páginas ${c.desde} a ${c.hasta}` : `Sección ${c.desde}`} · {c.muestra}
                                                </p>
                                            </div>
                                            <select aria-label={`Destino de ${c.titulo}`} value={clave(d)}
                                                onChange={(e) => setDestinos((x) => ({ ...x, [c.indice]: desdeClave(e.target.value) }))}
                                                className="text-sm rounded-md border border-border bg-background px-2 py-1.5 md:w-64">
                                                {opciones()}
                                            </select>
                                        </li>
                                    );
                                })}
                            </ul>

                            {grupos.size > 0 && (
                                <div className="rounded-lg bg-muted/40 p-3 space-y-2">
                                    <p className="text-sm font-semibold">Así quedará: {grupos.size} semana(s){nuevasUsadas ? `, ${nuevasUsadas} nueva(s)` : ""}</p>
                                    {[...grupos.entries()].map(([k, caps]) => {
                                        const d = desdeClave(k);
                                        const semana = d.tipo === "existente" ? semanas.find((s) => s.id === d.id) : null;
                                        const primero = analisis.capitulos.find((c) => c.indice === Math.min(...caps));
                                        return (
                                            <div key={k} className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
                                                <span className="font-medium sm:w-44 shrink-0">{semana ? semana.numSem : `Semana nueva ${d.tipo === "nueva" ? d.n : ""}`}</span>
                                                <span className="text-muted-foreground flex-1">{caps.length} parte(s)</span>
                                                {d.tipo === "nueva" && (
                                                    <input aria-label="Tema de la semana" placeholder={primero?.titulo ?? "Tema de la semana"} value={nombres[k] ?? ""}
                                                        onChange={(e) => setNombres((x) => ({ ...x, [k]: e.target.value }))}
                                                        className="rounded-md border border-border bg-background px-2 py-1 sm:w-72" />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={() => setAnalisis(null)}>Elegir otro archivo</Button>
                                <Button onClick={confirmar} disabled={repartiendo || grupos.size === 0}>
                                    {repartiendo ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Repartiendo…</> : "Guardar y repartir"}
                                </Button>
                            </div>
                        </div>
                    )}

                    {resultado && (
                        <div className="space-y-2">
                            <p className="font-semibold">Listo. Cada semana recibió su parte:</p>
                            <ul className="text-sm space-y-1 pl-5 list-disc">
                                {resultado.map((p) => <li key={p.nombreArchivo}>{p.nombreArchivo} ({p.paginas} {p.paginas === 1 ? "página" : "páginas"})</li>)}
                            </ul>
                            <p className="text-xs text-muted-foreground">Aria lee y prepara cada parte en segundo plano: mapa, banco, clase y hojas. Tarda unos minutos por semana.</p>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
