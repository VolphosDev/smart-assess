import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
    ReactFlow, ReactFlowProvider, Background, Controls, Handle, Panel, Position, MarkerType, ConnectionMode, BackgroundVariant,
    useNodesState, useEdgesState, useReactFlow, type Node, type Edge, type Connection, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AlertTriangle, ArrowLeftRight, LayoutGrid, Plus, Save, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Importancia, NodoMapa, RelacionMapa } from "@/services/preparacion";
import { diagramar } from "@/lib/diagramaMapa";
import { partir } from "./MapaVista";

/**
 * Pizarra del docente para su mapa conceptual: mueve los conceptos, los renombra, corrige su
 * definición y su importancia, añade conceptos propios y une o borra flechas. Nada se guarda hasta
 * «Guardar cambios»; lo guardado es lo que ve el alumno y de donde Aria escribe la clase.
 */

type DatosConcepto = {
    nombre: string;
    definicion: string;
    importancia: Importancia;
    agregado: boolean;
    sinCita: boolean;
    evidencia?: string;
};
type NodoPizarra = Node<DatosConcepto, "concepto">;

const NOMBRE_IMPORTANCIA: Record<Importancia, string> = { ESENCIAL: "Esencial", APOYO: "De apoyo", ACCESORIO: "Accesorio" };
const AYUDA_IMPORTANCIA: Record<Importancia, string> = {
    ESENCIAL: "Siempre se evalúa y se dibuja.",
    APOYO: "Se evalúa a veces.",
    ACCESORIO: "No se evalúa ni se dibuja para el alumno.",
};
const FRASE_INICIAL = "se relaciona con";
const ESTILO_FLECHA = { stroke: "#9C97B4", strokeWidth: 1.6 };
const PUNTA = { type: MarkerType.ArrowClosed, color: "#9C97B4", width: 18, height: 18 };

