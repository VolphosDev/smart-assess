import { useContext, useId } from "react";
import { AccesoriosAriaContext, VarianteAriaContext } from "@/lib/ariaAccesorios";
import { AriaSvg, type ExpresionAria } from "@/components/Aria";

/** Mismo lienzo y misma cabeza que AriaCaminando: las dos son un mismo personaje visto de perfil. */
const ANCHO = 176;
const CABEZA = { x: 78, y: 0, width: 94, height: 84 };
const LINEA = 1.85;
/** Las patas de AriaCaminando terminan en y≈129: la tabla queda justo debajo. */
const TABLA_Y = 129;
const SUELO_Y = 150;

/**
 * Aria de perfil sobre su skate, la de la juvenil (secundaria).
 *
 * EL IMPULSO. Tres patas van sobre la tabla y la trasera cercana empuja: se levanta, baja hasta
 * el suelo delante, barre hacia atrás arrastrando polvo y vuelve a la tabla. Mientras empuja, el
 * cuerpo se agacha un poco (anticipación) y luego se estira al deslizarse. Las ruedas giran
 * siempre y la cola ondea con el viento. Es el mismo dibujo de AriaCaminando: cabeza de AriaSvg
 * montada en el lienzo, tronco y patas con el mismo contorno, colores de la variante y accesorios
 * puestos (bufanda, dorada).
 *
 * `rodando` en false la deja quieta sobre la tabla, sin empujar.
 */
