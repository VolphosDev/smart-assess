import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { CargaConAria } from "@/components/charla/CargaConAria";
import { AriaPatinando } from "@/components/gamificacion/AriaPatinando";
import { AccesoriosAriaContext, VarianteAriaContext, type VarianteAria } from "@/lib/ariaAccesorios";
import { avanceEstimado, SEGUNDOS_LENTA } from "@/lib/cargaAria";

function conAria(variante: VarianteAria, accesorios: string[], el: JSX.Element) {
    return (
        <VarianteAriaContext.Provider value={variante}>
            <AccesoriosAriaContext.Provider value={accesorios}>{el}</AccesoriosAriaContext.Provider>
        </VarianteAriaContext.Provider>
    );
}

describe("Avance estimado de la carga", () => {
    it("sube rápido al principio, frena y nunca llega solo a los libros", () => {
        expect(avanceEstimado(0)).toBe(0);
        expect(avanceEstimado(5)).toBeGreaterThan(0.35);
        expect(avanceEstimado(20)).toBeGreaterThan(0.78);
        expect(avanceEstimado(20)).toBeLessThan(0.85);
        expect(avanceEstimado(600)).toBeLessThan(0.93);
    });
});

describe("Pantalla de carga con Aria", () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it("la juvenil va en skate y la clásica camina", () => {
        const juvenil = render(conAria("nocturna", [], <CargaConAria primaria={false} listo={false} onTerminar={() => {}} />));
        expect(juvenil.container.querySelector('[aria-label="Aria en skate"]')).toBeTruthy();
        juvenil.unmount();
        const clasica = render(conAria("clasica", [], <CargaConAria primaria listo={false} onTerminar={() => {}} />));
        expect(clasica.container.querySelector('[aria-label="Aria caminando"]')).toBeTruthy();
    });

    it("la dorada camina aunque el alumno use la juvenil", () => {
        const { container } = render(conAria("nocturna", ["dorada"], <CargaConAria primaria={false} listo={false} onTerminar={() => {}} />));
        expect(container.querySelector('[aria-label="Aria caminando"]')).toBeTruthy();
    });

    it("al llegar las preguntas termina la carrera y recién entonces avisa", () => {
        const onTerminar = vi.fn();
        const { rerender } = render(conAria("clasica", [], <CargaConAria primaria listo={false} onTerminar={onTerminar} />));
        act(() => { vi.advanceTimersByTime(8000); });
        rerender(conAria("clasica", [], <CargaConAria primaria listo onTerminar={onTerminar} />));
        expect(screen.getByText("¡Listo, vamos!")).toBeTruthy();
        act(() => { vi.advanceTimersByTime(400); });
        expect(onTerminar).not.toHaveBeenCalled();
        act(() => { vi.advanceTimersByTime(900); });
        expect(onTerminar).toHaveBeenCalledTimes(1);
    });

    it("si tarda más de lo normal, Aria se sienta a leer y lo dice", () => {
        render(conAria("nocturna", [], <CargaConAria primaria={false} listo={false} onTerminar={() => {}} />));
        act(() => { vi.advanceTimersByTime((SEGUNDOS_LENTA + 1) * 1000); });
        expect(screen.getByText(/El tema es largo|Sigo en eso/)).toBeTruthy();
        expect(screen.queryByLabelText("Aria en skate")).toBeNull();
    });
});

describe("Aria en skate", () => {
    it("lleva la bufanda puesta y se puede dejar quieta", () => {
        const { container } = render(conAria("nocturna", ["bufanda"], <AriaPatinando rodando={false} />));
        expect(container.querySelector('path[fill="#EF4444"]')).toBeTruthy();
        expect(container.querySelector(".aria-skate-empuje.quieta")).toBeTruthy();
    });
});
