import { useState } from "react";
import { Campo, ErrorBanner } from "@/shared/components/ErrorBanner";
import { Modal } from "@/shared/components/Modal";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { errorDePassword } from "@/shared/utils/credenciales";
import { getApiError } from "@/shared/utils/formatters";
import { useCambiarPassword } from "../hooks/useUsuarios";
import type { Usuario } from "../usuarios.types";

interface ModalPasswordProps {
  usuario: Usuario;
  esPropio: boolean;
  onClose: () => void;
  onCambiada: () => void;
}

export function ModalPassword({ usuario, esPropio, onClose, onCambiada }: ModalPasswordProps) {
  const [password, setPassword] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cambiar = useCambiarPassword();

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const problema = errorDePassword(password, repetir);
    if (problema) return setError(problema);
    setError(null);
    cambiar.mutate(
      { id: usuario.id, password },
      { onSuccess: onCambiada, onError: (err) => setError(getApiError(err, "No se pudo cambiar la contraseña")) },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      titulo="Cambiar contraseña"
      descripcion={
        esPropio
          ? "Es tu propia contraseña: al guardarla tendrás que iniciar sesión de nuevo."
          : `Nueva contraseña para ${usuario.nombre} ${usuario.apellido}.`
      }
    >
      <form onSubmit={enviar} className="space-y-4">
        <Campo etiqueta="Contraseña nueva" ayuda="Mínimo 8 caracteres.">
          <Input name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </Campo>
        <Campo etiqueta="Repite la contraseña">
          <Input name="repetir" type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" />
        </Campo>
        <ErrorBanner mensaje={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={cambiar.isPending} className="bg-brand text-white hover:bg-brand-hover">
            Guardar contraseña
          </Button>
        </div>
      </form>
    </Modal>
  );
}
