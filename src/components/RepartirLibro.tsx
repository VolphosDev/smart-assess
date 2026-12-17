import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Lightbulb, Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { librosApi, type AnalisisLibro, type CapituloLibro } from "@/services/libros";
import { cn } from "@/lib/utils";

interface Semana { id: string; numSem?: string; nombreTema?: string }

/** Destino de un capítulo: no guardarlo, una semana existente o una semana nueva (numerada). */
type Destino = { tipo: "no" } | { tipo: "existente"; id: string } | { tipo: "nueva"; n: number };

const clave = (d: Destino) => (d.tipo === "no" ? "no" : d.tipo === "existente" ? `e:${d.id}` : `n:${d.n}`);
/** Una parte del libro tal como quedará: la que detectó Aria (con sus páginas corregidas) o una que agregó el docente. */
type Parte = CapituloLibro & { agregada?: boolean };

/** Las partes que agrega el docente llevan índices desde aquí, para no chocar con las detectadas. */
const PRIMERA_AGREGADA = 10000;

const desdeClave = (k: string): Destino => (k === "no" ? { tipo: "no" } : k.startsWith("e:") ? { tipo: "existente", id: k.slice(2) } : { tipo: "nueva", n: Number(k.slice(2)) });

/**
 * Subir un libro o cuaderno completo y repartirlo por semanas.
 *
 * Paso 1: se sube y Aria detecta sus capítulos, unidades, fichas o sesiones. Paso 2: el docente elige
 * cuáles guardar y a qué semana va cada uno; varios capítulos pueden ir a la misma semana. Paso 3: el
 * PDF se corta y cada semana recibe solo su parte, que Aria prepara como cualquier material.
 *
 * En un PDF el docente puede corregir las páginas de cada parte y agregar partes propias: la detección
 * de Aria es una propuesta, no la última palabra. Si una parte pasa de 15 MB, el servidor la comprime o la parte.
 */
