import { cn } from "@/shared/utils";

interface TarjetaDatoProps {
  etiqueta: string;
  valor: React.ReactNode;
  detalle?: string;
  icono?: React.ElementType;
  /** Color del valor (Tailwind). */
  claseValor?: string;
}

/** Cifra destacada con su etiqueta. */
export function TarjetaDato({ etiqueta, valor, detalle, icono: Icono, claseValor }: TarjetaDatoProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="pt-1 text-xs font-medium uppercase tracking-wide text-text-muted">{etiqueta}</p>
        {Icono && (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand">
            <Icono className="size-4" />
          </div>
        )}
      </div>
      <p className={cn("mt-2 text-2xl font-bold text-text-primary", claseValor)}>{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-text-muted">{detalle}</p>}
    </div>
  );
}
