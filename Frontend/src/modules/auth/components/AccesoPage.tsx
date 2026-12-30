import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { obtenerEstadoInstalacion } from "../services/setup.service";
import { LoginPage } from "./LoginPage";
import { PrimerUsoPage } from "./PrimerUsoPage";

/** Entrada de la app: sin ningún usuario muestra el primer uso; si no, el inicio de sesión. */
export function AccesoPage() {
  const { data, isPending } = useQuery({ queryKey: ["setup"], queryFn: obtenerEstadoInstalacion });

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-text-muted" aria-label="Cargando" />
      </div>
    );
  }
  // Si la consulta falla se muestra el login, que ya informa los errores de conexión.
  return data?.requiereAdministrador ? <PrimerUsoPage /> : <LoginPage />;
}
