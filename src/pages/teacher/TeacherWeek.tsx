import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Upload, Trash2, FileText, BookOpen, Loader2, Eye, EyeOff, Download, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CURSO_DOCENTE_DEMO, INTENTOS_DOCENTE_DEMO, esSemanaDocenteDemo, semanaDocenteDemo } from "@/lib/guiaDocenteDemo";
import { semanasApi, intentosApi, coursesApi } from "@/services/courses.ts";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import React, { useCallback, useEffect, useRef, useState } from "react";
import ProgresoIngestaBarra from "@/components/ProgresoIngestaBarra";
import CuracionTemas from "@/components/CuracionTemas";
import RevisionHojas from "@/components/repaso/RevisionHojas";
import RevisionPreparacion from "@/components/repaso/RevisionPreparacion";
import { Barra, ESTADO_DEMO } from "@/components/repaso/BarraPreparacion";
import BancoPreguntas from "@/components/BancoPreguntas";
import BancoDeCharla from "@/components/BancoDeCharla";
import { preparacionApi } from "@/services/preparacion";
// 1. IMPORTAMOS EL NUEVO MODAL UNIVERSAL
import { UniversalPreviewModal } from "@/components/UniversalPreviewModal";
import {cn} from "@/lib/utils.ts";

import { fechaHoraPeru, formatoPeru } from "@/lib/fechas";
export default function TeacherWeek() {
    const { courseId = "", semanaId = "" } = useParams();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // La semana de ejemplo de la guía de uso no existe en el servidor: ver lib/guiaDocenteDemo.
    const esDemo = esSemanaDocenteDemo(semanaId);
    const { data: semana, isLoading } = useQuery({
        queryKey: ["semana", semanaId],
        queryFn: () => (esDemo ? Promise.resolve(semanaDocenteDemo(semanaId)) : semanasApi.get(semanaId)),
        enabled: !!semanaId,
    });
    // Las preguntas que Aria preparó para las charlas también cuentan (comparte caché con BancoDeCharla).
    const { data: bancoCharla } = useQuery({
        queryKey: ["banco-charla", semanaId],
        queryFn: () => preparacionApi.bancoDeCharla(semanaId),
        enabled: !!semanaId && !esDemo,
    });
    const enBanco = bancoCharla?.preguntas.length ?? 0;
    const totalPreguntas = (semana?.totalPreguntas ?? 0) + enBanco;

    const { data: intentos = [], isLoading: loadingIntentos } = useQuery({
        queryKey: ["semana-intentos", semanaId],
        queryFn: () => (esDemo ? Promise.resolve(INTENTOS_DOCENTE_DEMO) : intentosApi.porSemana(semanaId)),
        enabled: !!semanaId,
    });

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const teacherId = user.id;

    const { data: courses = [] } = useQuery({
        queryKey: ['teacher-courses', teacherId],
        queryFn: () => coursesApi.forTeacher(teacherId),
        enabled: !!teacherId,
    });
    const course = esDemo ? CURSO_DOCENTE_DEMO : courses.find((c: any) => String(c.id) === String(courseId));
    const courseColor = course?.color || "primary";
    const bgSolid = courseColor === "lime" ? "bg-emerald-600" : courseColor === "coral" ? "bg-rose-600" : "bg-indigo-600";

    // 2. ACTUALIZAMOS EL ESTADO PARA GUARDAR ID Y NOMBRE
    const [selectedFile, setSelectedFile] = useState<{ id: string, name: string } | null>(null);

    // Nombre del tema de la semana, editable por el docente.
    const [editandoNombre, setEditandoNombre] = useState(false);
    const [nombreBorrador, setNombreBorrador] = useState("");
    const [guardandoNombre, setGuardandoNombre] = useState(false);

    const guardarNombre = async () => {
        const nombre = nombreBorrador.trim();
        if (!nombre) {
            toast.warning("Escribe un nombre para el tema de esta semana.");
            return;
        }
        setGuardandoNombre(true);
        try {
            await semanasApi.renombrar(semanaId!, nombre);
            queryClient.invalidateQueries({ queryKey: ["semana", semanaId] });
            queryClient.invalidateQueries({ queryKey: ["semanas", courseId] });
            setEditandoNombre(false);
            toast.success("Nombre del tema actualizado.");
        } catch (e: any) {
            toast.error(e?.message || "No se pudo actualizar el nombre.");
        } finally {
            setGuardandoNombre(false);
        }
    };
    const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});

    const toggleStudentExpand = (email: string) => {
        setExpandedStudents(prev => ({ ...prev, [email]: !prev[email] }));
    };

    // Determinar si los intentos ya vienen agrupados desde el backend o si es el formato plano antiguo
    const isGroupedFormat = intentos.length > 0 && intentos[0].intentos !== undefined;

    let groupedStudents: any[] = [];
    if (isGroupedFormat) {
        groupedStudents = intentos;
    } else {
        // Fallback: agrupar manualmente si el backend aún devuelve la lista plana (ej. no se ha reiniciado Spring Boot)
        const studentMap = new Map<string, { nombre: string; correo: string; intentos: any[] }>();
        intentos.forEach((i: any) => {
            const key = i.correo || "";
            if (!studentMap.has(key)) {
                studentMap.set(key, { nombre: i.alumno || "Alumno", correo: i.correo || "", intentos: [] });
            }
            studentMap.get(key)!.intentos.push(i);
        });

        groupedStudents = Array.from(studentMap.values()).map(student => {
            const total = student.intentos.reduce((sum, a) => sum + (a.nota || 0), 0);
            const avg = student.intentos.length > 0 ? (total / student.intentos.length) : 0;
            return {
                alumno: student.nombre,
                correo: student.correo,
                promedio: parseFloat(avg.toFixed(1)),
                totalIntentos: student.intentos.length,
                intentos: student.intentos
            };
        });
    }

    // Grouping averages by technique (exam) across all students
    const techniqueMap = new Map<string, { total: number; count: number }>();
    groupedStudents.forEach((student: any) => {
        if (student.intentos) {
            student.intentos.forEach((i: any) => {
                const key = i.tecnica || "Práctica";
                if (!techniqueMap.has(key)) {
                    techniqueMap.set(key, { total: 0, count: 0 });
                }
                const t = techniqueMap.get(key)!;
                t.total += (i.nota || 0);
                t.count += 1;
            });
        }
    });

    const techniqueAverages = Array.from(techniqueMap.entries()).map(([tecnica, data]) => {
        let label = tecnica;
        switch (tecnica.toLowerCase()) {
            case "opcion_multiple": label = "Opción múltiple"; break;
            case "verdadero_falso": label = "Verdadero / Falso"; break;
            case "abierta": label = "Pregunta abierta"; break;
            case "deteccion_errores": label = "Detección de errores"; break;
            case "visual_quiz": label = "Visual Quiz"; break;
            case "avatar": label = "Avatar Tutor"; break;
            case "video": label = "Video Tutor"; break;
            case "adaptativa": label = "Evaluación Recomendadora"; break;
        }
        return {
            tecnicaRaw: tecnica,
            tecnicaLabel: label,
            promedio: parseFloat((data.total / data.count).toFixed(1)),
            count: data.count
        };
    });

    // Ingesta en segundo plano: la petición devuelve enseguida un id y el progreso se
    // consulta aparte. Con la ruta síncrona, una obra larga mantenía la petición abierta
    // varios minutos y el navegador acababa cortándola con la ingesta a medias.
    const [ingestaId, setIngestaId] = useState<string | null>(null);

    // Retoma la barra si la semana ya tiene una carga en curso (p. ej., tras repartir un libro).
    const { data: activas } = useQuery({
        queryKey: ["ingestas-semana", semanaId],
        queryFn: () => semanasApi.ingestasActivas(semanaId!),
        enabled: !!semanaId && !esDemo && !ingestaId,
        staleTime: 0,
        gcTime: 0,
    });
    useEffect(() => {
        const primera = activas?.ingestas?.[0];
        if (!ingestaId && primera) setIngestaId(primera);
    }, [activas, ingestaId]);

    const uploadMutation = useMutation({
        mutationFn: (files: File[]) => semanasApi.uploadFilesAsync(semanaId, files),
        onSuccess: (r) => {
            setIngestaId(r.ingestaId);
            toast.success("Procesando el material. Puedes seguir trabajando.");
        },
        onError: () => toast.error("Error al subir los archivos"),
    });

    const alTerminarIngesta = useCallback((exitoso: boolean) => {
        if (exitoso) {
            toast.success("Material procesado y listo");
            queryClient.invalidateQueries({ queryKey: ["semana", semanaId] });
            queryClient.invalidateQueries({ queryKey: ["semanas", courseId] });
        } else {
            toast.error("No se pudo procesar el material");
        }
        // Se deja la barra visible unos segundos para que el docente vea el resultado en vez
        // de que desaparezca de golpe sin explicar qué pasó.
        // Si quedan más partes en esta semana, se muestra la siguiente.
        setTimeout(() => {
            queryClient.removeQueries({ queryKey: ["ingestas-semana", semanaId] });
            setIngestaId(null);
        }, 4000);
    }, [queryClient, semanaId, courseId]);

    const deleteMutation = useMutation({
        mutationFn: (materialId: string | number) => semanasApi.deleteMaterial(materialId),
        onSuccess: () => {
            toast.success("Archivo eliminado");
            queryClient.invalidateQueries({ queryKey: ["semana", semanaId] });
            queryClient.invalidateQueries({ queryKey: ["semanas", courseId] });
        },
        onError: () => toast.error("Error al eliminar el archivo"),
    });

    const toggleVisibilidadMutation = useMutation({
        mutationFn: (materialId: string | number) => semanasApi.toggleMaterialVisibility(materialId),
        onSuccess: () => {
            toast.success("Visibilidad actualizada");
            queryClient.invalidateQueries({ queryKey: ["semana", semanaId] });
        },
        onError: () => toast.error("Error al cambiar la visibilidad"),
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            const allowedTypes = [
                "application/pdf",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            ];

            const allValid = files.every(f => allowedTypes.includes(f.type));
            if (!allValid) {
                toast.error("Solo se permiten archivos PDF o DOCX");
                return;
            }

            const MAX_SIZE = 200 * 1024 * 1024;
            const total = files.reduce((suma, f) => suma + f.size, 0);
            if (total > MAX_SIZE) {
                toast.error(files.length === 1
                    ? "El archivo pesa más de 200 MB. Comprímelo o divídelo antes de subirlo."
                    : "Entre todos los archivos pasan de 200 MB. Súbelos en varias tandas.");
                return;
            }

            uploadMutation.mutate(files);
        }
        e.target.value = "";
    };

    const handleDownloadCSV = () => {
        if (!intentos || intentos.length === 0) {
            toast.error("No hay notas registradas para descargar");
            return;
        }

        // `headers` se usaba abajo sin haberse declarado nunca: pulsar "Exportar CSV"
        // lanzaba un ReferenceError y la descarga no ocurría.
        const headers = ["ID intento", "Alumno", "Correo", "Técnica", "Nota", "Fecha"];

        const rows: any[] = [];
        groupedStudents.forEach((student: any) => {
            if (student.intentos) {
                student.intentos.forEach((i: any) => {
                    let tecnicaLabel = i.tecnica || "Práctica";
                    switch (tecnicaLabel.toLowerCase()) {
                        case "opcion_multiple": tecnicaLabel = "Opción múltiple"; break;
                        case "verdadero_falso": tecnicaLabel = "Verdadero / Falso"; break;
                        case "abierta": tecnicaLabel = "Pregunta abierta"; break;
                        case "deteccion_errores": tecnicaLabel = "Detección de errores"; break;
                        case "visual_quiz": tecnicaLabel = "Visual Quiz"; break;
                        case "avatar": tecnicaLabel = "Avatar Tutor"; break;
                        case "video": tecnicaLabel = "Video Tutor"; break;
                        case "adaptativa": tecnicaLabel = "Evaluación Recomendadora"; break;
                    }
                    rows.push([
                        i.id,
                        student.alumno,
                        student.correo,
                        tecnicaLabel,
                        i.nota,
                        fechaHoraPeru(i.fecha)
                    ]);
                });
            }
        });

        const csvRows = [
            headers.join(","),
            ...rows.map((row: any) => row.map((val: any) => {
                const stringVal = val === null || val === undefined ? "" : String(val);
                const escaped = stringVal.replace(/"/g, '""');
                return `"${escaped}"`;
            }).join(","))
        ];
        const csvContent = csvRows.join("\n");
        const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Notas_${semana?.numSem || "Semana"}_Curso_${courseId}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("Archivo descargado exitosamente");
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const materiales = semana?.materiales || [];

    return (
        <div className="space-y-8 max-w-3xl mx-auto">
            <Link
                to={`/docente/curso/${courseId}`}
                className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="w-4 h-4" /> Volver al curso
            </Link>

            {/* Hero */}
            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("rounded-[2rem] p-8 text-primary-foreground shadow-glow relative overflow-hidden", bgSolid)}
            >
                <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[8rem] opacity-35 select-none pointer-events-none">📄</div>
                <span className="inline-block px-3 py-1 rounded-full bg-background/20 text-xs font-bold uppercase tracking-wider mb-3">
                    Gestión de material
                </span>
                {/* Título editable: el nombre del tema lo pone el docente, no se hereda del
                    nombre del archivo subido. Si aún no lo puso, se muestra el ordinal. */}
                {editandoNombre ? (
                    <div className="flex items-center gap-2 mb-1 relative z-10 max-w-xl">
                        <input
                            autoFocus
                            value={nombreBorrador}
                            onChange={(e) => setNombreBorrador(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") guardarNombre();
                                if (e.key === "Escape") setEditandoNombre(false);
                            }}
                            placeholder="Ej. El signo lingüístico"
                            className="flex-1 bg-background/20 border border-background/40 rounded-lg px-3 h-11 font-display text-2xl font-bold placeholder:text-primary-foreground/50 outline-none focus:border-background/80"
                        />
                        <button
                            type="button"
                            onClick={guardarNombre}
                            disabled={guardandoNombre}
                            className="h-11 px-4 rounded-lg bg-background text-foreground font-bold text-sm shrink-0 disabled:opacity-60"
                        >
                            {guardandoNombre ? "Guardando…" : "Guardar"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setEditandoNombre(false)}
                            className="h-11 px-3 rounded-lg bg-background/20 font-semibold text-sm shrink-0"
                        >
                            Cancelar
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setNombreBorrador(semana?.nombreTema ?? "");
                            setEditandoNombre(true);
                        }}
                        title="Cambiar el nombre del tema de esta semana"
                        className="group flex items-center gap-2 mb-1 relative z-10 text-left"
                    >
                        <h1 className="font-display text-3xl md:text-4xl font-bold">
                            {semana?.nombreTema || semana?.numSem || "Semana"}
                        </h1>
                        <Pencil className="w-4 h-4 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                    </button>
                )}
                <p className="opacity-80 text-sm relative z-10">
                    {semana?.nombreTema && (
                        <span className="font-semibold">{semana.numSem} · </span>
                    )}
                    {totalPreguntas} preguntas generadas · {materiales.length} archivo(s)
                </p>
            </motion.div>

            {/* Zona Archivos Múltiples */}
            <motion.section
                data-guide="docente-material"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-card border border-border rounded-xl p-6 shadow-soft space-y-5"
            >
                <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-xl">Material de la semana</h2>
                    <Button
                        data-guide="docente-subir"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadMutation.isPending || !!ingestaId}
                        className={cn("rounded-lg text-white", bgSolid)}
                    >
                        <Upload className="w-4 h-4 mr-1" /> {uploadMutation.isPending || ingestaId ? "Procesando..." : "Añadir archivos"}
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground -mt-2">
                    PDF de hasta <span className="font-semibold text-foreground">200 MB</span>: si pasa de 15 MB, se comprime y, si
                    aun así no cabe, se parte solo por páginas en varios materiales de esta semana. Word o texto, hasta{" "}
                    <span className="font-semibold text-foreground">15 MB</span>. Para repartir un libro entre varias semanas, usa
                    «Subir libro por semanas» en la lista de semanas del curso.
                </p>

                {ingestaId && (
                    <div className="mb-4">
                        <ProgresoIngestaBarra ingestaId={ingestaId} onTerminado={alTerminarIngesta} />
                    </div>
                )}

                {materiales.length > 0 ? (
                    <div className="space-y-3">
                        {materiales.map((mat: any) => (
                            <div key={mat.id} className="space-y-2">
                            <div className={cn(
                                "flex items-center gap-4 rounded-xl p-4 transition-all",
                                mat.visible ? "bg-muted/50" : "bg-muted/20 opacity-60" // Si está oculto, se ve más apagado
                            )}>
                                <div className={cn(
                                    "w-12 h-12 rounded-lg grid place-items-center text-primary-foreground shadow-soft shrink-0",
                                    mat.visible ? bgSolid : "bg-muted-foreground"
                                )}>
                                    <FileText className="w-5 h-5" />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold truncate">{mat.nombreArchivo}</p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                                        <span className="font-mono">ID: {mat.mongoId ?? "—"}</span>
                                        {mat.fechaCarga && (
                                            <>
                                                <span>•</span>
                                                <span>{formatoPeru(mat.fechaCarga, { day: "2-digit", month: "2-digit", year: "numeric" })}</span>
                                            </>
                                        )}
                                    </div>
                                </div>

                {/* Abrir el material para leerlo.
                                    Llevaba un ojo, igual que el botón de al lado, que hace algo
                                    completamente distinto: mostrarlo u ocultarlo a los alumnos.
                                    Dos ojos seguidos con significados opuestos se confunden. Un
                                    libro abierto dice "leer" sin necesidad de pasar el ratón. */}
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    className="rounded-xl"
                                    onClick={() => setSelectedFile({ id: mat.mongoId, name: mat.nombreArchivo })}
                                    title="Abrir y leer el material"
                                >
                                    <BookOpen className="w-4 h-4" />
                                </Button>

                                <Button
                                    size="sm"
                                    variant={mat.visible ? "outline" : "secondary"}
                                    className={cn("rounded-lg", !mat.visible && "text-amber-600 bg-amber-100 hover:bg-amber-200")}
                                    onClick={() => toggleVisibilidadMutation.mutate(mat.id)}
                                    disabled={toggleVisibilidadMutation.isPending}
                                    title={mat.visible ? "Ocultar a estudiantes" : "Mostrar a estudiantes"}
                                >
                                    {mat.visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </Button>

                                {/* Botón de eliminar (ya lo tenías) */}
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    className="rounded-xl"
                                    onClick={() => deleteMutation.mutate(mat.id)}
                                    disabled={deleteMutation.isPending}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>

                            {/* Depuración de los temas que la IA extrajo de este material.
                                Va justo debajo del archivo porque es donde el docente ya está
                                mirando: separarlo en otra pantalla haría que nadie lo revisara. */}
                            <CuracionTemas materialId={mat.id} nombreArchivo={mat.nombreArchivo} />
                            </div>
                        ))}
                    </div>
                ) : (
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadMutation.isPending || !!ingestaId}
                        className="w-full border-2 border-dashed border-border rounded-xl p-10 flex flex-col items-center gap-3 hover:border-primary/50 hover:bg-primary/5 transition-all disabled:opacity-60"
                    >
                        {uploadMutation.isPending
                            ? <Loader2 className="w-8 h-8 animate-spin text-primary" />
                            : <Upload className="w-8 h-8 text-muted-foreground" />}
                        <p className="font-semibold text-sm">
                            {uploadMutation.isPending || ingestaId ? "Procesando el material..." : "Haz clic para subir material"}
                        </p>
                        <p className="text-xs text-muted-foreground">Puedes seleccionar varios archivos a la vez</p>
                    </button>
                )}

                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.docx"
                    className="hidden"
                    onChange={handleFileChange}
                />
            </motion.section>

            {/* Estadísticas */}
            <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-card border border-border rounded-xl p-6 shadow-soft"
            >
                <div className="flex items-center gap-4">
                    <div className={cn("w-12 h-12 rounded-lg grid place-items-center text-primary-foreground shadow-soft shrink-0", bgSolid)}>
                        <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-display font-bold text-lg">
                            {totalPreguntas} preguntas generadas
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            {enBanco > 0
                                ? `${enBanco} listas para las charlas, preparadas y revisadas por Aria con tu material. Están abajo, en «Banco de preguntas».`
                                : materiales.length > 0
                                ? "Aria prepara las preguntas de la charla a partir del material; tarda unos minutos."
                                : "Sube material para habilitar las evaluaciones de esta semana."}
                        </p>
                    </div>
                </div>
            </motion.section>

            {/* Hojas de repaso que Aria escribe por tema y grado; el docente las aprueba o corrige. */}
            {!esDemo && materiales.length > 0 && (
                <motion.section
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22 }}
                    className="bg-card border border-border rounded-xl p-6 shadow-soft"
                >
                    <RevisionHojas semanaId={semanaId} />
                </motion.section>
            )}
            {!esDemo && materiales.length > 0 && (
                <motion.section
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.21 }}
                    className="bg-card border border-border rounded-xl p-6 shadow-soft"
                >
                    <RevisionPreparacion semanaId={semanaId} />
                </motion.section>
            )}

            {/* En la guía la semana es de ejemplo y no hay servidor: la barra se muestra con un estado fijo. */}
            {esDemo && (
                <section className="bg-card border border-border rounded-xl p-6 shadow-soft space-y-4">
                    <div>
                        <h2 className="font-display font-bold text-xl">Lo que Aria preparó con tu material</h2>
                        <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                            Al subir un material, Aria lo lee completo, arma su mapa conceptual y, sobre él, un banco de preguntas por grado para la primera charla y una clase con preguntas intercaladas.
                        </p>
                    </div>
                    <Barra estado={ESTADO_DEMO} />
                </section>
            )}

            {/* Banco de preguntas: lo que la IA generó, auditable por el docente. */}
            <motion.section
                data-guide="docente-banco"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="bg-card border border-border rounded-xl p-6 shadow-soft space-y-5"
            >
                <div>
                    <h2 className="font-display font-bold text-xl">Banco de preguntas</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Las preguntas que Aria preparó y revisó para las charlas de esta semana, tal como las verá el alumno.
                    </p>
                </div>
                {semanaId && !esDemo && <BancoDeCharla semanaId={semanaId} />}
                <div className="pt-4 border-t border-border space-y-3">
                    <div>
                        <h3 className="font-display font-bold text-base">Evaluaciones generadas a pedido</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Las preguntas de las prácticas que pidieron los alumnos, con su nivel de Bloom, la
                            respuesta usada para calificar y lo que contestó cada alumno.
                        </p>
                    </div>
                    <BancoPreguntas semanaId={semanaId} />
                </div>
            </motion.section>

            {/* Notas de Estudiantes */}
            <motion.section
                data-guide="docente-notas"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-card border border-border rounded-xl p-6 shadow-soft space-y-5"
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="font-display font-bold text-xl">Notas de avance de alumnos</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">Historial de intentos realizados esta semana</p>
                    </div>
                    <Button
                        size="sm"
                        onClick={handleDownloadCSV}
                        className={cn("rounded-lg hover:opacity-90 active:scale-95 transition-all text-white font-semibold", bgSolid)}
                        disabled={intentos.length === 0}
                    >
                        <Download className="w-4 h-4 mr-1" /> Descargar Notas
                    </Button>
                </div>

                {loadingIntentos ? (
                    <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
                ) : intentos.length > 0 ? (
                    <div className="space-y-6">
                        {/* Averages by Technique/Exam */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-b border-border pb-4">
                            {techniqueAverages.map((t, idx) => (
                                <div key={idx} className="bg-muted/40 border border-border rounded-xl p-3 text-left">
                                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">
                                        {t.tecnicaLabel}
                                    </span>
                                    <div className="flex items-baseline gap-2 mt-1">
                                        <span className="text-lg font-bold text-foreground">
                                            {t.promedio} <span className="text-xs text-muted-foreground font-normal">/20</span>
                                        </span>
                                        <span className="text-[10px] text-muted-foreground font-medium">
                                            ({t.count} {t.count === 1 ? 'intento' : 'intentos'})
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Grouped Table */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead>
                                    <tr className="border-b border-border text-xs text-muted-foreground uppercase font-semibold">
                                        <th className="py-3 px-2">Alumno</th>
                                        <th className="py-3 px-2">Correo</th>
                                        <th className="py-3 px-2">Intentos</th>
                                        <th className="py-3 px-2 text-center">Nota Promedio</th>
                                        <th className="py-3 px-2 text-right">Detalles</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {groupedStudents.map((student) => {
                                        const isExpanded = !!expandedStudents[student.correo];
                                        return (
                                            <React.Fragment key={student.correo}>
                                                <tr
                                                    onClick={() => toggleStudentExpand(student.correo)}
                                                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                                                >
                                                    <td className="py-3.5 px-2 font-semibold text-foreground flex items-center gap-2">
                                                        {isExpanded ? (
                                                            <ChevronUp className="w-4 h-4 text-primary shrink-0" />
                                                        ) : (
                                                            <ChevronDown className="w-4 h-4 text-primary shrink-0" />
                                                        )}
                                                        {student.alumno}
                                                    </td>
                                                    <td className="py-3.5 px-2 text-muted-foreground">{student.correo}</td>
                                                    <td className="py-3.5 px-2 text-xs font-semibold text-muted-foreground">
                                                        {student.totalIntentos} {student.totalIntentos === 1 ? 'intento' : 'intentos'}
                                                    </td>
                                                    <td className="py-3.5 px-2 text-center">
                                                        <span className={`px-2.5 py-1 rounded-full font-bold ${student.promedio >= 17 ? "bg-green-100 text-green-800" : student.promedio >= 14 ? "bg-primary/10 text-primary" : "bg-red-100 text-red-800"}`}>
                                                            {student.promedio}/20
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-2 text-right text-xs text-primary font-bold hover:underline">
                                                        {isExpanded ? "Ocultar" : "Ver detalles"}
                                                    </td>
                                                </tr>
                                                {isExpanded && (
                                                    <tr className="bg-muted/10">
                                                        <td colSpan={5} className="py-3 px-4 border-l-2 border-primary">
                                                            <div className="overflow-x-auto rounded-lg border border-border bg-card">
                                                                <table className="w-full text-xs text-left">
                                                                    <thead>
                                                                        <tr className="bg-muted/30 text-muted-foreground border-b border-border text-[10px] uppercase font-bold">
                                                                            <th className="py-2.5 px-3">Técnica de Evaluación</th>
                                                                            <th className="py-2.5 px-3 text-center">Nota</th>
                                                                            <th className="py-2.5 px-3 text-right">Fecha y Hora</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-border">
                                                                        {student.intentos.map((i: any) => {
                                                                            let tecnicaLabel = i.tecnica || "Práctica";
                                                                            switch (tecnicaLabel.toLowerCase()) {
                                                                                case "opcion_multiple": tecnicaLabel = "Opción múltiple"; break;
                                                                                case "verdadero_falso": tecnicaLabel = "Verdadero / Falso"; break;
                                                                                case "abierta": tecnicaLabel = "Pregunta abierta"; break;
                                                                                case "deteccion_errores": tecnicaLabel = "Detección de errores"; break;
                                                                                case "visual_quiz": tecnicaLabel = "Visual Quiz"; break;
                                                                                case "avatar": tecnicaLabel = "Avatar Tutor"; break;
                                                                                case "video": tecnicaLabel = "Video Tutor"; break;
                                                                                case "adaptativa": tecnicaLabel = "Evaluación Recomendadora"; break;
                                                                            }
                                                                            return (
                                                                                <tr key={i.id} className="hover:bg-muted/20">
                                                                                    <td className="py-2 px-3 font-medium text-foreground">{tecnicaLabel}</td>
                                                                                    <td className="py-2 px-3 text-center">
                                                                                        <span className={`px-2 py-0.5 rounded-full font-bold ${i.nota >= 17 ? "bg-green-100 text-green-800" : i.nota >= 14 ? "bg-primary/10 text-primary" : "bg-red-100 text-red-800"}`}>
                                                                                            {i.nota}/20
                                                                                        </span>
                                                                                    </td>
                                                                                    <td className="py-2 px-3 text-right text-muted-foreground">
                                                                                        {formatoPeru(i.fecha, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                                                                    </td>
                                                                                </tr>
                                                                            );
                                                                        })}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-8 text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl">
                        Aún ningún alumno ha completado evaluaciones esta semana.
                    </div>
                )}
            </motion.section>

            {/* 4. INYECTAMOS EL NUEVO MODAL AQUÍ */}
            <UniversalPreviewModal
                isOpen={!!selectedFile}
                onClose={() => setSelectedFile(null)}
                mongoId={selectedFile?.id || ""}
                fileName={selectedFile?.name || ""}
            />
        </div>
    );
}