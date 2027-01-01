import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MESES_LARGOS, aIso, hoyColombia } from "../fechasMensualidad";

const DIAS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

interface CalendarioInicioProps {
  /** Día elegido (AAAA-MM-DD). */
  value: string;
  /** Primer día que se puede elegir (AAAA-MM-DD). */
  minimo: string;
  onChange: (iso: string) => void;
}

/** Calendario mensual para elegir el día de inicio. Semana desde el lunes; no deja elegir días pasados. */
export function CalendarioInicio({ value, minimo, onChange }: CalendarioInicioProps) {
  const hoy = hoyColombia();
  const [anio0, mes0] = value.split("-").map(Number) as [number, number];
  const [vista, setVista] = useState({ anio: anio0, mes: mes0 - 1 });

  const primerDia = (new Date(vista.anio, vista.mes, 1).getDay() + 6) % 7; // lunes = 0
  const total = new Date(vista.anio, vista.mes + 1, 0).getDate();
  const celdas: (number | null)[] = [...Array(primerDia).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];

  const mover = (delta: number) =>
    setVista(({ anio, mes }) => {
      const f = new Date(anio, mes + delta, 1);
      return { anio: f.getFullYear(), mes: f.getMonth() };
    });
  const [minA, minM] = minimo.split("-").map(Number) as [number, number];
  const noHayAtras = vista.anio * 12 + vista.mes <= minA * 12 + (minM - 1);

  return (
    <div className="rounded-lg border border-border bg-surface p-3" aria-label="Calendario de inicio">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => mover(-1)}
          disabled={noHayAtras}
          aria-label="Mes anterior"
          className="rounded p-1 text-text-muted hover:bg-background disabled:opacity-30"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-sm font-semibold text-text-primary">
          {MESES_LARGOS[vista.mes]} {vista.anio}
        </span>
        <button type="button" onClick={() => mover(1)} aria-label="Mes siguiente" className="rounded p-1 text-text-muted hover:bg-background">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] text-text-muted">
        {DIAS.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {celdas.map((dia, i) => {
          if (dia === null) return <span key={`v${i}`} />;
          const iso = aIso(vista.anio, vista.mes, dia);
          const bloqueado = iso < minimo;
          const elegido = iso === value;
          return (
            <button
              key={iso}
              type="button"
              disabled={bloqueado}
              aria-pressed={elegido}
              aria-label={iso}
              onClick={() => onChange(iso)}
              className={`mx-auto flex size-7 items-center justify-center rounded-md text-xs transition-colors ${
                elegido
                  ? "bg-brand font-bold text-white"
                  : bloqueado
                    ? "text-text-subtle/50"
                    : iso === hoy
                      ? "border border-brand text-brand hover:bg-brand-light"
                      : "text-text-secondary hover:bg-brand-light"
              }`}
            >
              {dia}
            </button>
          );
        })}
      </div>
    </div>
  );
}