export function AriaPatinando({ className, rodando = true, estado = "emocionado" }: {
    className?: string;
    rodando?: boolean;
    estado?: ExpresionAria;
}) {
    const puestos = useContext(AccesoriosAriaContext);
    const dorada = puestos.includes("dorada");
    const variante = useContext(VarianteAriaContext);
    const nocturna = variante === "nocturna" && !dorada;
    const perro = variante === "perro" && !dorada;
    const idRecorte = `aria-skate-${useId().replace(/:/g, "")}`;

    const FUR = dorada ? "#FCD34D" : nocturna ? "#26222E" : perro ? "#E9A85C" : "#FBF3EA";
    const FUR_LEJOS = dorada ? "#F0B93A" : nocturna ? "#1C1924" : perro ? "#CF8F4C" : "#E9DCCB";
    const FUR_LUZ = dorada ? "#FEF3C7" : perro ? "#FFF4E3" : "#FFFFFF";
    const FUR_DARK = dorada ? "#D97706" : nocturna ? "#3A3444" : perro ? "#C47F3E" : "#C2A38C";
    const TRONCO = nocturna ? "#3F4A5E" : FUR;
    const PATA = nocturna ? "#FFFFFF" : perro ? FUR_LUZ : FUR;
    const PATA_LEJOS = nocturna ? "#D9D4E2" : perro ? "#EAD9C0" : FUR_LEJOS;
    const T = nocturna ? "#0F0B15" : "#2B2140";
    const quieta = rodando ? "" : " quieta";

    const pata = (x: number, clase: string, lejana = false) => {
        const contorno = `M${x - 7},98 C${x - 8},108 ${x - 7},116 ${x - 8},122 C${x - 9},129 ${x + 9},130 ${x + 9},123 C${x + 8},116 ${x + 7},108 ${x + 7},98 Z`;
        return (
            <g className={`aria-skate-pata ${clase}${quieta}`} style={{ transformOrigin: `${x}px 100px` }}>
                <path d={contorno} fill={lejana ? FUR_LEJOS : FUR} />
                <path d={`M${x - 8},120 C${x - 9},129 ${x + 9},130 ${x + 9},123 L${x + 8.4},119 Q${x},122.5 ${x - 8},120 Z`}
                      fill={lejana ? PATA_LEJOS : PATA} />
                <path d={contorno} fill="none" stroke={T} strokeWidth={LINEA} strokeLinejoin="round" />
                <path d={`M${x + 1},124.5 L${x + 1.4},128 M${x + 5},124 L${x + 5.4},127.4`} stroke={T} strokeWidth="1.1" strokeLinecap="round" />
            </g>
        );
    };

    const rueda = (cx: number) => (
        <g>
            <circle cx={cx} cy={TABLA_Y + 13} r="6.4" fill="#2DD4BF" stroke={T} strokeWidth="1.6" />
            <g className={`aria-skate-rueda${quieta}`} style={{ transformOrigin: `${cx}px ${TABLA_Y + 13}px` }}>
                <path d={`M${cx - 4},${TABLA_Y + 13} H${cx + 4} M${cx},${TABLA_Y + 9} V${TABLA_Y + 17}`} stroke="#0F766E" strokeWidth="1.4" strokeLinecap="round" />
            </g>
            <circle cx={cx} cy={TABLA_Y + 13} r="1.6" fill="#F8FAFC" stroke={T} strokeWidth=".8" />
        </g>
    );

    const COLA = "M40,90 C26,92 14,86 8,76 C4,70 -2,70 -6,74";
    const TRONCO_D = "M36,92 C34,76 48,68 66,68 C84,68 100,66 112,70 C124,74 128,86 124,98 C120,109 104,111 84,111 C62,111 38,110 36,92 Z";
    // Tabla de perfil: puntas levantadas (nose y tail), lija negra arriba.
    const TABLA = `M24,${TABLA_Y} L146,${TABLA_Y} Q154,${TABLA_Y} 159,${TABLA_Y - 7} L162,${TABLA_Y - 5} Q157,${TABLA_Y + 6} 146,${TABLA_Y + 6} L24,${TABLA_Y + 6} Q13,${TABLA_Y + 6} 8,${TABLA_Y - 5} L11,${TABLA_Y - 7} Q16,${TABLA_Y} 24,${TABLA_Y} Z`;

    return (
        <div className={`relative ${className ?? ""}`} role="img" aria-label="Aria en skate">
            <style>{`
                /* Ciclo de 1,2 s: levanta, apoya en el suelo, barre hacia atrás, vuelve a la tabla. */
                @keyframes aria-skate-empuje {
                    0%, 100% { transform: translateY(0) rotate(0); }
                    16% { transform: translateY(-6px) rotate(-14deg); }
                    34% { transform: translateY(12px) rotate(-4deg) scaleY(1.32); }
                    58% { transform: translateY(9px) rotate(36deg) scaleY(1.32); }
                    76% { transform: translateY(-7px) rotate(20deg); }
                }
                /* Agacharse al empujar y estirarse al deslizar (aplastar y estirar). */
                @keyframes aria-skate-cuerpo {
                    0%, 100% { transform: translateY(0) rotate(0); }
                    34% { transform: translateY(3px) rotate(2.5deg) scale(1.02, .97); }
                    58% { transform: translateY(1px) rotate(-1.5deg) scale(.99, 1.02); }
                }
                @keyframes aria-skate-cabeza {
                    0%, 100% { transform: translateY(0) rotate(-2deg); }
                    40% { transform: translateY(4px) rotate(2deg); }
                    66% { transform: translateY(-2px) rotate(-3deg); }
                }
                @keyframes aria-skate-tabla { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-1.2px) rotate(-.6deg); } }
                @keyframes aria-skate-gira { to { transform: rotate(360deg); } }
                @keyframes aria-skate-cola { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(9deg); } }
                @keyframes aria-skate-polvo { 0%, 45% { opacity: 0; transform: translate(0, 0) scale(.4); } 55% { opacity: .6; } 100% { opacity: 0; transform: translate(-26px, -8px) scale(1.6); } }
                @keyframes aria-skate-viento { from { transform: translateX(8px); opacity: .5; } to { transform: translateX(-18px); opacity: 0; } }
                .aria-skate-pata { transform-box: view-box; }
                .aria-skate-empuje { animation: aria-skate-empuje 1.2s ease-in-out infinite; }
                .aria-skate-cuerpo { animation: aria-skate-cuerpo 1.2s ease-in-out infinite; transform-origin: 84px ${TABLA_Y}px; transform-box: view-box; }
                .aria-skate-cabeza { animation: aria-skate-cabeza 1.2s ease-in-out .08s infinite; transform-box: view-box; }
                .aria-skate-tabla { animation: aria-skate-tabla .6s ease-in-out infinite; transform-origin: 85px ${TABLA_Y}px; transform-box: view-box; }
                .aria-skate-rueda { animation: aria-skate-gira .32s linear infinite; transform-box: view-box; }
                .aria-skate-cola { animation: aria-skate-cola .5s ease-in-out infinite; transform-origin: 40px 90px; transform-box: view-box; }
                .aria-skate-polvo { animation: aria-skate-polvo 1.2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
                .aria-skate-viento { animation: aria-skate-viento .45s linear infinite; }
                .quieta { animation: none !important; }
                @media (prefers-reduced-motion: reduce) {
                    .aria-skate-empuje, .aria-skate-cuerpo, .aria-skate-cabeza, .aria-skate-tabla, .aria-skate-rueda,
                    .aria-skate-cola, .aria-skate-polvo, .aria-skate-viento { animation: none; }
                }
            `}</style>

            <svg viewBox={`0 0 ${ANCHO} ${SUELO_Y + 4}`} className="w-full h-auto block" style={{ overflow: "visible" }}>
                <defs>
                    <clipPath id={idRecorte}><path d={TRONCO_D} /></clipPath>
                </defs>

                <ellipse cx="85" cy={SUELO_Y} rx="66" ry="4" fill={T} opacity=".14" />

                {rodando && (
                    <>
                        {/* Viento detrás y polvo donde la pata barre el suelo */}
                        {[92, 108, 124].map((y, i) => (
                            <path key={y} className="aria-skate-viento" d={`M${-4 - i * 6},${y} h-${18 - i * 4}`} stroke={T} strokeWidth="2.4"
                                  strokeLinecap="round" opacity=".35" style={{ animationDelay: `${-i * 0.15}s` }} />
                        ))}
                        {[0, 0.12].map((d) => (
                            <circle key={d} className="aria-skate-polvo" cx="44" cy={SUELO_Y - 4} r="4" fill="#CBD5E1" style={{ animationDelay: `${d}s` }} />
                        ))}
                    </>
                )}

                <g className={`aria-skate-tabla${quieta}`}>
                    {/* Ejes y ruedas, detrás de la tabla */}
                    <path d={`M40,${TABLA_Y + 6} L44,${TABLA_Y + 10} L52,${TABLA_Y + 10} L56,${TABLA_Y + 6} M114,${TABLA_Y + 6} L118,${TABLA_Y + 10} L126,${TABLA_Y + 10} L130,${TABLA_Y + 6}`}
                          fill="#94A3B8" stroke={T} strokeWidth="1.3" strokeLinejoin="round" />
                    {rueda(48)}
                    {rueda(122)}
                    <path d={TABLA} fill="#7C3AED" stroke={T} strokeWidth={LINEA} strokeLinejoin="round" />
                    <path d={`M14,${TABLA_Y + .6} L156,${TABLA_Y + .6}`} stroke="#1F1B2B" strokeWidth="1.4" opacity=".85" />
                    <path d={`M60,${TABLA_Y + 3.4} h10 M92,${TABLA_Y + 3.4} h6`} stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
                    <circle cx="80" cy={TABLA_Y + 3.4} r="1.3" fill="#2DD4BF" />
                </g>

                <g className={`aria-skate-cuerpo${quieta}`}>
                    {/* Patas sobre la tabla; la trasera cercana es la que empuja */}
                    {pata(50, "", true)}
                    {pata(98, "", true)}
                    {pata(112, "")}

                    <g className={`aria-skate-cola${quieta}`}>
                        <path d={COLA} fill="none" stroke={T} strokeWidth="9.2" strokeLinecap="round" />
                        <path d={COLA} fill="none" stroke={FUR} strokeWidth="5.6" strokeLinecap="round" />
                        {!nocturna && !perro && <path d="M-2,71.6 C-4,72 -5,73 -6,74" fill="none" stroke={FUR_DARK} strokeWidth="5.6" strokeLinecap="round" />}
                    </g>

                    <path d={TRONCO_D} fill={TRONCO} />
                    <g clipPath={`url(#${idRecorte})`}>
                        <ellipse cx="84" cy="113" rx="46" ry="11" fill={nocturna ? "#4B5770" : FUR_LUZ} />
                        {perro && <path d="M52,62 C66,60 92,60 100,64 C102,76 90,82 74,82 C60,82 50,76 52,62 Z" fill={FUR_DARK} />}
                        {!nocturna && !perro && (
                            <path d="M56,66 Q58,75 59,82 Q61,75 60,66 Z M68,66 Q70,75 71,82 Q73,75 72,66 Z M80,66 Q82,75 83,82 Q85,75 84,66 Z" fill={FUR_DARK} />
                        )}
                    </g>
                    <path d={TRONCO_D} fill="none" stroke={T} strokeWidth={LINEA} strokeLinejoin="round" />

                    {pata(62, "aria-skate-empuje")}

                    {nocturna && (
                        <>
                            {/* Mochila de la juvenil, con los cuadernos asomando */}
                            <rect x="50" y="46" width="7" height="14" rx="1" fill="#38BDF8" stroke={T} strokeWidth="1.2" transform="rotate(-10 53 53)" />
                            <rect x="58" y="45" width="7" height="14" rx="1" fill="#A3E635" stroke={T} strokeWidth="1.2" transform="rotate(8 61 52)" />
                            <rect x="46" y="52" width="30" height="24" rx="7" fill="#FB7185" stroke={T} strokeWidth={LINEA} />
                            <rect x="52" y="62" width="18" height="10" rx="3" fill="#F43F5E" stroke={T} strokeWidth="1.2" />
                            <path d="M76,58 C84,62 88,74 86,88" fill="none" stroke={T} strokeWidth="3.4" strokeLinecap="round" />
                            <path d="M76,58 C84,62 88,74 86,88" fill="none" stroke="#FB7185" strokeWidth="1.6" strokeLinecap="round" />
                        </>
                    )}
                    {puestos.includes("bufanda") && (
                        <path d="M96,78 Q112,92 128,82 L130,90 Q112,102 94,86 Z M102,88 L98,106 L105,108 L110,92 Z" fill="#EF4444" stroke={T} strokeWidth={LINEA} strokeLinejoin="round" />
                    )}

                    <g className={`aria-skate-cabeza${quieta}`} style={{ transformOrigin: `${CABEZA.x + CABEZA.width / 2}px 80px` }}>
                        <AriaSvg estado={estado} recorte="cara" soloCabeza marco={CABEZA} />
                    </g>
                </g>
            </svg>
        </div>
    );
}
