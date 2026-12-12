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
    /** Lo escribió el docente en la pizarra: no tiene cita del material. */
    agregadoPorDocente?: boolean;
    editadoPorDocente?: boolean;
    /** Dónde lo dejó el docente en la pizarra. */
    pos?: { x: number; y: number };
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
    /** El docente escribió la versión con sus palabras: Aria la presenta como aclaración suya. */
    notaDelDocente?: boolean;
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
    /** PENDIENTE: espera la revisión del docente y el alumno no la recibe. */
    estado?: "PENDIENTE" | "APROBADA";
    /** El docente la editó y aún no aprueba los cambios: el alumno ve la versión anterior. */
    cambiosSinAprobar?: boolean;
}

/** Lo que el docente puede cambiar de una pregunta del banco; lo que no se envía queda igual. */
export interface EdicionPreguntaBanco {
    enunciado?: string;
    textoBase?: string;
    opciones?: string[];
    respuesta?: string;
    justificacion?: string;
}

export const preparacionApi = {
    mapas: (semanaId: string) => apiClient.get<MapaConceptual[]>(`/mapas/semana/${semanaId}`),
    revisarMapa: (id: number, cambios: {
        importancias?: Record<string, Importancia>; quitar?: string[]; estado?: string; decisiones?: Record<string, Contradiccion["seEnsena"]>;
        /** Edición completa desde la pizarra: reemplaza los conceptos y las flechas. */
        nodos?: { id: string; nombre: string; definicion?: string; importancia: Importancia; pos?: { x: number; y: number } }[];
        relaciones?: RelacionMapa[];
        /** Lo que Aria enseña en cada contradicción, corregido por el docente (por tema). */
        versiones?: Record<string, string>;
    }) =>
        apiClient.put<MapaConceptual>(`/mapas/${id}`, cambios),
    regenerarMapa: (id: number) => apiClient.post<{ mensaje: string }>(`/mapas/${id}/regenerar`, {}),

    clase: (semanaId: string) => apiClient.get<{ clase: ClaseAria | null; preparando: boolean }>(`/clases/semana/${semanaId}`),
    /** En qué va la preparación en segundo plano de la semana (mapa, banco, clase y hojas). */
    estadoPreparacion: (semanaId: string) => apiClient.get<EstadoPreparacion>(`/clases/semana/${semanaId}/preparacion`),
    /** Ids de las semanas del curso que Aria está preparando (para la lista de semanas). */
    semanasEnPreparacion: (cursoId: string) => apiClient.get<{ semanas: string[] }>(`/clases/curso/${cursoId}/preparacion`),
    revisionClases: (semanaId: string) =>
        apiClient.get<{ clases: ClaseAria[]; banco: Record<string, number> }>(`/clases/semana/${semanaId}/revision`),
    bancoDeCharla: (semanaId: string) => apiClient.get<{ preguntas: PreguntaDeCharla[] }>(`/clases/semana/${semanaId}/banco`),
    editarPreguntaBanco: (id: number, cambios: EdicionPreguntaBanco) => apiClient.put<{ guardada: boolean }>(`/clases/banco/${id}`, cambios),
    descartarCambiosBanco: (id: number) => apiClient.delete<{ descartados: boolean }>(`/clases/banco/${id}/borrador`),
    aprobarPreguntaBanco: (id: number) => apiClient.post<{ aprobada: boolean }>(`/clases/banco/${id}/aprobar`, {}),
    rechazarPreguntaBanco: (id: number) => apiClient.delete<{ rechazada: boolean }>(`/clases/banco/${id}`),
    aprobarLoteBanco: (semanaId: string) => apiClient.post<{ aprobadas: number }>(`/clases/semana/${semanaId}/banco/aprobar`, {}),
    reponerBanco: (semanaId: string) => apiClient.post<{ reponiendo: boolean }>(`/clases/semana/${semanaId}/banco/reponer`, {}),
    revisarClase: (id: number, estado: string) => apiClient.put<ClaseAria>(`/clases/${id}`, { estado }),
    revisarImagen: (id: number, estado: "APROBADA" | "RECHAZADA") => apiClient.put<{ estado: string }>(`/clases/imagen/${id}`, { estado }),
    otraImagen: (id: number) => apiClient.post<{ mensaje: string }>(`/clases/imagen/${id}/otra`, {}),
};

export type EtapaPreparacion = "guardar" | "mapa" | "banco" | "clase" | "hojas";

export interface EstadoPreparacion {
    /** true mientras alguna etapa de la semana está en curso o en la fila. */
    activo: boolean;
    etapas: { etapa: EtapaPreparacion; estado: "en_curso" | "en_cola" | "hecho" }[];
    /** Trabajos de otras semanas que van antes en la fila. */
    delante: number;
    /** Estimado del servidor de lo que falta para terminar todas las fases. */
    segundosRestantes?: number;
}
