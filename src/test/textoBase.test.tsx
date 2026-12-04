import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TextoBase } from "@/components/practice/TextoBase";
import { segundosPara } from "@/hooks/useContrarreloj";
import type { Question } from "@/types/Evaluation";

const pregunta = (extra: Partial<Question> = {}): Question => ({
    enunciado: "¿Qué representa la variable independiente?",
    opciones_o_respuesta: ["Uno", "Dos", "Tres", "Cuatro"],
    justificacion_pregunta: "",
    ...extra,
});

describe("TextoBase", () => {
    it("no renderiza nada con texto vacío o ausente", () => {
        const a = render(<TextoBase texto={undefined} />);
        expect(a.container.firstChild).toBeNull();
        const b = render(<TextoBase texto="   " />);
        expect(b.container.firstChild).toBeNull();
        const c = render(<TextoBase texto={null} />);
        expect(c.container.firstChild).toBeNull();
    });

    it("muestra el encabezado y el texto cuando hay texto", () => {
        render(<TextoBase texto="Sebastián quiere comprobar algo." />);
        expect(screen.getByText("Lee este texto")).toBeTruthy();
        expect(screen.getByText("Sebastián quiere comprobar algo.")).toBeTruthy();
        expect(screen.getByLabelText("Texto de la pregunta")).toBeTruthy();
    });
});

describe("segundosPara con texto base", () => {
    it("sin texto_base da lo mismo que antes", () => {
        const base = segundosPara(pregunta(), "OPCION_MULTIPLE", null);
        expect(segundosPara(pregunta({ texto_base: "" }), "OPCION_MULTIPLE", null)).toBe(base);
        expect(segundosPara(pregunta({ texto_base: "   " }), "OPCION_MULTIPLE", null)).toBe(base);
    });

    it("suma la lectura de un texto de 100 palabras (+25)", () => {
        const texto = Array.from({ length: 100 }, () => "palabra").join(" ");
        const base = segundosPara(pregunta(), "OPCION_MULTIPLE", null);
        expect(segundosPara(pregunta({ texto_base: texto }), "OPCION_MULTIPLE", null)).toBe(base + 25);
    });
});
