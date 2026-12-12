import { describe, expect, it } from "vitest";
import { textoTiempoRestante } from "@/lib/tiempoRestante";

describe("textoTiempoRestante", () => {
    it("redondea hacia arriba a la siguiente marca de 5 minutos", () => {
        expect(textoTiempoRestante(11 * 60)).toBe("Faltan unos 15 minutos");
        expect(textoTiempoRestante(20 * 60)).toBe("Faltan unos 20 minutos");
    });
    it("da mensajes cortos al final y nada si no hay estimado", () => {
        expect(textoTiempoRestante(4 * 60)).toBe("Faltan menos de 5 minutos");
        expect(textoTiempoRestante(60)).toBe("Ya casi termina");
        expect(textoTiempoRestante(undefined)).toBeNull();
    });
});
