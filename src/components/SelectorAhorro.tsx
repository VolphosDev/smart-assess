import { useState } from "react";
import { Leaf } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useModoAhorro, type PreferenciaAhorro } from "@/lib/modoAhorro";
import { authApi } from "@/services/auth";
import { cn } from "@/lib/utils";

const OPCIONES: { id: PreferenciaAhorro; texto: string }[] = [
    { id: "auto", texto: "Automático" },
    { id: "si", texto: "Siempre" },
    { id: "no", texto: "Nunca" },
];

/**
 * Modo ahorro de energía, junto al selector de tema. Explica en una línea por qué ahorra y deja
 * avisar si la app va lenta o gasta mucha batería: así llegan los comentarios sobre rendimiento.
 */
export function SelectorAhorro({ className }: { className?: string }) {
    const { activo, preferencia, motivo, setPreferencia } = useModoAhorro();
    const [aviso, setAviso] = useState("");
    const [enviado, setEnviado] = useState<"no" | "enviando" | "ok" | "error">("no");

    const enviar = async () => {
        let correo = "";
        try { correo = JSON.parse(localStorage.getItem("user") || "{}")?.email ?? ""; } catch { /* sin sesión guardada */ }
        setEnviado("enviando");
        try {
            await authApi.soporte(correo, "La app va lenta, consume muchos datos o batería", aviso.trim());
            setEnviado("ok");
            setAviso("");
        } catch {
            setEnviado("error");
        }
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button type="button" title={activo ? "Modo ahorro activo" : "Modo ahorro de energía"} aria-label="Modo ahorro de energía"
                    className={cn("grid place-items-center w-9 h-9 rounded-lg border border-border transition-colors",
                        activo ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200" : "bg-muted text-muted-foreground hover:text-foreground",
                        className)}>
                    <Leaf className="w-4 h-4" />
                </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 space-y-3 text-sm">
                <div>
                    <p className="font-semibold">Modo ahorro de energía {activo ? "· activo" : ""}</p>
                    <p className="text-muted-foreground mt-1">
                        Apaga animaciones y efectos 3D y no adelanta descargas. Tu equipo trabaja menos, gasta menos batería y datos, y
                        la app funciona mejor en equipos más antiguos. Cada envío de datos también consume energía en servidores y redes.
                    </p>
                    {activo && motivo && <p className="mt-1 text-xs">Se activó porque {motivo}.</p>}
                </div>
                <div role="radiogroup" aria-label="Cuándo usar el modo ahorro" className="flex gap-1 rounded-lg bg-muted p-0.5">
                    {OPCIONES.map((o) => (
                        <button key={o.id} type="button" role="radio" aria-checked={preferencia === o.id} onClick={() => setPreferencia(o.id)}
                            className={cn("flex-1 rounded-md py-1.5 text-xs font-semibold", preferencia === o.id ? "bg-card shadow-sm" : "text-muted-foreground")}>
                            {o.texto}
                        </button>
                    ))}
                </div>
                <p className="text-xs text-muted-foreground">En automático se enciende si tu batería baja del 20 % sin cargar, si pediste ahorrar datos o si prefieres menos movimiento.</p>
                <div className="border-t border-border pt-3 space-y-2">
                    <label htmlFor="aviso-rendimiento" className="font-semibold block">¿La app va lenta o gasta mucha batería?</label>
                    <textarea id="aviso-rendimiento" rows={2} value={aviso} onChange={(e) => { setAviso(e.target.value); setEnviado("no"); }}
                        placeholder="Cuéntanos qué pasó y en qué pantalla"
                        className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
                    <button type="button" onClick={enviar} disabled={aviso.trim().length < 5 || enviado === "enviando"}
                        className="rounded-md bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold disabled:opacity-50">
                        {enviado === "enviando" ? "Enviando…" : "Enviar aviso"}
                    </button>
                    {enviado === "ok" && <p className="text-xs text-emerald-700 dark:text-emerald-300">Gracias, lo revisaremos.</p>}
                    {enviado === "error" && <p className="text-xs text-destructive">No se pudo enviar. Inténtalo de nuevo.</p>}
                </div>
            </PopoverContent>
        </Popover>
    );
}
