import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Car, Loader2 } from "lucide-react";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { getApiError } from "@/shared/utils/formatters";
import { errorDePassword, errorDeUsername } from "@/shared/utils/credenciales";
import { useAuthStore } from "@/stores/authStore";
import { crearPrimerAdministrador } from "../services/setup.service";

const VACIO = { nombre: "", apellido: "", username: "", password: "", repetir: "" };

/** Primer arranque: crear el administrador. */
export function PrimerUsoPage() {
  const [datos, setDatos] = useState(VACIO);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  const campo = (clave: keyof typeof VACIO) => ({
    id: clave,
    name: clave,
    value: datos[clave],
    disabled: guardando,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDatos({ ...datos, [clave]: e.target.value }),
  });

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const problema =
      (!datos.nombre.trim() || !datos.apellido.trim() ? "Escribe el nombre y el apellido" : null) ??
      errorDeUsername(datos.username) ??
      errorDePassword(datos.password, datos.repetir);
    if (problema) return setError(problema);

    setError(null);
    setGuardando(true);
    const username = datos.username.trim().toLowerCase();
    try {
      await crearPrimerAdministrador({ nombre: datos.nombre, apellido: datos.apellido, username, password: datos.password });
    } catch (err) {
      setError(getApiError(err, "No se pudo crear el administrador"));
      setGuardando(false);
      // Si ya existía un usuario, la consulta lleva al inicio de sesión.
      void queryClient.invalidateQueries({ queryKey: ["setup"] });
      return;
    }
    const entro = await login(username, datos.password);
    queryClient.setQueryData(["setup"], { requiereAdministrador: false });
    if (entro) navigate("/", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-brand shadow-lg shadow-brand/20">
            <Car className="size-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-text-primary">Bienvenido a Parqueadero La Doce con Primera</h1>
          <p className="mt-1.5 text-sm text-text-muted">
            Crea el usuario administrador. Guarda bien la contraseña: solo un administrador puede cambiarla.
          </p>
        </div>

        <form onSubmit={enviar} className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre">
              <Input {...campo("nombre")} autoFocus maxLength={100} />
            </Campo>
            <Campo etiqueta="Apellido">
              <Input {...campo("apellido")} maxLength={100} />
            </Campo>
          </div>
          <Campo etiqueta="Usuario" ayuda="Con él iniciarás sesión. Letras, números, punto o guion.">
            <Input {...campo("username")} maxLength={60} autoComplete="username" />
          </Campo>
          <Campo etiqueta="Contraseña" ayuda="Mínimo 8 caracteres.">
            <Input {...campo("password")} type="password" autoComplete="new-password" />
          </Campo>
          <Campo etiqueta="Repite la contraseña">
            <Input {...campo("repetir")} type="password" autoComplete="new-password" />
          </Campo>

          <ErrorBanner mensaje={error} />

          <Button type="submit" disabled={guardando} className="h-11 w-full bg-brand font-semibold text-white hover:bg-brand-hover">
            {guardando ? <Loader2 className="size-4 animate-spin" /> : "Crear administrador"}
          </Button>
        </form>
      </div>
    </div>
  );
}
