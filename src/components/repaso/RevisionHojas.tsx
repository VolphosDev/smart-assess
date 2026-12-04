import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, EyeOff, Footprints, Pencil, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { hojasRepasoApi, type ContenidoHoja, type EstadoHoja, type HojaRepaso } from "@/services/hojasRepaso";
import { VistaHoja } from "./VistaHoja";

const ESTADO: Record<EstadoHoja, { texto: string; clase: string }> = {
    PUBLICADA: { texto: "Publicada", clase: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100" },
    APROBADA: { texto: "Aprobada por ti", clase: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100" },
    BORRADOR: { texto: "Por revisar", clase: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" },
    OCULTA: { texto: "Oculta", clase: "bg-muted text-muted-foreground" },
};

const lineas = (l?: string[]) => (l ?? []).join("\n");
const aLista = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

/**
 * El docente revisa las hojas que Aria escribió. Las que no pasaron la verificación contra el
 * material llegan "Por revisar", con lo que se encontró, y el alumno no las ve hasta que el
 * docente las apruebe.
 */
export default function RevisionHojas({ semanaId }: { semanaId: string }) {
    const qc = useQueryClient();
    const { toast } = useToast();
    const [editando, setEditando] = useState<HojaRepaso | null>(null);
    const [borrador, setBorrador] = useState<Record<string, string>>({});
    const { data: hojas = [], isLoading } = useQuery({
        queryKey: ["hojas-repaso", "revision", semanaId],
        queryFn: () => hojasRepasoApi.revision(semanaId),
        enabled: !!semanaId,
    });
    const refrescar = () => qc.invalidateQueries({ queryKey: ["hojas-repaso", "revision", semanaId] });
    const revisar = useMutation({
        mutationFn: (v: { id: number; contenido?: ContenidoHoja; estado?: EstadoHoja }) => hojasRepasoApi.revisar(v.id, v),
        onSuccess: () => { refrescar(); setEditando(null); },
        onError: () => toast({ title: "No se pudo guardar la hoja", variant: "destructive" }),
    });
    const regenerar = useMutation({
        mutationFn: () => hojasRepasoApi.regenerar(semanaId),
        onSuccess: (r) => { toast({ title: r.mensaje }); setTimeout(refrescar, 1500); },
    });

    const abrir = (h: HojaRepaso) => {
        const c = h.contenido;
        setBorrador({
            titulo: c.titulo ?? "", ideaCentral: c.ideaCentral ?? "", antesDeEmpezar: lineas(c.antesDeEmpezar),
            explicacion: lineas(c.explicacion), ejemplo: c.ejemplo ?? "", comparacion: c.analogia?.comparacion ?? "",
            dondeFalla: c.analogia?.dondeFalla ?? "", erroresComunes: lineas(c.erroresComunes),
            paraComprobar: (c.paraComprobar ?? []).map((p) => `${p.pregunta} | ${p.respuesta}`).join("\n"),
        });
        setEditando(h);
    };
    const contenidoEditado = (): ContenidoHoja => ({
        ...editando!.contenido,
        titulo: borrador.titulo, ideaCentral: borrador.ideaCentral, antesDeEmpezar: aLista(borrador.antesDeEmpezar),
        explicacion: aLista(borrador.explicacion), ejemplo: borrador.ejemplo,
        analogia: { comparacion: borrador.comparacion, dondeFalla: borrador.dondeFalla },
        erroresComunes: aLista(borrador.erroresComunes),
        paraComprobar: aLista(borrador.paraComprobar).map((l) => {
            const [pregunta, ...resto] = l.split("|");
            return { pregunta: pregunta.trim(), respuesta: resto.join("|").trim() };
        }),
    });

    const porGrado = hojas.reduce<Record<string, HojaRepaso[]>>((acc, h) => {
        const g = h.grado || "Sin grado definido";
        (acc[g] ||= []).push(h);
        return acc;
    }, {});
    const porRevisar = hojas.filter((h) => h.estado === "BORRADOR").length;
    const campo = (clave: string, etiqueta: string, filas = 2, ayuda?: string) => (
        <label className="block space-y-1">
            <span className="text-sm font-semibold">{etiqueta}</span>
            {ayuda && <span className="block text-xs text-muted-foreground">{ayuda}</span>}
            <Textarea rows={filas} value={borrador[clave] ?? ""} onChange={(e) => setBorrador((b) => ({ ...b, [clave]: e.target.value }))} />
        </label>
    );

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="font-display font-bold text-xl">Hojas de repaso</h2>
                    <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
                        Aria escribe una hoja por tema y por grado con el material de esta semana. Las que no pasaron la
                        verificación contra el material quedan por revisar y tus alumnos no las ven hasta que las apruebes.
                    </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => regenerar.mutate()} disabled={regenerar.isPending}>
                    <RefreshCw className="w-4 h-4 mr-1" /> Volver a escribir
                </Button>
            </div>

            {isLoading ? <p className="text-sm text-muted-foreground">Cargando…</p> : hojas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no hay hojas. Se escriben solas al subir material; tardan unos minutos.</p>
            ) : (
                <>
                    {porRevisar > 0 && (
                        <p className="text-sm flex items-center gap-2 text-amber-800 dark:text-amber-200">
                            <AlertTriangle className="w-4 h-4" /> {porRevisar} hoja(s) esperan tu revisión.
                        </p>
                    )}
                    {Object.entries(porGrado).map(([grado, lista]) => (
                        <div key={grado} className="space-y-2">
                            <h3 className="font-semibold text-sm text-muted-foreground">{grado}</h3>
                            <ul className="space-y-2 p-0">
                                {lista.map((h) => (
                                    <li key={h.id} className="list-none rounded-lg border border-border p-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold">{h.global ? "Resumen general" : h.contenido.titulo || h.tema}</span>
                                            <Badge className={ESTADO[h.estado].clase} variant="secondary">{ESTADO[h.estado].texto}</Badge>
                                            {h.conPuente && <Badge variant="outline" className="gap-1"><Footprints className="w-3 h-3" /> Con puente</Badge>}
                                            {h.legibilidad != null && <span className="text-xs text-muted-foreground">Legibilidad {h.legibilidad}</span>}
                                            <div className="ml-auto flex gap-1">
                                                <Button size="sm" variant="ghost" onClick={() => abrir(h)}><Pencil className="w-4 h-4 mr-1" /> Ver y editar</Button>
                                                {h.estado !== "APROBADA" && (
                                                    <Button size="sm" variant="ghost" onClick={() => revisar.mutate({ id: h.id, estado: "APROBADA" })}><Check className="w-4 h-4 mr-1" /> Aprobar</Button>
                                                )}
                                                {h.estado !== "OCULTA" && (
                                                    <Button size="sm" variant="ghost" onClick={() => revisar.mutate({ id: h.id, estado: "OCULTA" })}><EyeOff className="w-4 h-4 mr-1" /> Ocultar</Button>
                                                )}
                                            </div>
                                        </div>
                                        {h.observaciones && (
                                            <p className="mt-2 text-xs whitespace-pre-line rounded-md bg-amber-50 dark:bg-amber-950/40 p-2">{h.observaciones}</p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </>
            )}

            <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
                <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editando?.global ? "Resumen general" : editando?.tema}</DialogTitle>
                        <DialogDescription>Lo que guardes es lo que verán tus alumnos de ese grado.</DialogDescription>
                    </DialogHeader>
                    {editando && (
                        <div className="grid lg:grid-cols-2 gap-5">
                            <div className="space-y-3">
                                {campo("titulo", "Título", 1)}
                                {campo("ideaCentral", "Idea central")}
                                {campo("antesDeEmpezar", "Antes de empezar (una idea por línea)", 3, "El puente: de lo que ya saben a lo que necesitan.")}
                                {campo("explicacion", "Explicación (un paso por línea)", 5)}
                                {campo("ejemplo", "Ejemplo")}
                                {campo("comparacion", "Analogía")}
                                {campo("dondeFalla", "Dónde deja de valer la analogía")}
                                {campo("erroresComunes", "Errores comunes (uno por línea)", 3)}
                                {campo("paraComprobar", "Para comprobar (pregunta | respuesta, una por línea)", 3)}
                                <div className="flex gap-2 pt-1">
                                    <Button onClick={() => revisar.mutate({ id: editando.id, contenido: contenidoEditado(), estado: "APROBADA" })} disabled={revisar.isPending}>
                                        Guardar y aprobar
                                    </Button>
                                    <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
                                </div>
                            </div>
                            <div className="rounded-xl border border-border p-4">
                                <p className="text-xs text-muted-foreground mb-3">Así la verá el alumno</p>
                                <VistaHoja hoja={contenidoEditado()} compacta />
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
