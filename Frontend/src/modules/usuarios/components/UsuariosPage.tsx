import { useState } from "react";
import { UserPlus } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { Modal } from "@/shared/components/Modal";
import { EncabezadoPagina } from "@/shared/components/panel/EncabezadoPagina";
import { Button } from "@/shared/components/ui/button";
import { getApiError } from "@/shared/utils/formatters";
import { useAuthStore } from "@/stores/authStore";
import { useCambiarEstado, useUsuarios } from "../hooks/useUsuarios";
import type { Usuario } from "../usuarios.types";
import { ModalNuevoUsuario } from "./ModalNuevoUsuario";
import { ModalPassword } from "./ModalPassword";

/** Quién puede entrar a la aplicación (solo administrador). */
export function UsuariosPage() {
  const propioId = useAuthStore((s) => s.user?.id);
  const logout = useAuthStore((s) => s.logout);
  const { data: usuarios, isPending, error } = useUsuarios();
  const estado = useCambiarEstado();
  const [creando, setCreando] = useState(false);
  const [conPassword, setConPassword] = useState<Usuario | null>(null);
  const [aDesactivar, setADesactivar] = useState<Usuario | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cambiar = (usuario: Usuario, activo: boolean) => {
    setADesactivar(null);
    estado.mutate({ id: usuario.id, activo });
  };

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Usuarios"
        subtitulo="Quién puede entrar a la aplicación."
        accion={
          <Button onClick={() => setCreando(true)} className="gap-2 bg-brand text-white hover:bg-brand-hover">
            <UserPlus className="size-4" /> Nuevo usuario
          </Button>
        }
      />

      <ErrorBanner mensaje={error ? getApiError(error, "No se pudieron cargar los usuarios") : null} />
      <ErrorBanner
        mensaje={estado.error ? getApiError(estado.error, "No se pudo cambiar el estado") : null}
        onCerrar={() => estado.reset()}
      />
      {aviso && (
        <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {aviso}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-text-muted">
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {isPending && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-text-muted">
                  Cargando…
                </td>
              </tr>
            )}
            {usuarios?.map((u) => (
              <tr key={u.id} data-usuario={u.username} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-text-primary">
                  {u.nombre} {u.apellido}
                  {u.id === propioId && <span className="ml-2 text-xs text-text-subtle">(tú)</span>}
                </td>
                <td className="px-4 py-3 font-mono text-text-secondary">{u.username}</td>
                <td className="px-4 py-3 text-text-secondary">{u.esAdmin ? "Administrador" : "Empleado"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      u.activo ? "bg-green-50 text-green-700" : "bg-border-light text-text-secondary"
                    }`}
                  >
                    {u.activo ? "Activo" : "Inactivo"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setConPassword(u)}>
                      Contraseña
                    </Button>
                    {u.id !== propioId && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={estado.isPending}
                        onClick={() => (u.activo ? setADesactivar(u) : cambiar(u, true))}
                      >
                        {u.activo ? "Desactivar" : "Activar"}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creando && <ModalNuevoUsuario onClose={() => setCreando(false)} />}

      {conPassword && (
        <ModalPassword
          usuario={conPassword}
          esPropio={conPassword.id === propioId}
          onClose={() => setConPassword(null)}
          onCambiada={() => {
            if (conPassword.id === propioId) return logout();
            setAviso(`Contraseña de ${conPassword.nombre} actualizada.`);
            setConPassword(null);
          }}
        />
      )}

      {aDesactivar && (
        <Modal
          open
          onClose={() => setADesactivar(null)}
          titulo="Desactivar usuario"
          descripcion={`${aDesactivar.nombre} ${aDesactivar.apellido} ya no podrá entrar. Sus registros se conservan y puedes activarlo después.`}
        >
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setADesactivar(null)}>
              Cancelar
            </Button>
            <Button onClick={() => cambiar(aDesactivar, false)} className="bg-destructive text-white hover:bg-destructive/90">
              Desactivar
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