function Concepto({ data, selected }: NodeProps<NodoPizarra>) {
    const esencial = data.importancia === "ESENCIAL";
    const accesorio = data.importancia === "ACCESORIO";
    return (
        <div className={[
            "relative w-[170px] rounded-2xl border px-3 py-2.5 text-center shadow-sm transition-shadow",
            esencial ? "bg-[#EEE9FF] border-[#6E56E0] border-[1.6px]" : accesorio ? "bg-white/70 border-dashed border-[#C9C5D8] text-[#7C7891]" : "bg-[#F6F6F8] border-[#B5B3C0]",
            selected ? "ring-2 ring-[#2B2140] ring-offset-2 shadow-md" : "hover:shadow-md",
        ].join(" ")}>
            <Handle type="target" position={Position.Top} className="!w-2.5 !h-2.5 !bg-[#6E56E0] !border-white" />
            <p className={`text-[13px] leading-snug text-[#2B2140] ${esencial ? "font-bold" : "font-medium"}`}>{data.nombre || "Sin nombre"}</p>
            {(data.agregado || data.sinCita) && (
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${data.agregado ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"}`}>
                    {data.agregado ? "Añadido por ti" : "Sin cita del material"}
                </span>
            )}
            <Handle type="source" position={Position.Bottom} className="!w-2.5 !h-2.5 !bg-[#6E56E0] !border-white" />
        </div>
    );
}
const TIPOS_NODO = { concepto: Concepto };

/** Posiciones iniciales: las que dejó el docente o, si falta alguna, el acomodo automático. */
function acomodar(nodos: NodoMapa[], relaciones: RelacionMapa[], forzar = false) {
    const d = diagramar(nodos.map((n) => ({ id: n.id, lineas: partir(n.nombre), prioridad: n.importancia === "ESENCIAL" ? 1 : 0 })), relaciones, true);
    const auto = new Map(d.cajas.map((c) => [c.id, { x: c.x - c.ancho / 2, y: c.y - c.alto / 2 }]));
    let libre = 0;
    return new Map(nodos.map((n) => {
        const p = (!forzar && n.pos) || auto.get(n.id) || { x: (libre++ % 5) * 200, y: d.alto + 80 + Math.floor(libre / 5) * 110 };
        return [n.id, p];
    }));
}

function aNodos(nodos: NodoMapa[], relaciones: RelacionMapa[]): NodoPizarra[] {
    const pos = acomodar(nodos, relaciones);
    return nodos.map((n) => ({
        id: n.id, type: "concepto", position: pos.get(n.id)!,
        data: { nombre: n.nombre, definicion: n.definicion ?? "", importancia: n.importancia, agregado: !!n.agregadoPorDocente, sinCita: !n.conEvidencia && !n.agregadoPorDocente, evidencia: n.evidencia },
    }));
}

function aFlechas(relaciones: RelacionMapa[]): Edge[] {
    return relaciones.map((r) => flecha(r.desde, r.hacia, r.etiqueta));
}

function flecha(desde: string, hacia: string, etiqueta: string): Edge {
    return {
        id: `${desde}->${hacia}`, source: desde, target: hacia, label: etiqueta, type: "default",
        style: ESTILO_FLECHA, markerEnd: PUNTA,
        labelStyle: { fontSize: 11.5, fontStyle: "italic", fill: "#55506A" },
        labelBgStyle: { fill: "#FFFFFF", stroke: "#E6E3EF" }, labelBgPadding: [8, 4], labelBgBorderRadius: 10,
    };
}

const firma = (nodos: NodoPizarra[], flechas: Edge[]) => JSON.stringify([
    nodos.map((n) => [n.id, n.data.nombre, n.data.definicion, n.data.importancia, Math.round(n.position.x), Math.round(n.position.y)]),
    flechas.map((e) => [e.source, e.target, e.label]),
]);

export interface EdicionMapa {
    nodos: { id: string; nombre: string; definicion?: string; importancia: Importancia; pos: { x: number; y: number } }[];
    relaciones: RelacionMapa[];
}

function Lienzo({ nodos: nodosIniciales, relaciones: relIniciales, guardando, onGuardar, onCerrar }: {
    nodos: NodoMapa[];
    relaciones: RelacionMapa[];
    guardando: boolean;
    onGuardar: (e: EdicionMapa) => void;
    onCerrar: () => void;
}) {
    const inicio = useMemo(() => ({ nodos: aNodos(nodosIniciales, relIniciales), flechas: aFlechas(relIniciales) }), [nodosIniciales, relIniciales]);
    const [nodos, setNodos, onNodesChange] = useNodesState<NodoPizarra>(inicio.nodos);
    const [flechas, setFlechas, onEdgesChange] = useEdgesState<Edge>(inicio.flechas);
    const [error, setError] = useState<string | null>(null);
    const { screenToFlowPosition, fitView } = useReactFlow();
    const firmaInicial = useMemo(() => firma(inicio.nodos, inicio.flechas), [inicio]);
    const cambios = firma(nodos, flechas) !== firmaInicial;

    const elegido = nodos.find((n) => n.selected);
    const flechaElegida = !elegido ? flechas.find((e) => e.selected) : undefined;
    const nombreDe = (id: string) => nodos.find((n) => n.id === id)?.data.nombre ?? "";

    const editarNodo = (id: string, d: Partial<DatosConcepto>) =>
        setNodos((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...d } } : n)));
    const editarFlecha = (id: string, etiqueta: string) =>
        setFlechas((es) => es.map((e) => (e.id === id ? { ...e, label: etiqueta } : e)));

    const nuevo = useCallback((pos?: { x: number; y: number }) => {
        const id = `nuevo-${Math.random().toString(36).slice(2, 8)}`;
        const centro = pos ?? screenToFlowPosition({ x: window.innerWidth / 2 - 160, y: window.innerHeight / 2 });
        setNodos((ns) => [...ns.map((n) => ({ ...n, selected: false })), {
            id, type: "concepto", position: { x: centro.x - 85, y: centro.y - 25 }, selected: true,
            data: { nombre: "Nuevo concepto", definicion: "", importancia: "APOYO", agregado: true, sinCita: false },
        }]);
        setFlechas((es) => es.map((e) => ({ ...e, selected: false })));
    }, [screenToFlowPosition, setNodos, setFlechas]);

    const onConnect = useCallback((c: Connection) => {
        if (!c.source || !c.target || c.source === c.target) return;
        setFlechas((es) => es.some((e) => e.source === c.source && e.target === c.target)
            ? es
            : [...es.map((e) => ({ ...e, selected: false })), { ...flecha(c.source!, c.target!, FRASE_INICIAL), selected: true }]);
        setNodos((ns) => ns.map((n) => ({ ...n, selected: false })));
    }, [setFlechas, setNodos]);

    const invertir = (e: Edge) => setFlechas((es) => es.map((x) => (x.id === e.id ? { ...flecha(e.target, e.source, String(e.label ?? "")), selected: true } : x)));
    const borrarNodo = (id: string) => {
        setNodos((ns) => ns.filter((n) => n.id !== id));
        setFlechas((es) => es.filter((e) => e.source !== id && e.target !== id));
    };
    const ordenar = () => {
        const actuales: NodoMapa[] = nodos.map((n) => ({ id: n.id, nombre: n.data.nombre, importancia: n.data.importancia }));
        const pos = acomodar(actuales, flechas.map((e) => ({ desde: e.source, hacia: e.target, etiqueta: String(e.label ?? "") })), true);
        setNodos((ns) => ns.map((n) => ({ ...n, position: pos.get(n.id) ?? n.position })));
        setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
    };
    const descartar = () => {
        setNodos(inicio.nodos);
        setFlechas(inicio.flechas);
        setError(null);
    };
    const guardar = () => {
        const vacio = nodos.find((n) => !n.data.nombre.trim());
        if (vacio) { setError("Hay un concepto sin nombre."); return; }
        const sinFrase = flechas.find((e) => !String(e.label ?? "").trim());
        if (sinFrase) { setError(`La flecha de «${nombreDe(sinFrase.source)}» a «${nombreDe(sinFrase.target)}» necesita su frase.`); return; }
        setError(null);
        onGuardar({
            nodos: nodos.map((n) => ({
                id: n.id, nombre: n.data.nombre.trim(), definicion: n.data.definicion.trim() || undefined, importancia: n.data.importancia,
                pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
            })),
            relaciones: flechas.map((e) => ({ desde: e.source, hacia: e.target, etiqueta: String(e.label ?? "").trim() })),
        });
    };
    const cerrar = () => {
        if (cambios && !window.confirm("Tienes cambios sin guardar en el mapa. ¿Salir sin guardarlos?")) return;
        onCerrar();
    };

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
            <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
                <div className="mr-auto min-w-0 flex-1 basis-80">
                    <h2 className="font-display font-bold text-lg leading-tight">Pizarra del mapa conceptual</h2>
                    <p className="text-xs text-muted-foreground">
                        Arrastra los conceptos · tira del punto morado hasta otro concepto para unirlos · doble clic en un espacio vacío para añadir uno
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => nuevo()}><Plus className="w-4 h-4 mr-1" /> Concepto</Button>
                <Button size="sm" variant="ghost" onClick={ordenar}><LayoutGrid className="w-4 h-4 mr-1" /> Ordenar</Button>
                <Button size="sm" variant="ghost" onClick={descartar} disabled={!cambios}><Undo2 className="w-4 h-4 mr-1" /> Descartar cambios</Button>
                <Button size="sm" onClick={guardar} disabled={!cambios || guardando}><Save className="w-4 h-4 mr-1" /> {guardando ? "Guardando…" : "Guardar cambios"}</Button>
                <Button size="icon" variant="ghost" aria-label="Cerrar la pizarra" onClick={cerrar}><X className="w-5 h-5" /></Button>
                </div>
            </header>
            {error && (
                <p role="alert" className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
                </p>
            )}
            <div className="relative flex-1 min-h-0"
                onDoubleClick={(ev) => {
                    if ((ev.target as HTMLElement).classList.contains("react-flow__pane")) nuevo(screenToFlowPosition({ x: ev.clientX, y: ev.clientY }));
                }}>
                <ReactFlow nodes={nodos} edges={flechas} nodeTypes={TIPOS_NODO}
                    onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
                    connectionMode={ConnectionMode.Loose} connectionRadius={60} zoomOnDoubleClick={false} deleteKeyCode={["Delete", "Backspace"]}
                    fitView fitViewOptions={{ padding: 0.15, minZoom: 0.6 }} minZoom={0.2} maxZoom={2}
                    defaultEdgeOptions={{ style: ESTILO_FLECHA, markerEnd: PUNTA }} connectionLineStyle={{ stroke: "#6E56E0", strokeWidth: 2 }}
                    proOptions={{ hideAttribution: true }}>
                    <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#D9D6E5" />
                    <Controls showInteractive={false} />
                    <Panel position="bottom-left" className="!ml-14 rounded-lg border border-border bg-background/90 px-3 py-1.5 text-[11px] text-muted-foreground shadow-sm">
                        {nodos.length} conceptos · {flechas.length} flechas{cambios ? " · cambios sin guardar" : ""}
                    </Panel>
                </ReactFlow>

                {(elegido || flechaElegida) && (
                    <aside className="absolute right-3 top-3 bottom-3 w-[min(340px,calc(100%-24px))] overflow-y-auto rounded-2xl border border-border bg-background p-4 shadow-xl space-y-4">
                        {elegido && (
                            <>
                                <div className="flex items-center justify-between">
                                    <h3 className="font-semibold">Concepto</h3>
                                    {elegido.data.agregado && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">Añadido por ti</span>}
                                </div>
                                <label className="block space-y-1">
                                    <span className="text-xs font-medium text-muted-foreground">Nombre</span>
                                    <input value={elegido.data.nombre} maxLength={80} autoFocus={elegido.data.nombre === "Nuevo concepto"}
                                        onFocus={(e) => elegido.data.nombre === "Nuevo concepto" && e.target.select()}
                                        onChange={(e) => editarNodo(elegido.id, { nombre: e.target.value })}
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-xs font-medium text-muted-foreground">Definición (la ve el alumno al pasar el cursor)</span>
                                    <textarea value={elegido.data.definicion} maxLength={500} rows={5}
                                        onChange={(e) => editarNodo(elegido.id, { definicion: e.target.value })}
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-snug" />
                                </label>
                                <div className="space-y-1.5">
                                    <span className="text-xs font-medium text-muted-foreground">Importancia</span>
                                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                                        {(Object.keys(NOMBRE_IMPORTANCIA) as Importancia[]).map((k) => (
                                            <button key={k} type="button" onClick={() => editarNodo(elegido.id, { importancia: k })}
                                                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${elegido.data.importancia === k ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                                                {NOMBRE_IMPORTANCIA[k]}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">{AYUDA_IMPORTANCIA[elegido.data.importancia]}</p>
                                </div>
                                {elegido.data.evidencia && (
                                    <div className="rounded-lg bg-muted/50 p-2.5 text-xs">
                                        <p className="font-medium text-muted-foreground mb-0.5">Cita del material</p>
                                        <p className="italic">«{elegido.data.evidencia}»</p>
                                        {elegido.data.sinCita && <p className="mt-1 text-amber-700 dark:text-amber-400">Aria no encontró esta cita en tu material: revisa si el concepto es correcto.</p>}
                                    </div>
                                )}
                                <div className="text-xs text-muted-foreground">
                                    {flechas.filter((e) => e.source === elegido.id || e.target === elegido.id).length} flechas lo unen con otros conceptos.
                                </div>
                                <Button variant="outline" size="sm" className="w-full text-red-700 hover:text-red-800" onClick={() => borrarNodo(elegido.id)}>
                                    <Trash2 className="w-4 h-4 mr-1" /> Quitar del mapa
                                </Button>
                            </>
                        )}
                        {flechaElegida && (
                            <>
                                <h3 className="font-semibold">Flecha</h3>
                                <p className="text-sm leading-relaxed">
                                    <b>{nombreDe(flechaElegida.source)}</b> <span className="italic text-muted-foreground">{String(flechaElegida.label ?? "") || "…"}</span> <b>{nombreDe(flechaElegida.target)}</b>
                                </p>
                                <label className="block space-y-1">
                                    <span className="text-xs font-medium text-muted-foreground">Frase de enlace</span>
                                    <input value={String(flechaElegida.label ?? "")} maxLength={60} autoFocus={flechaElegida.label === FRASE_INICIAL}
                                        onFocus={(e) => flechaElegida.label === FRASE_INICIAL && e.target.select()}
                                        onChange={(e) => editarFlecha(flechaElegida.id, e.target.value)}
                                        placeholder="es un tipo de, produce, se divide en…"
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                                    <span className="text-[11px] text-muted-foreground">Se lee como una oración: concepto de arriba + frase + concepto de abajo.</span>
                                </label>
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" className="flex-1" onClick={() => invertir(flechaElegida)}><ArrowLeftRight className="w-4 h-4 mr-1" /> Invertir</Button>
                                    <Button variant="outline" size="sm" className="flex-1 text-red-700 hover:text-red-800"
                                        onClick={() => setFlechas((es) => es.filter((e) => e.id !== flechaElegida.id))}>
                                        <Trash2 className="w-4 h-4 mr-1" /> Borrar
                                    </Button>
                                </div>
                            </>
                        )}
                    </aside>
                )}
            </div>
        </div>
    );
}

export default function PizarraMapa(props: {
    nodos: NodoMapa[];
    relaciones: RelacionMapa[];
    guardando: boolean;
    onGuardar: (e: EdicionMapa) => void;
    onCerrar: () => void;
}) {
    // Fuera del árbol de la página: un contenedor con transform atraparía el position: fixed.
    useEffect(() => {
        const antes = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = antes; };
    }, []);
    return createPortal(
        <ReactFlowProvider>
            <Lienzo {...props} />
        </ReactFlowProvider>,
        document.body,
    );
}
