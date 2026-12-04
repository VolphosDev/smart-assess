import { apiClient } from "./http/client";

/**
 * Hojas de repaso que Aria escribe por tema y por grado a partir del material del docente.
 * Solo llegan al alumno las que pasaron la verificación contra el material o las que aprobó
 * el docente.
 */
export interface ContenidoHoja {
    titulo?: string;
    ideaCentral?: string;
    /** El puente: ideas previas, de lo que el alumno ya sabe a lo que necesita. */
    antesDeEmpezar?: string[];
    explicacion?: string[];
    analogia?: { comparacion?: string; dondeFalla?: string } | null;
    ejemplo?: string;
    erroresComunes?: string[];
    paraComprobar?: { pregunta: string; respuesta: string }[];
    temaPorEncimaDelGrado?: boolean;
}

export type EstadoHoja = "PUBLICADA" | "BORRADOR" | "APROBADA" | "OCULTA";

export interface HojaRepaso {
    id: number;
    tema: string;
    global: boolean;
    estado: EstadoHoja;
    conPuente: boolean;
    contenido: ContenidoHoja;
    /** Solo para el docente: lo que encontró la verificación automática. */
    observaciones?: string | null;
    legibilidad?: number | null;
    gradoId?: number | null;
    /** Nombre del grado, en la vista del docente. */
    grado?: string | null;
}

export interface HojasDeSemana {
    hojas: HojaRepaso[];
    preparando: boolean;
}

export const hojasRepasoApi = {
    deSemana: (semanaId: string) => apiClient.get<HojasDeSemana>(`/hojas-repaso/semana/${semanaId}`),
    revision: (semanaId: string) => apiClient.get<HojaRepaso[]>(`/hojas-repaso/semana/${semanaId}/revision`),
    revisar: (id: number, cambios: { contenido?: ContenidoHoja; estado?: EstadoHoja }) =>
        apiClient.put<HojaRepaso>(`/hojas-repaso/${id}`, cambios),
    regenerar: (semanaId: string) => apiClient.post<{ mensaje: string }>(`/hojas-repaso/semana/${semanaId}/regenerar`, {}),
};
