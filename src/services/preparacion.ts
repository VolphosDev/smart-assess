import { apiClient } from "./http/client";

/** Lo que Aria prepara al subir un material: el mapa conceptual y la clase. */

export type Importancia = "ESENCIAL" | "APOYO" | "ACCESORIO";

export interface NodoMapa {
    id: string;
    nombre: string;
    tipo?: string;
    importancia: Importancia;
    definicion?: string;
    evidencia?: string;
    seccion?: string;
    conEvidencia?: boolean;
    marcadoPorDocente?: boolean;
}

export interface RelacionMapa {
    desde: string;
    hacia: string;
    etiqueta: string;
}

/** Un punto en que el material se contradice y lo que Aria decidió enseñar. */
export interface Contradiccion {
    tema: string;
    loQueMuestranLosDatos: string;
    loQueAfirmaElTexto: string;
    citaDatos?: string;
    citaTexto?: string;
    seEnsena: "DATOS" | "TEXTO" | "NO_EVALUAR";
    versionCorrecta?: string;
    decididoPorDocente?: boolean;
}

export interface MapaConceptual {
    id: number;
    materialId: number;
    estado: "PUBLICADO" | "BORRADOR" | "APROBADO" | "OCULTO";
    contenido: { nodos?: NodoMapa[]; relaciones?: RelacionMapa[]; preguntasDelMaterial?: string[]; secciones?: string[]; contradicciones?: Contradiccion[] };
    nodos?: number;
    nodosSinEvidencia?: number;
    seccionesCubiertas?: number;
    seccionesTotal?: number;
}

export interface PreguntaRapida {
    enunciado: string;
    opciones: string[];
    correcta: string;
    pista?: string;
}

export interface PasoClase {
    nodo: string;
    titulo: string;
    explicacion: string;
    analogia?: string;
    dondeFalla?: string;
    pregunta: PreguntaRapida;
    reexplicacion: string;
    ilustracion?: string;
}

export interface ImagenPaso {
    id: number;
    paso: number;
    estado: "PENDIENTE" | "APROBADA" | "RECHAZADA" | "FALLIDA";
    estilo?: string;
    validacion?: string | null;
    /** Se pide aparte, con la sesión: ver ImagenProtegida. */
    url?: string | null;
}

export interface ClaseAria {
    id: number;
    gradoId?: number | null;
    grado?: string | null;
    estado: "PUBLICADA" | "BORRADOR" | "APROBADA" | "OCULTA";
    contenido: { titulo?: string; introduccion?: string; pasos?: PasoClase[]; cierre?: string };
    observaciones?: string | null;
    imagenes: ImagenPaso[];
}

/** Una pregunta del banco que Aria preparó para las charlas (ver BancoCharlaService.paraDocente). */
export interface PreguntaDeCharla {
    id: number;
    tipo: string;
    nivel: string;
    concepto?: string | null;
    enunciado: string;
    textoBase?: string | null;
    opciones: string[];
    respuesta?: string | null;
    justificacion?: string | null;
    entregas: number;
}

export const preparacionApi = {
    mapas: (semanaId: string) => apiClient.get<MapaConceptual[]>(`/mapas/semana/${semanaId}`),
    revisarMapa: (id: number, cambios: { importancias?: Record<string, Importancia>; quitar?: string[]; estado?: string; decisiones?: Record<string, Contradiccion["seEnsena"]> }) =>
        apiClient.put<MapaConceptual>(`/mapas/${id}`, cambios),
    regenerarMapa: (id: number) => apiClient.post<{ mensaje: string }>(`/mapas/${id}/regenerar`, {}),

    clase: (semanaId: string) => apiClient.get<{ clase: ClaseAria | null; preparando: boolean }>(`/clases/semana/${semanaId}`),
    revisionClases: (semanaId: string) =>
        apiClient.get<{ clases: ClaseAria[]; banco: Record<string, number> }>(`/clases/semana/${semanaId}/revision`),
    bancoDeCharla: (semanaId: string) => apiClient.get<{ preguntas: PreguntaDeCharla[] }>(`/clases/semana/${semanaId}/banco`),
    revisarClase: (id: number, estado: string) => apiClient.put<ClaseAria>(`/clases/${id}`, { estado }),
    revisarImagen: (id: number, estado: "APROBADA" | "RECHAZADA") => apiClient.put<{ estado: string }>(`/clases/imagen/${id}`, { estado }),
    otraImagen: (id: number) => apiClient.post<{ mensaje: string }>(`/clases/imagen/${id}/otra`, {}),
};
