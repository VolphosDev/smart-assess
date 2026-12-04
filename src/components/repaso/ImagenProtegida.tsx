import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { API_CONFIG } from "@/services/http/config";

/**
 * Imagen que exige la sesión del usuario. Un <img src> no puede enviar el token, así que se pide
 * con fetch y se muestra como blob. El servidor la manda en JPEG liviano y con caché del navegador:
 * la segunda vez no viaja de nuevo.
 */
export function ImagenProtegida({ url, alt, className }: { url: string; alt: string; className?: string }) {
    const [src, setSrc] = useState<string | null>(null);
    const [fallo, setFallo] = useState(false);
    useEffect(() => {
        let vivo = true;
        let objeto: string | null = null;
        const token = localStorage.getItem("token");
        fetch(`${API_CONFIG.baseUrl}${url}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "include" })
            .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
            .then((b) => { if (!vivo) return; objeto = URL.createObjectURL(b); setSrc(objeto); })
            .catch(() => vivo && setFallo(true));
        return () => { vivo = false; if (objeto) URL.revokeObjectURL(objeto); };
    }, [url]);
    if (fallo) return <ImageOff className="w-8 h-8 text-muted-foreground" aria-label="No se pudo cargar la imagen" />;
    if (!src) return <div className={className} style={{ aspectRatio: "1 / 1" }} aria-busy="true" />;
    return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" />;
}
