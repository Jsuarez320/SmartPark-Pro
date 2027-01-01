interface EncabezadoPaginaProps {
  titulo: string;
  subtitulo?: string;
  /** Botón principal, a la derecha del título. */
  accion?: React.ReactNode;
}

/** Título de cada pantalla. */
export function EncabezadoPagina({ titulo, subtitulo, accion }: EncabezadoPaginaProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-text-muted">{subtitulo}</p>}
      </div>
      {accion}
    </div>
  );
}

/** Título de una sección dentro de una pantalla ("VEHÍCULOS ACTIVOS"). */
export function TituloSeccion({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">{children}</h2>;
}
