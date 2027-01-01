import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { Modal } from "@/shared/components/Modal";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { errorDePassword, errorDeUsername } from "@/shared/utils/credenciales";
import { getApiError } from "@/shared/utils/formatters";
import { useCrearEmpleado } from "../hooks/useEmpleados";

const VACIO = { nombre: "", apellido: "", username: "", password: "", repetir: "" };

interface Props {
  open: boolean;
  onClose: () => void;
  onCreado: (nombre: string) => void;
}

/** Alta de una cuenta con rol de empleado. */
export function ModalNuevoEmpleado({ open, onClose, onCreado }: Props) {
  const [datos, setDatos] = useState(VACIO);
  const [error, setError] = useState<string | null>(null);
  const crear = useCrearEmpleado();

  const cerrar = () => {
    setDatos(VACIO);
    setError(null);
    onClose();
  };

  const campo = (clave: keyof typeof VACIO) => ({
    id: `empleado-${clave}`,
    value: datos[clave],
    disabled: crear.isPending,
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
    try {
      const e = await crear.mutateAsync({
        nombre: datos.nombre,
        apellido: datos.apellido,
        username: datos.username.trim().toLowerCase(),
        password: datos.password,
      });
      onCreado(`${e.nombre} ${e.apellido}`);
      cerrar();
    } catch (err) {
      setError(getApiError(err, "No se pudo crear el empleado"));
    }
  };

  return (
    <Modal open={open} onClose={cerrar} titulo="Nuevo empleado" descripcion="Crea una cuenta con rol de empleado para iniciar sesión." ancho="max-w-md">
      <form onSubmit={enviar} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <Input {...campo("nombre")} autoFocus maxLength={100} />
          </Campo>
          <Campo etiqueta="Apellido">
            <Input {...campo("apellido")} maxLength={100} />
          </Campo>
        </div>
        <Campo etiqueta="Usuario" ayuda="Con él iniciará sesión. Letras, números, punto o guion.">
          <Input {...campo("username")} maxLength={60} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda="Mínimo 8 caracteres.">
          <Input {...campo("password")} type="password" autoComplete="new-password" />
        </Campo>
        <Campo etiqueta="Repite la contraseña">
          <Input {...campo("repetir")} type="password" autoComplete="new-password" />
        </Campo>

        <ErrorBanner mensaje={error} />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={cerrar} disabled={crear.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending} className="gap-2 bg-brand font-semibold text-white hover:bg-brand-hover">
            {crear.isPending && <Loader2 className="size-4 animate-spin" />}
            Crear empleado
          </Button>
        </div>
      </form>
    </Modal>
  );
}
