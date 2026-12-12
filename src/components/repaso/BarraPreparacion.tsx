import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { preparacionApi, type EstadoPreparacion } from "@/services/preparacion";
import { textoTiempoRestante } from "@/lib/tiempoRestante";

const NOMBRES: Record<string, { titulo: string; enCurso: string }> = {
    guardar: { titulo: "Guardar el material", enCurso: "Aria está guardando y leyendo el material (las páginas escaneadas tardan más)" },
    mapa: { titulo: "Mapa conceptual", enCurso: "Aria está leyendo el material y armando su mapa conceptual" },
    banco: { titulo: "Banco de preguntas", enCurso: "Aria está preparando y revisando las preguntas de la charla" },
    clase: { titulo: "Clase de Aria", enCurso: "Aria está escribiendo la clase con preguntas intercaladas" },
    hojas: { titulo: "Hojas de repaso", enCurso: "Aria está armando las hojas de repaso" },
};

/**
 * Lo que Aria prepara después de subir un material se hace en segundo plano y en una sola fila:
 * puede tardar 10 minutos o un poco más, más si hay otros materiales antes. Sin esta barra la pantalla
 * solo decía «tarda unos minutos» y parecía que no pasaba nada.
 */
export default function BarraPreparacion({ semanaId }: { semanaId: string }) {
    const qc = useQueryClient();
    const { data } = useQuery({
        queryKey: ["preparacion", semanaId],
        queryFn: () => preparacionApi.estadoPreparacion(semanaId),
        enabled: !!semanaId,
        // Rápido mientras trabaja; despacio cuando no hay nada, por si el material recién terminó de subir.
        refetchInterval: (q) => (q.state.data?.activo ? 5000 : 20000),
    });

    // Cada vez que una etapa termina, se recarga lo que esa etapa produjo.
    const hechas = useRef<string>("");
    useEffect(() => {
        if (!data) return;
        const ahora = data.etapas.filter((e) => e.estado === "hecho").map((e) => e.etapa).join(",");
        if (hechas.current && hechas.current !== ahora) {
            qc.invalidateQueries({ queryKey: ["mapas", semanaId, "docente"] });
            qc.invalidateQueries({ queryKey: ["clases", semanaId, "docente"] });
            qc.invalidateQueries({ queryKey: ["banco-charla", semanaId] });
            qc.invalidateQueries({ queryKey: ["semana", semanaId] });
        }
        hechas.current = ahora;
    }, [data, qc, semanaId]);

    if (!data?.activo) return null;
    return <Barra estado={data} />;
}

export function Barra({ estado }: { estado: EstadoPreparacion }) {
    const { etapas, delante } = estado;
    const listas = etapas.filter((e) => e.estado === "hecho").length;
    const actual = etapas.find((e) => e.estado === "en_curso");
    // Media etapa por la que está en curso, para que la barra no se quede quieta en 0.
    const porcentaje = Math.round(((listas + (actual ? 0.5 : 0)) / etapas.length) * 100);
    const mensaje = actual
        ? `${NOMBRES[actual.etapa]?.enCurso ?? "Aria está trabajando"}…`
        : delante > 0
          ? `En espera: Aria termina antes ${delante === 1 ? "1 tarea" : `${delante} tareas`} de otros materiales.`
          : "En espera: empieza en un momento.";

    return (
        <div data-guide="docente-preparacion" className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3" role="status" aria-live="polite">
            <div className="flex items-center gap-2 text-sm font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                <span className="flex-1">{mensaje}</span>
                {textoTiempoRestante(estado.segundosRestantes) && (
                    <span className="shrink-0 text-xs font-semibold text-primary bg-primary/15 rounded-full px-2.5 py-1" title="Aproximado: se ajusta con cada material que Aria prepara">
                        {textoTiempoRestante(estado.segundosRestantes)} (aprox.)
                    </span>
                )}
            </div>
            <Progress value={porcentaje} className="h-2" />
            <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {etapas.map((e) => (
                    <li
                        key={e.etapa}
                        className={
                            "flex items-center gap-1.5 " +
                            (e.estado === "hecho" ? "text-foreground" : e.estado === "en_curso" ? "text-primary font-semibold" : "text-muted-foreground")
                        }
                    >
                        {e.estado === "hecho" ? (
                            <Check className="w-3.5 h-3.5" />
                        ) : e.estado === "en_curso" ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-current inline-block" />
                        )}
                        {NOMBRES[e.etapa]?.titulo ?? e.etapa}
                    </li>
                ))}
            </ol>
            <p className="text-xs text-muted-foreground">
                Puede tardar unos 10 minutos o un poco más por material, más si tiene páginas escaneadas. Puedes cerrar o salir de esta página sin problema: Aria sigue trabajando y lo
                que termine aparecerá aquí. Mientras tanto, los alumnos ya pueden usar la charla.
            </p>
        </div>
    );
}

/** Estado fijo para la guía del docente, que usa una semana de ejemplo sin servidor. */
export const ESTADO_DEMO: EstadoPreparacion = {
    activo: true,
    delante: 0,
    segundosRestantes: 480,
    etapas: [
        { etapa: "guardar", estado: "hecho" },
        { etapa: "mapa", estado: "hecho" },
        { etapa: "banco", estado: "en_curso" },
        { etapa: "clase", estado: "en_cola" },
        { etapa: "hojas", estado: "en_cola" },
    ],
};
