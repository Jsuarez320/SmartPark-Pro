import * as React from "react";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/utils";

interface InputPesosProps extends Omit<React.ComponentProps<"input">, "value" | "onChange" | "type"> {
  /** Texto del campo (se mantiene como string mientras se escribe). */
  value: string;
  onChange: (valor: string) => void;
  /** Texto fijo a la derecha, ej. "COP". */
  sufijo?: string;
}

/** "1500000" → "1.500.000": separa los miles con punto para leer la cifra de un vistazo. */
function conMiles(digitos: string): string {
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Campo numérico en pesos COP con prefijo "$". Solo deja escribir dígitos y los muestra con separador de miles; `value` y `onChange` usan dígitos sin puntos. */
export const InputPesos = React.forwardRef<HTMLInputElement, InputPesosProps>(
  ({ value, onChange, sufijo, className, ...props }, ref) => (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-text-subtle">$</span>
      <Input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        value={conMiles(value)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        className={cn("pl-7", sufijo && "pr-12", className)}
        {...props}
      />
      {sufijo && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-text-subtle">{sufijo}</span>
      )}
    </div>
  ),
);
InputPesos.displayName = "InputPesos";

/** "12500" → 12500; vacío o inválido → null. */
export function aPesos(texto: string): number | null {
  if (texto.trim() === "") return null;
  const n = Number(texto);
  return Number.isInteger(n) && n >= 0 ? n : null;
}
