import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { preparacionApi } from "@/services/preparacion";

/**
 * Las semanas del curso que Aria está preparando, para marcarlas en la lista de semanas.
 * Consulta cada 15 s solo mientras alguna está en preparación; si no, una vez al abrir la lista.
 * Cuando una semana termina, se recarga la lista para que su número de preguntas se actualice.
 */
export function useSemanasEnPreparacion(cursoId: string, habilitado = true): Set<string> {
    const qc = useQueryClient();
    const { data } = useQuery({
        queryKey: ["preparacion-curso", cursoId],
        queryFn: () => preparacionApi.semanasEnPreparacion(cursoId),
        enabled: !!cursoId && habilitado,
        refetchInterval: (q) => ((q.state.data?.semanas.length ?? 0) > 0 ? 15000 : false),
    });
    const ids = data?.semanas ?? [];
    const antes = useRef<string[]>([]);
    useEffect(() => {
        if (antes.current.some((id) => !ids.includes(id))) {
            qc.invalidateQueries({ queryKey: ["semanas", cursoId] });
        }
        antes.current = ids;
    }, [ids.join(","), cursoId, qc]); // eslint-disable-line react-hooks/exhaustive-deps
    return new Set(ids.map(String));
}
