import { cn } from "@/shared/utils";

interface EstadoVacioProps {
  icono: React.ElementType;
  titulo: string;
  texto: string;
  accion?: React.ReactNode;
  className?: string;
}

/** Recuadro punteado para cuando todavía no hay nada que mostrar. */
export function EstadoVacio({ icono: Icono, titulo, texto, accion, className }: EstadoVacioProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center", className)}>
      <div className="flex size-11 items-center justify-center rounded-full bg-border-light text-text-muted">
        <Icono className="size-5" />
      </div>
      <p className="mt-4 text-sm font-semibold text-text-primary">{titulo}</p>
      <p className="mt-1 max-w-sm text-sm text-text-muted">{texto}</p>
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}
