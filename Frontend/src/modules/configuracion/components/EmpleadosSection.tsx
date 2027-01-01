import { useState } from "react";
import { Loader2, UserPlus, Users } from "lucide-react";
import { ErrorBanner } from "@/shared/components/ErrorBanner";
import { Button } from "@/shared/components/ui/button";
import { getApiError } from "@/shared/utils/formatters";
import { useEmpleados } from "../hooks/useEmpleados";
import { ModalNuevoEmpleado } from "./ModalNuevoEmpleado";

/** Cuentas de empleado: alta y listado. */
export function EmpleadosSection() {
  const { data, isLoading, error } = useEmpleados();
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  return (
    <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-brand" />
          <h2 className="text-xl font-bold text-brand">Empleados</h2>
        </div>
        <Button
          onClick={() => {
            setAviso(null);
            setAbierto(true);
          }}
          className="gap-2 bg-brand font-semibold text-white shadow-sm hover:bg-brand-hover"
        >
          <UserPlus className="size-4" /> Nuevo empleado
        </Button>
      </div>

      {aviso && <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{aviso}</div>}
      <ErrorBanner mensaje={error ? getApiError(error, "No se pudo cargar la lista de empleados") : null} />

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" /> Cargando empleados...
        </div>
      ) : (data ?? []).length === 0 ? (
        !error && <p className="text-sm text-text-muted">Aún no hay empleados. Crea el primero con «Nuevo empleado».</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-4 py-2 font-semibold">Nombre</th>
                <th className="px-4 py-2 font-semibold">Usuario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data!.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 font-medium text-text-primary">
                    {e.nombre} {e.apellido}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-text-secondary">{e.username}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ModalNuevoEmpleado open={abierto} onClose={() => setAbierto(false)} onCreado={(n) => setAviso(`Empleado ${n} creado.`)} />
    </div>
  );
}