/** demo: en la guía con el curso de ejemplo el botón se ve, pero no abre nada. */
export function RepartirLibro({ courseId, semanas, demo = false }: { courseId: string; semanas: Semana[]; demo?: boolean }) {
    const qc = useQueryClient();
    const archivo = useRef<HTMLInputElement>(null);
    const [abierto, setAbierto] = useState(false);
    const [analizando, setAnalizando] = useState(false);
    const [repartiendo, setRepartiendo] = useState(false);
    const [analisis, setAnalisis] = useState<AnalisisLibro | null>(null);
    const [partes, setPartes] = useState<Parte[]>([]);
    const [destinos, setDestinos] = useState<Record<number, Destino>>({});
    const [nombres, setNombres] = useState<Record<string, string>>({});
    const [resultado, setResultado] = useState<{ semanaId: string; nombreArchivo: string; paginas: number }[] | null>(null);

    const analizar = async (f: File) => {
        setAnalizando(true);
        setResultado(null);
        try {
            const a = await librosApi.analizar(courseId, f);
            setAnalisis(a);
            setPartes(a.capitulos.map((c) => ({ ...c })));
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
        partes.forEach((c) => { d[c.indice] = como === "ninguna" ? { tipo: "no" } : { tipo: "nueva", n: como === "juntas" ? 1 : n++ }; });
        setDestinos(d);
    };

    /** Por qué no se pueden usar esas páginas; null si están bien. */
    const errorDePaginas = (c: Parte): string | null => {
        if (!analisis?.esPdf) return null;
        if (!Number.isInteger(c.desde) || !Number.isInteger(c.hasta)) return "Escribe las dos páginas";
        if (c.desde < 1 || c.hasta > analisis.paginas) return `El libro va de la página 1 a la ${analisis.paginas}`;
        if (c.desde > c.hasta) return "La primera página va antes que la última";
        return null;
    };
    const hayErrores = partes.some((c) => (destinos[c.indice]?.tipo ?? "no") !== "no" && errorDePaginas(c) !== null);

    const cambiarParte = (indice: number, cambio: Partial<Parte>) =>
        setPartes((ps) => ps.map((p) => (p.indice === indice ? { ...p, ...cambio } : p)));

    const agregarParte = () => {
        if (!analisis) return;
        const indice = Math.max(PRIMERA_AGREGADA - 1, ...partes.map((p) => p.indice)) + 1;
        const n = partes.filter((p) => p.agregada).length + 1;
        setPartes((ps) => [...ps, { indice, titulo: `Parte agregada ${n}`, desde: 1, hasta: Math.min(analisis.paginas, 1), muestra: "", agregada: true }]);
        setDestinos((d) => ({ ...d, [indice]: { tipo: "nueva", n: maxNueva + 1 } }));
    };

    const quitarParte = (indice: number) => {
        setPartes((ps) => ps.filter((p) => p.indice !== indice));
        setDestinos((d) => { const x = { ...d }; delete x[indice]; return x; });
    };

    const confirmar = async () => {
        if (!analisis || grupos.size === 0 || hayErrores) return;
        setRepartiendo(true);
        try {
            const asignaciones = [...grupos.entries()].map(([k, caps]) => {
                const d = desdeClave(k);
                const delGrupo = partes.filter((p) => caps.includes(p.indice)).sort((a, b) => a.desde - b.desde);
                const primero = delGrupo[0];
                return {
                    // Las detectadas dan el nombre; las páginas las mandan los rangos (en un PDF).
                    capitulos: delGrupo.filter((p) => !p.agregada).map((p) => p.indice),
                    semanaId: d.tipo === "existente" ? d.id : null,
                    nombreTema: nombres[k]?.trim() || (d.tipo === "nueva" || delGrupo.every((p) => p.agregada) ? primero?.titulo ?? null : null),
                    rangos: analisis.esPdf ? delGrupo.map((p) => ({ desde: p.desde, hasta: p.hasta })) : undefined,
                };
            });
            const r = await librosApi.repartir(analisis.libroId, courseId, asignaciones);
            setResultado(r.partes);
            setAnalisis(null);
            setPartes([]);
            qc.invalidateQueries({ queryKey: ["semanas", courseId] });
            // Para que la lista muestre «Aria preparando…» sin recargar.
            qc.invalidateQueries({ queryKey: ["preparacion-curso", courseId] });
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
            {/* Con brillo: en el tema oscuro el botón con borde se perdía junto a «Agregar semana». */}
            <Button
                variant="outline"
                data-guide="docente-subir-libro"
                onClick={() => !demo && setAbierto(true)}
                className="inline-flex items-center gap-2 rounded-xl font-bold text-sm shrink-0 border-primary/60 bg-primary/15 text-primary hover:bg-primary/25 hover:text-primary dark:text-violet-200 dark:bg-primary/25 dark:hover:bg-primary/35 shadow-[0_0_16px_hsl(var(--primary)/0.45)] hover:shadow-[0_0_22px_hsl(var(--primary)/0.6)] transition-shadow"
            >
                <BookOpen className="w-4 h-4" /> Subir libro por semanas
            </Button>
            <Dialog open={abierto} onOpenChange={(o) => { setAbierto(o); if (!o) { setAnalisis(null); setPartes([]); setResultado(null); } }}>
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
                            <p className="text-sm text-muted-foreground">PDF, Word o texto, de hasta 200 MB. Se guardan solo las partes que elijas; si la parte de una semana pasa de 15 MB, se comprime y, si hace falta, se parte sola en varios materiales.</p>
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
                            <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
                                <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" />
                                <p>
                                    <b>Recomendación:</b> divide el material por sesiones o capítulos, una parte por semana, en vez de poner todo el libro en una sola semana.
                                    Con partes cortas, Aria lee el material completo y prepara un mapa, una clase y preguntas más precisas, y cada PDF pesa menos.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="outline" onClick={() => todas("una")}>Una semana por parte</Button>
                                <Button size="sm" variant="outline" onClick={() => todas("juntas")}>Todo en una semana</Button>
                                <Button size="sm" variant="outline" onClick={() => todas("ninguna")}>No guardar nada</Button>
                                {analisis.esPdf && (
                                    <Button size="sm" variant="outline" onClick={agregarParte}><Plus className="w-4 h-4 mr-1" /> Agregar parte</Button>
                                )}
                            </div>
                            {analisis.esPdf && (
                                <p className="text-xs text-muted-foreground">
                                    Puedes corregir las páginas de cada parte. Si una semana pasa de 15 MB, Aria comprime el PDF (une los dibujos repetidos y achica las imágenes); si aun así no cabe, la parte en varios materiales de esa misma semana.
                                </p>
                            )}
                            <ul className="divide-y divide-border rounded-lg border border-border p-0">
                                {partes.map((c) => {
                                    const d = destinos[c.indice] ?? { tipo: "no" };
                                    const error = d.tipo !== "no" ? errorDePaginas(c) : null;
                                    const numero = (v: string) => (v === "" ? NaN : Number(v));
                                    return (
                                        <li key={c.indice} className={cn("list-none p-3 flex flex-col md:flex-row md:items-center gap-2", d.tipo === "no" && "opacity-60")}>
                                            <div className="flex-1 min-w-0 space-y-1">
                                                {c.agregada ? (
                                                    <input aria-label="Nombre de la parte" value={c.titulo}
                                                        onChange={(e) => cambiarParte(c.indice, { titulo: e.target.value })}
                                                        className="font-semibold text-sm rounded-md border border-border bg-background px-2 py-1 w-full md:w-80" />
                                                ) : (
                                                    <p className="font-semibold text-sm">{c.titulo}</p>
                                                )}
                                                {analisis.esPdf ? (
                                                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                                        <span>Páginas</span>
                                                        <input type="number" min={1} max={analisis.paginas} aria-label={`Primera página de ${c.titulo}`}
                                                            value={Number.isNaN(c.desde) ? "" : c.desde}
                                                            onChange={(e) => cambiarParte(c.indice, { desde: numero(e.target.value) })}
                                                            className="w-16 rounded-md border border-border bg-background px-1.5 py-0.5 text-foreground" />
                                                        <span>a</span>
                                                        <input type="number" min={1} max={analisis.paginas} aria-label={`Última página de ${c.titulo}`}
                                                            value={Number.isNaN(c.hasta) ? "" : c.hasta}
                                                            onChange={(e) => cambiarParte(c.indice, { hasta: numero(e.target.value) })}
                                                            className="w-16 rounded-md border border-border bg-background px-1.5 py-0.5 text-foreground" />
                                                    </div>
                                                ) : null}
                                                {analisis.esPdf ? (
                                                    c.muestra ? <p className="text-xs text-muted-foreground line-clamp-1 break-all">{c.muestra}</p> : null
                                                ) : (
                                                    <p className="text-xs text-muted-foreground">Sección {c.desde} · {c.muestra}</p>
                                                )}
                                                {error && <p className="text-xs text-destructive">{error}</p>}
                                            </div>
                                            <select aria-label={`Destino de ${c.titulo}`} value={clave(d)}
                                                onChange={(e) => setDestinos((x) => ({ ...x, [c.indice]: desdeClave(e.target.value) }))}
                                                className="text-sm rounded-md border border-border bg-background px-2 py-1.5 md:w-64">
                                                {opciones()}
                                            </select>
                                            {c.agregada && (
                                                <Button size="icon" variant="ghost" aria-label={`Quitar ${c.titulo}`} onClick={() => quitarParte(c.indice)}>
                                                    <X className="w-4 h-4" />
                                                </Button>
                                            )}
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
                                        const primero = partes.filter((p) => caps.includes(p.indice)).sort((a, b) => a.desde - b.desde)[0];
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
                                <Button variant="outline" onClick={() => { setAnalisis(null); setPartes([]); }}>Elegir otro archivo</Button>
                                <Button onClick={confirmar} disabled={repartiendo || grupos.size === 0 || hayErrores}>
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
                            <p className="text-xs text-muted-foreground">Aria lee y prepara cada parte en segundo plano: mapa, banco, clase y hojas. Puede tardar unos 10 minutos o un poco más por semana. Puedes cerrar esta ventana o salir de la página sin problema: Aria sigue trabajando y, en la lista de semanas, cada una muestra «Aria preparando…» hasta que termina.</p>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
