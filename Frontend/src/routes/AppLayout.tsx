import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Banknote,
  CalendarDays,
  ChartColumn,
  Clock,
  CreditCard,
  LayoutGrid,
  LogOut,
  Moon,
  Receipt,
  Settings,
  SlidersHorizontal,
  Sun,
  Users,
} from "lucide-react";
import { useCajaAbierta } from "@/modules/operaciones";
import { isAdminRole, useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const NOMBRE_PARQUEADERO = "Parqueadero Central";

interface Seccion {
  to: string;
  etiqueta: string;
  icono: React.ElementType;
}

const NAVEGACION: Seccion[] = [
  { to: "/", etiqueta: "Resumen del día", icono: LayoutGrid },
  { to: "/horas", etiqueta: "Clientes por horas", icono: Clock },
  { to: "/mensualidades", etiqueta: "Mensualidades", icono: CreditCard },
  { to: "/horarios", etiqueta: "Horarios de jornada", icono: CalendarDays },
  { to: "/tarifas", etiqueta: "Tarifas", icono: SlidersHorizontal },
  { to: "/caja", etiqueta: "Caja", icono: Banknote },
  { to: "/recibos", etiqueta: "Recibos", icono: Receipt },
];

const NAVEGACION_ADMIN: Seccion[] = [
  { to: "/dashboard", etiqueta: "Panel de control", icono: ChartColumn },
  { to: "/usuarios", etiqueta: "Usuarios", icono: Users },
  { to: "/configuracion", etiqueta: "Configuración", icono: Settings },
];

function Enlace({ to, etiqueta, icono: Icono }: Seccion) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      title={etiqueta}
      className={({ isActive }) =>
        `flex h-10 items-center justify-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors lg:justify-start ${
          isActive ? "bg-brand text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <Icono className="size-4 shrink-0" aria-hidden />
      <span className="sr-only lg:not-sr-only">{etiqueta}</span>
    </NavLink>
  );
}

/** Fecha actual; se revisa cada minuto para que cambie sola a medianoche. */
function useFechaHoy() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const i = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(i);
  }, []);
  return ahora;
}

/** Estructura de la aplicación: menú lateral, barra superior con el estado de la caja y el contenido. */
function Panel() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const esAdmin = isAdminRole(user?.role);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const navigate = useNavigate();
  const location = useLocation();
  const hoy = useFechaHoy();
  const { data: cajaAbierta } = useCajaAbierta();

  // El tema oscuro es solo del administrador: al entrar un empleado se vuelve al claro.
  useEffect(() => {
    if (!esAdmin) setTheme("light");
  }, [esAdmin, setTheme]);

  const salir = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-text-primary">
      <aside className="fixed inset-y-0 left-0 z-40 flex w-16 flex-col bg-[#1c1e27] lg:w-64">
        <div className="flex items-center justify-center gap-3 px-3 py-5 lg:justify-start lg:px-5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
            <LayoutGrid className="size-5" />
          </div>
          <div className="hidden lg:block">
            <p className="text-sm font-bold text-white">{NOMBRE_PARQUEADERO}</p>
            <p className="text-xs text-slate-400">Panel de gestión</p>
          </div>
        </div>

        <nav aria-label="Principal" className="flex-1 space-y-1 overflow-y-auto px-2 py-2 lg:px-3">
          {NAVEGACION.map((s) => (
            <Enlace key={s.to} {...s} />
          ))}
          {esAdmin && (
            <div className="space-y-1 border-t border-white/10 pt-3 !mt-3">
              <p className="hidden px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:block">Administración</p>
              {NAVEGACION_ADMIN.map((s) => (
                <Enlace key={s.to} {...s} />
              ))}
            </div>
          )}
        </nav>

        <div className="hidden border-t border-white/10 px-5 py-4 text-xs text-slate-500 lg:block">
          <p>Sistema de parqueadero</p>
          <p>© {hoy.getFullYear()}</p>
        </div>
      </aside>

      <div className="pl-16 lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
          <div>
            <p className="text-sm font-semibold text-text-primary">
              {hoy.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })}
            </p>
            <p className="hidden text-xs text-text-muted sm:block">Control diario del parqueadero</p>
          </div>

          <div className="flex items-center gap-3">
            {cajaAbierta !== undefined && (
              <Link
                to="/caja"
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  cajaAbierta ? "bg-green-50 text-green-700" : "bg-border-light text-text-secondary"
                }`}
              >
                {cajaAbierta ? "Caja abierta" : "Caja cerrada"}
              </Link>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-text-primary">{user?.nombre}</p>
              <p className="text-xs text-text-muted">{esAdmin ? "Administrador" : "Empleado"}</p>
            </div>
            {esAdmin && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Cambiar tema"
                title="Cambiar tema"
                className="flex size-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-background hover:text-text-primary"
              >
                {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={salir}
              className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold text-text-muted transition-colors hover:bg-background hover:text-text-primary"
            >
              <LogOut className="size-4" /> Salir
            </button>
          </div>
        </header>

        <main key={location.pathname} className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AppLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) return null;
  return <Panel />;
}
