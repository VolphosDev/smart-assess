import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, Volume2, X } from "lucide-react";
import { AriaSvg } from "@/components/Aria";
import { MapaVista } from "@/components/repaso/MapaVista";
import { ImagenProtegida } from "@/components/repaso/ImagenProtegida";
import { callarAria, hablarComoAria } from "@/lib/vozAria";
import { preparacionApi, type NodoMapa, type RelacionMapa } from "@/services/preparacion";
import { cn } from "@/lib/utils";

type Fase = "inicio" | "explica" | "pregunta" | "fin";

/**
 * Clase de Aria: recorre el mapa conceptual paso a paso. Tras cada paso, una pregunta corta; si
 * el alumno falla, Aria vuelve a explicar con otras palabras y deja intentarlo otra vez. Las
 * ilustraciones solo aparecen si el docente las aprobó.
 */
export default function ClaseConAria() {
    const { courseId = "", semanaId = "" } = useParams();
    const { data, isLoading } = useQuery({
        queryKey: ["clase-aria", semanaId],
        queryFn: () => preparacionApi.clase(semanaId),
        refetchInterval: (q) => (q.state.data?.preparando ? 20000 : false),
    });
    const { data: mapas = [] } = useQuery({ queryKey: ["mapas", semanaId], queryFn: () => preparacionApi.mapas(semanaId) });
    const nodos: NodoMapa[] = useMemo(() => mapas.flatMap((m) => m.contenido.nodos ?? []), [mapas]);
    const relaciones: RelacionMapa[] = useMemo(() => mapas.flatMap((m) => m.contenido.relaciones ?? []), [mapas]);

    const [fase, setFase] = useState<Fase>("inicio");
    const [i, setI] = useState(0);
    const [elegida, setElegida] = useState<string | null>(null);
    const [fallos, setFallos] = useState(0);
    const [aciertosDirectos, setAciertosDirectos] = useState(0);
    const [hablando, setHablando] = useState(false);
    useEffect(() => () => callarAria(), []);

    const volver = `/app/curso/${courseId}/semana/${semanaId}`;
    if (isLoading) return <div className="py-24 text-center font-juego text-xl">Aria está ordenando su clase…</div>;
    const clase = data?.clase;
    if (!clase) {
        return (
            <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
                <AriaSvg estado="leyendo" className="w-48 h-48 mx-auto" />
                <p className="font-juego text-2xl font-extrabold">
                    {data?.preparando ? "Aria todavía está preparando la clase de esta semana." : "Esta semana aún no tiene clase de Aria."}
                </p>
                <Link to={volver} className="boton-juego inline-flex px-6 py-3 bg-card font-bold">Volver</Link>
            </div>
        );
    }
    const pasos = clase.contenido.pasos ?? [];
    const paso = pasos[i];
    const imagen = clase.imagenes.find((im) => im.paso === i && im.url);
    const vistos = pasos.slice(0, fase === "fin" ? pasos.length : i).map((p) => p.nodo);

    const leer = (texto: string) => {
        if (hablando) { callarAria(); setHablando(false); return; }
        setHablando(hablarComoAria(texto, { alTerminar: () => setHablando(false) }));
    };
    const responder = (op: string) => {
        if (elegida === paso.pregunta.correcta) return;
        setElegida(op);
        if (op === paso.pregunta.correcta) { if (fallos === 0) setAciertosDirectos((n) => n + 1); }
        else setFallos((n) => n + 1);
    };
    const siguiente = () => {
        callarAria(); setHablando(false); setElegida(null); setFallos(0);
        if (i + 1 < pasos.length) { setI(i + 1); setFase("explica"); } else setFase("fin");
    };
    const acerto = elegida === paso?.pregunta.correcta;
    const estadoAria = fase === "fin" ? "celebrando" : acerto ? "orgullosa" : elegida ? "confundido" : hablando ? "hablando" : "emocionado";

    return (
        <div className="max-w-5xl mx-auto space-y-5">
            <Link to={volver} className="inline-flex items-center gap-2 font-bold text-muted-foreground hover:text-foreground">
                <ArrowLeft className="w-4 h-4" /> Volver a la semana
            </Link>

            {nodos.length > 0 && (
                <section className="pieza rounded-3xl bg-card p-3">
                    <MapaVista nodos={nodos} relaciones={relaciones} actual={fase === "explica" || fase === "pregunta" ? paso?.nodo : undefined} vistos={vistos} compacto={fase !== "inicio"} />
                </section>
            )}

            <section className="grid md:grid-cols-[220px_minmax(0,1fr)] gap-4 items-start">
                <div className="hidden md:block"><AriaSvg estado={estadoAria} className="w-full h-auto" /></div>
                <div className="pieza rounded-3xl bg-card p-6 space-y-4">
                    {fase === "inicio" && (
                        <>
                            <h1 className="font-juego text-3xl font-extrabold">{clase.contenido.titulo}</h1>
                            <p className="text-lg">{clase.contenido.introduccion}</p>
                            <p className="text-sm text-muted-foreground">{pasos.length} pasos · después de cada uno, una pregunta corta.</p>
                            <button type="button" onClick={() => setFase("explica")} className="boton-juego px-8 py-3 bg-[var(--j-oro)] text-[var(--j-tinta)] font-juego text-xl font-extrabold">
                                Empezar la clase
                            </button>
                        </>
                    )}

                    {(fase === "explica" || fase === "pregunta") && paso && (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-bold text-muted-foreground">Paso {i + 1} de {pasos.length}</p>
                                <button type="button" onClick={() => leer(fase === "explica" ? paso.explicacion : paso.pregunta.enunciado)}
                                    className="inline-flex items-center gap-1.5 text-sm font-bold min-h-[40px] px-3 rounded-xl border-2 border-[var(--j-tinta)]">
                                    <Volume2 className="w-4 h-4" /> {hablando ? "Callar" : "Escuchar"}
                                </button>
                            </div>
                            <h2 className="font-juego text-2xl font-extrabold">{paso.titulo}</h2>
                        </>
                    )}

                    {fase === "explica" && paso && (
                        <>
                            <p className="text-lg leading-relaxed">{paso.explicacion}</p>
                            {imagen && (
                                <ImagenProtegida url={imagen.url!} alt={paso.ilustracion || paso.titulo}
                                    className="rounded-2xl border-2 border-[var(--j-tinta)] w-full max-w-md mx-auto" />
                            )}
                            {paso.analogia && (
                                <div className="rounded-2xl bg-[#FFF7E0] dark:bg-amber-950/40 p-4">
                                    <p><span className="font-extrabold">Imagínalo así: </span>{paso.analogia}</p>
                                    {paso.dondeFalla && <p className="mt-1 text-sm"><span className="font-extrabold">Ojo, aquí no se parece: </span>{paso.dondeFalla}</p>}
                                </div>
                            )}
                            <button type="button" onClick={() => { callarAria(); setHablando(false); setFase("pregunta"); }}
                                className="boton-juego px-6 py-3 bg-[var(--j-oro)] text-[var(--j-tinta)] font-juego text-lg font-extrabold">
                                ¿Lo tienes? Pruébalo
                            </button>
                        </>
                    )}

                    {fase === "pregunta" && paso && (
                        <>
                            <p className="text-lg font-bold">{paso.pregunta.enunciado}</p>
                            <div className="grid gap-2">
                                {paso.pregunta.opciones.map((op) => {
                                    const marcada = elegida === op;
                                    const correcta = acerto && op === paso.pregunta.correcta;
                                    return (
                                        <button key={op} type="button" onClick={() => responder(op)} disabled={acerto}
                                            className={cn("boton-juego text-left px-4 min-h-[52px] font-bold flex items-center gap-2",
                                                correcta ? "bg-[#DCF7E6]" : marcada ? "bg-[#FDE2E2]" : "bg-card")}>
                                            {correcta ? <Check className="w-5 h-5 shrink-0" /> : marcada ? <X className="w-5 h-5 shrink-0" /> : null}
                                            {op}
                                        </button>
                                    );
                                })}
                            </div>
                            {elegida && !acerto && (
                                <div className="rounded-2xl bg-[#EEF6FF] dark:bg-sky-950/40 p-4 space-y-1">
                                    {paso.pregunta.pista && <p><span className="font-extrabold">Pista: </span>{paso.pregunta.pista}</p>}
                                    <p><span className="font-extrabold">Te lo explico de otra forma: </span>{paso.reexplicacion}</p>
                                    <p className="text-sm text-muted-foreground">Vuelve a intentarlo.</p>
                                </div>
                            )}
                            {acerto && (
                                <button type="button" onClick={siguiente} className="boton-juego px-6 py-3 bg-[var(--j-oro)] text-[var(--j-tinta)] font-juego text-lg font-extrabold">
                                    {i + 1 < pasos.length ? "Siguiente paso" : "Terminar"}
                                </button>
                            )}
                        </>
                    )}

                    {fase === "fin" && (
                        <>
                            <h2 className="font-juego text-3xl font-extrabold">¡Terminaste la clase!</h2>
                            <p className="text-lg">{clase.contenido.cierre}</p>
                            <p className="font-bold">Acertaste {aciertosDirectos} de {pasos.length} al primer intento.</p>
                            <div className="flex flex-wrap gap-3">
                                <Link to={volver} className="boton-juego px-6 py-3 bg-[var(--j-oro)] text-[var(--j-tinta)] font-juego font-extrabold">Ahora, a charlar con Aria</Link>
                                <button type="button" onClick={() => { setI(0); setFase("inicio"); setAciertosDirectos(0); }} className="boton-juego px-6 py-3 bg-card font-bold">
                                    Repetir la clase
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </section>
            {fase !== "inicio" && fase !== "fin" && <p className="text-center text-xs text-muted-foreground">Esta clase no cuenta para tu nota.</p>}
            {data?.preparando && <p className="text-center text-sm"><Loader2 className="inline w-4 h-4 animate-spin" /> Aria sigue preparando contenido.</p>}
        </div>
    );
}
