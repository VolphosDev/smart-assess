import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const LIMITE_SCROLL = 350;

interface TextoBaseProps {
    texto?: string | null;
    className?: string;
}

/** Texto de apoyo (caso, experimento, datos) que la pregunta necesita para entenderse. */
export function TextoBase({ texto, className }: TextoBaseProps) {
    const limpio = texto?.trim();
    if (!limpio) return null;
    const largo = limpio.length > LIMITE_SCROLL;

    return (
        <section aria-label="Texto de la pregunta" className={cn("rounded-2xl border bg-card text-foreground p-4", className)}>
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-muted-foreground mb-2">
                <BookOpen className="w-4 h-4" aria-hidden /> Lee este texto
            </p>
            <div className={cn("whitespace-pre-line leading-relaxed", largo && "max-h-48 md:max-h-64 overflow-y-auto pr-1")} tabIndex={largo ? 0 : undefined}>
                {limpio}
            </div>
        </section>
    );
}

export default TextoBase;
