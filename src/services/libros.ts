import { apiClient } from "./http/client";

/** Subir un libro o cuaderno completo y repartirlo por semanas (ver RepartirLibro). */
export interface CapituloLibro {
    indice: number;
    titulo: string;
    desde: number;
    hasta: number;
    muestra: string;
}

export interface AnalisisLibro {
    libroId: string;
    nombre: string;
    esPdf: boolean;
    paginas: number;
    metodo: string;
    capitulos: CapituloLibro[];
}

export interface AsignacionLibro {
    capitulos: number[];
    /** null crea una semana nueva. */
    semanaId: string | null;
    nombreTema: string | null;
    /** Páginas que fijó el docente (PDF). Si vienen, mandan sobre las de los capítulos. */
    rangos?: { desde: number; hasta: number }[];
}

export const librosApi = {
    analizar: (cursoId: string, archivo: File) => {
        const form = new FormData();
        form.append("archivo", archivo);
        return apiClient.postForm<AnalisisLibro>(`/libros/curso/${cursoId}/analizar`, form);
    },
    repartir: (libroId: string, cursoId: string, asignaciones: AsignacionLibro[]) =>
        apiClient.post<{ partes: { semanaId: string; nombreArchivo: string; ingestaId: string; paginas: number }[] }>(
            `/libros/${libroId}/repartir`, { cursoId, asignaciones }),
};
