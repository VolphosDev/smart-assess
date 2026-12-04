import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { Home, LogOut, Sparkles, ShieldCheck, Activity } from "lucide-react";
import { SelectorAhorro } from "@/components/SelectorAhorro";
import { SelectorTema } from "./SelectorTema";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/lib/icon-mapper";
import GuiaDocente from "./GuiaDocente";

export default function TeacherLayout() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card border-b border-border/80 shadow-xs">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/docente" className="flex items-center gap-2 font-display font-bold text-xl">
              <span className="grid place-items-center w-9 h-9 rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="w-5 h-5" />
              </span>
              Semantika · Docente
            </Link>
          </div>
          <nav data-guide="docente-nav" className="hidden md:flex items-center gap-1 bg-muted rounded-lg p-1 border border-border">
            <NavLink
              to="/docente"
              end
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )
              }
            >
              <Home className="w-4 h-4" /> Mis cursos
            </NavLink>
            <NavLink
              to="/docente/seguimiento"
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )
              }
            >
              <Activity className="w-4 h-4" /> Panel de seguimiento
            </NavLink>
            <NavLink
              to="/docente/validacion-juez"
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )
              }
            >
              <ShieldCheck className="w-4 h-4" /> Validar calificador
            </NavLink>
          </nav>
          <div className="flex items-center gap-3">
            {/* El selector de tema solo estaba en el layout del alumno, asi que el
                docente se quedaba con lo que dijera su sistema operativo y sin
                manera de cambiarlo. La preferencia se guarda en la misma clave, de modo
                que elegirla aqui vale tambien para el resto de vistas. */}
            <SelectorTema />
            <SelectorAhorro />
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                navigate("/");
              }}
              className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground mr-1"
            >
              <LogOut className="w-4 h-4" /> Salir
            </button>
            <UserAvatar name={user.nombre || user.name || "Docente"} className="w-9 h-9" />
          </div>
        </div>
      </header>
      <main className="container py-8">
        <Outlet />
      </main>
      <GuiaDocente />
    </div>
  );
}
