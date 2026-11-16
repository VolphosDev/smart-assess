import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/**
 * Modo ahorro de energía.
 *
 * Se activa solo cuando el dispositivo lo pide: batería baja y sin cargar, ahorro de datos activado
 * o preferencia de menos movimiento. También se puede forzar a mano. En ahorro se apagan las
 * animaciones, los efectos 3D (el archivo más pesado de la app) y la precarga de materiales: menos
 * trabajo para el procesador y menos datos, lo que alarga la batería y deja usar la app en equipos
 * más viejos.
 */
export type PreferenciaAhorro = "auto" | "si" | "no";

interface EstadoAhorro {
    activo: boolean;
    preferencia: PreferenciaAhorro;
    motivo: string | null;
    setPreferencia: (p: PreferenciaAhorro) => void;
}

const CLAVE = "semantika.modoAhorro";
const Contexto = createContext<EstadoAhorro>({ activo: false, preferencia: "auto", motivo: null, setPreferencia: () => {} });

interface Bateria extends EventTarget { level: number; charging: boolean }
type NavegadorConExtras = Navigator & { getBattery?: () => Promise<Bateria>; connection?: { saveData?: boolean } };

function leerPreferencia(): PreferenciaAhorro {
    try {
        const v = localStorage.getItem(CLAVE);
        return v === "si" || v === "no" ? v : "auto";
    } catch {
        return "auto";
    }
}

/** Lo consultan los módulos que no son componentes, como la precarga de materiales. */
export function modoAhorroActivo(): boolean {
    return typeof document !== "undefined" && document.documentElement.dataset.ahorro === "1";
}

export function ModoAhorroProvider({ children }: { children: ReactNode }) {
    const [preferencia, setPref] = useState<PreferenciaAhorro>(leerPreferencia);
    const [motivoAuto, setMotivoAuto] = useState<string | null>(null);

    useEffect(() => {
        const nav = navigator as NavegadorConExtras;
        const movimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)");
        let bateria: Bateria | null = null;
        const evaluar = () => {
            if (bateria && !bateria.charging && bateria.level <= 0.2) return setMotivoAuto("tu batería está baja");
            if (nav.connection?.saveData) return setMotivoAuto("pediste ahorrar datos");
            if (movimiento?.matches) return setMotivoAuto("prefieres menos movimiento");
            setMotivoAuto(null);
        };
        evaluar();
        movimiento?.addEventListener?.("change", evaluar);
        nav.getBattery?.().then((b) => {
            bateria = b;
            b.addEventListener("levelchange", evaluar);
            b.addEventListener("chargingchange", evaluar);
            evaluar();
        }).catch(() => { /* el navegador no informa la batería */ });
        return () => {
            movimiento?.removeEventListener?.("change", evaluar);
            bateria?.removeEventListener("levelchange", evaluar);
            bateria?.removeEventListener("chargingchange", evaluar);
        };
    }, []);

    const activo = preferencia === "si" || (preferencia === "auto" && motivoAuto !== null);
    useEffect(() => {
        document.documentElement.dataset.ahorro = activo ? "1" : "0";
    }, [activo]);

    const setPreferencia = (p: PreferenciaAhorro) => {
        setPref(p);
        try { localStorage.setItem(CLAVE, p); } catch { /* sin almacenamiento: vale solo esta sesión */ }
    };
    const motivo = preferencia === "si" ? "lo activaste tú" : preferencia === "auto" ? motivoAuto : null;
    return (
        <Contexto.Provider value={{ activo, preferencia, motivo, setPreferencia }}>
            {/* En ahorro, framer-motion salta las animaciones de entrada y movimiento. */}
            <MotionConfig reducedMotion={activo ? "always" : "user"}>{children}</MotionConfig>
        </Contexto.Provider>
    );
}

export function useModoAhorro() {
    return useContext(Contexto);
}
