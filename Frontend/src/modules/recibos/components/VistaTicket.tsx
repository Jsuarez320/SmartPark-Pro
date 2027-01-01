import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { ReciboApi } from "@/shared/types/recibo";
import { numeroRecibo } from "@/shared/types/recibo";

const NO_DISPONIBLE = "La vista previa del ticket solo está disponible en la aplicación de escritorio.";

/** Ticket exacto que saldría en la impresora: la misma imagen en blanco y negro que se envía. */
export function VistaTicket({ recibo }: { recibo: ReciboApi }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["ticket-preview", recibo.id, recibo.reimpresiones],
    queryFn: async () => {
      const api = window.smartpark?.printer;
      if (!api) throw new Error(NO_DISPONIBLE);
      const r = await api.previsualizarRecibo(recibo);
      if (!r.ok) throw new Error(r.error);
      return r;
    },
    staleTime: Infinity,
    retry: false,
  });

  if (isLoading)
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-muted">
        <Loader2 className="size-4 animate-spin" /> Generando vista previa...
      </div>
    );
  if (error || !data)
    return <p className="py-6 text-center text-sm text-destructive">{error instanceof Error ? error.message : "No se pudo generar la vista previa."}</p>;

  return (
    <div className="max-h-[65vh] overflow-auto rounded-lg bg-muted/40 p-3">
      <img
        src={data.imagen}
        width={data.ancho}
        height={data.alto}
        alt={`Vista previa del recibo ${numeroRecibo(recibo.numero)}`}
        className="mx-auto max-w-full bg-white shadow"
        style={{ height: "auto" }}
      />
    </div>
  );
}
