import { useState } from "react";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { Modal } from "@/shared/components/Modal";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { errorDePassword, errorDeUsername } from "@/shared/utils/credenciales";
import { getApiError } from "@/shared/utils/formatters";
import { useCrearUsuario } from "../hooks/useUsuarios";

const VACIO = { nombre: "", apellido: "", username: "", password: "", repetir: "" };

/** Se monta solo mientras está abierto, así cada alta empieza en blanco. */
export function ModalNuevoUsuario({ onClose }: { onClose: () => void }) {
  const [datos, setDatos] = useState(VACIO);
  const [esAdmin, setEsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const crear = useCrearUsuario();

  const campo = (clave: keyof typeof VACIO) => ({
    name: clave,
    value: datos[clave],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDatos({ ...datos, [clave]: e.target.value }),
  });

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const problema =
      (!datos.nombre.trim() || !datos.apellido.trim() ? "Escribe el nombre y el apellido" : null) ??
      errorDeUsername(datos.username) ??
      errorDePassword(datos.password, datos.repetir);
    if (problema) return setError(problema);

    setError(null);
    const { repetir: _, ...nuevo } = datos;
    crear.mutate(
      { ...nuevo, esAdmin },
      { onSuccess: onClose, onError: (err) => setError(getApiError(err, "No se pudo crear el usuario")) },
    );
  };

  return (
    <Modal open onClose={onClose} titulo="Nuevo usuario">
      <form onSubmit={enviar} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <Input {...campo("nombre")} maxLength={100} />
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
        <label className="flex items-center gap-2 text-sm text-text-secondary">
          <input type="checkbox" checked={esAdmin} onChange={(e) => setEsAdmin(e.target.checked)} />
          Es administrador (puede ver el panel de control, la configuración y los usuarios)
        </label>

        <ErrorBanner mensaje={error} />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending} className="bg-brand text-white hover:bg-brand-hover">
            Crear usuario
          </Button>
        </div>
      </form>
    </Modal>
  );
}
