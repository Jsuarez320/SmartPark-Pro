import { Link } from "react-router-dom";
import { AvisoImpresion } from "@/shared/components/AvisoImpresion";
import { numeroRecibo } from "@/shared/types/recibo";
import { formatDia } from "@/shared/utils/formatters";
import type { GestionMensualidades } from "../hooks/useGestionMensualidades";
import { ModalDetalle } from "./ModalDetalle";
import { ModalEditar } from "./ModalEditar";
import { ModalNueva } from "./ModalNueva";
import { ModalRenovar } from "./ModalRenovar";

/** Estado de la impresión y confirmación del último pago registrado. */
export function AvisoCobro({ gestion }: { gestion: GestionMensualidades }) {
  const { ultima, impresion } = gestion;
  return (
    <>
      <AvisoImpresion
        estado={impresion.estado}
        onReintentar={() => ultima && void impresion.imprimir(ultima.recibo)}
        onCerrar={impresion.limpiar}
      />

      {ultima && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          <span>
            {ultima.mensaje}: vigente hasta <strong>{formatDia(ultima.mensualidad.fechaFin)}</strong> · Recibo No.{" "}
            <Link to={`/recibos?numero=${ultima.recibo.numero}`} className="font-mono font-bold underline">
              {numeroRecibo(ultima.recibo.numero)}
            </Link>
          </span>
          <button onClick={gestion.cerrarAviso} className="font-semibold">
            Cerrar
          </button>
        </div>
      )}
    </>
  );
}

/** Registrar, renovar, editar y consultar una mensualidad. */
export function DialogosMensualidad({ gestion }: { gestion: GestionMensualidades }) {
  return (
    <>
      <ModalNueva open={gestion.nueva} onClose={gestion.cerrarNueva} onCreada={gestion.alCobrar} />
      <ModalRenovar mensualidad={gestion.renovando} onClose={() => gestion.renovar(null)} onRenovada={gestion.alCobrar} />
      <ModalEditar mensualidad={gestion.editando} onClose={() => gestion.editar(null)} onEditada={() => gestion.editar(null)} />
      <ModalDetalle id={gestion.detalleId} onClose={gestion.cerrarDetalle} onRenovar={gestion.renovar} onEditar={gestion.editar} />
    </>
  );
}
