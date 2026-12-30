import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { LineaTicket } from "@/shared/printing/types";
import type { ReciboApi } from "@/shared/types/recibo";

/** Solo la app de escritorio sabe maquetar el ticket; en el navegador no hay vista previa. */
export const hayPrevisualizacion = () => typeof window !== "undefined" && !!window.smartpark?.printer?.previsualizarRecibo;

function useTicket(recibo: ReciboApi) {
  return useQuery({
    queryKey: ["ticket-preview", recibo.id, recibo.reimpresiones],
    queryFn: async (): Promise<LineaTicket[]> => {
      const r = await window.smartpark!.printer!.previsualizarRecibo(recibo);
      if (!r.ok) throw new Error(r.error);
      return r.lineas;
    },
    enabled: hayPrevisualizacion(),
    staleTime: Infinity,
  });
}

/** Ticket exacto que saldría en la impresora: 48 columnas, doble alto / doble ancho y negrita. */
export function VistaTicket({ recibo }: { recibo: ReciboApi }) {
  const { data, isLoading, error } = useTicket(recibo);

  if (isLoading)
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-muted">
        <Loader2 className="size-4 animate-spin" /> Generando vista previa...
      </div>
    );
  if (error || !data)
    return <p className="py-6 text-center text-sm text-destructive">{error instanceof Error ? error.message : "No se pudo generar la vista previa."}</p>;

  return (
    <div className="overflow-x-auto rounded-lg bg-muted/40 p-3">
      <div
        className="mx-auto w-fit bg-white px-3 py-4 font-mono text-[12px] leading-tight text-black shadow"
        style={{ fontFamily: "'Courier New', Consolas, monospace" }}
        aria-label="Vista previa del ticket"
      >
        {data.map((l, i) => {
          const grande = l.modo === "grande";
          const alto = l.modo === "alto";
          return (
            <div
              key={i}
              style={{
                width: "48ch",
                height: grande || alto ? "2.4em" : "1.2em",
                textAlign: l.centrado ? "center" : "left",
                fontWeight: l.negrita ? 700 : 400,
                whiteSpace: "pre",
                overflow: "visible",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  transformOrigin: l.centrado ? "center top" : "left top",
                  transform: grande ? "scale(2, 2)" : alto ? "scale(1, 2)" : undefined,
                  // El modo grande tiene 24 columnas: al escalar x2 ocupa las 48.
                  width: grande ? "24ch" : undefined,
                }}
              >
                {l.texto || " "}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
