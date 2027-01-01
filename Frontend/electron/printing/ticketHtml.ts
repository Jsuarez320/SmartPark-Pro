import {
  capitalizar,
  formatearCOP,
  formatearDia,
  formatearDuracion,
  formatearFecha,
  formatearHora24,
  limpiar,
} from "./formato.js";
import type { PrinterConfig, ReciboGuardado } from "./types.js";

/**
 * Maqueta HTML de los cuatro tipos de recibo. Es la ÚNICA fuente del diseño: la misma página se
 * muestra en la vista previa y se convierte en imagen para la impresora (ver ticketImagen.ts).
 * Funciones puras: reciben el recibo guardado y devuelven HTML; nada se recalcula.
 */

/** 72 mm a 203 dpi = 576 puntos. El HTML se maqueta a ese ancho exacto (1 px = 1 punto). */
export const ANCHO_PUNTOS = 576;

const NOMBRE_JORNADA = { manana: "Mañana", tarde: "Tarde", completa: "Completa" } as const;
const NOMBRE_PERIODO = { "1_dia": "1 día", "15_dias": "15 días", "1_mes": "1 mes" } as const;
const NOMBRE_TRAMO = { normal: "Hora", nocturna: "Hora nocturna", festivo: "Hora dom/fest" } as const;

export const numeroRecibo = (numero: number): string => String(numero).padStart(6, "0");

export function esc(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Texto del usuario en varias líneas -> <br>. */
const lineas = (texto: string): string => texto.split(/\r?\n/).map((l) => esc(limpiar(l))).filter(Boolean).join("<br>");

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; overflow: hidden; }
  body { width: ${ANCHO_PUNTOS}px; padding: 14px 16px 10px; color: #000;
    font-family: Arial, Helvetica, sans-serif; font-size: 22px; line-height: 1.25; }
  /* Tipografías: Arial para nombre, títulos, datos y totales; OCR-B / Courier New para descripciones, precios y texto legal. */
  .mono, .fila span.mono, .legal { font-family: "OCR B", "OCR-B", "Courier New", Courier, monospace; }
  .mono { font-size: 21px; font-weight: 700; }
  .legal { font-size: 19px; line-height: 1.2; }
  .c { text-align: center; }
  .logo { display: block; margin: 0 auto 8px; width: 130px; height: 130px; object-fit: contain; filter: grayscale(1) invert(1); }
  .negocio { font-size: 32px; font-weight: 800; line-height: 1.1; text-transform: uppercase; }
  .titular { font-size: 24px; font-weight: 800; text-transform: uppercase; }
  .sub { font-size: 20px; }
  .titulo { font-size: 24px; font-weight: 800; margin-top: 4px; }
  .copia { font-weight: 800; font-size: 24px; margin: 6px 0 2px; }
  hr { border: 0; border-top: 2px dashed #000; margin: 10px 0; }
  hr.solida { border-top-style: solid; }
  .fila { display: flex; justify-content: space-between; gap: 14px; padding: 1px 0; }
  .fila b { font-weight: 800; white-space: nowrap; }
  .fila span { text-align: right; }
  .fila.fuerte { font-weight: 800; }
  .seccion { text-align: center; font-weight: 800; margin: 2px 0 4px; }
  .placa { text-align: center; font-size: 54px; font-weight: 900; letter-spacing: 3px; line-height: 1.1; }
  .tipo { text-align: center; font-weight: 800; letter-spacing: 2px; }
  .total { display: flex; justify-content: space-between; font-size: 32px; font-weight: 900; padding: 2px 0; }
  .nota { text-align: center; font-size: 20px; margin: 4px 0; }
  .firma { margin: 46px 24px 0; border-top: 2px solid #000; text-align: center; padding-top: 2px; font-size: 20px; }
`;

/** Los importes ($) van en la fuente de precios; los totales (fuerte) siguen en Arial Bold. */
const esPrecio = (valor: string): boolean => /^[-+]?\$/.test(valor);
const fila = (etiqueta: string, valor: string, fuerte = false): string =>
  `<div class="fila${fuerte ? " fuerte" : ""}"><b>${esc(etiqueta)}</b><span${!fuerte && esPrecio(valor) ? ' class="mono"' : ""}>${esc(valor)}</span></div>`;
/** Línea de detalle (descripción + importe): ambas en la fuente de productos y precios. */
const detalle = (izq: string, der: string, fuerte = false): string =>
  `<div class="fila${fuerte ? " fuerte" : ""}"><span class="mono" style="text-align:left">${esc(izq)}</span><span class="mono">${esc(der)}</span></div>`;
const sep = (solida = false): string => `<hr${solida ? ' class="solida"' : ""}>`;
const seccion = (t: string): string => `<div class="seccion">${esc(t)}</div>`;
const nota = (t: string): string => `<div class="nota">${esc(limpiar(t))}</div>`;
const total = (valor: number): string => `<div class="total"><span>TOTAL</span><span>${esc(formatearCOP(valor))}</span></div>`;

function encabezado(config: PrinterConfig, conResolucion: boolean, logo?: string): string {
  const e = config.encabezado;
  const partes: string[] = [];
  if (logo) partes.push(`<img class="logo" src="${logo}" alt="">`);
  if (limpiar(e.nombre)) partes.push(`<div class="negocio">${esc(limpiar(e.nombre))}</div>`);
  if (e.titular && limpiar(e.titular)) partes.push(`<div class="titular">${esc(limpiar(e.titular))}</div>`);
  if (limpiar(e.nit)) partes.push(`<div class="sub"><b>NIT ${esc(limpiar(e.nit))}</b></div>`);
  for (const t of [e.horario, e.direccion, e.telefono, conResolucion ? e.resolucionDian : ""]) {
    if (limpiar(t)) partes.push(`<div class="sub">${lineas(t)}</div>`);
  }
  return `<header class="c">${partes.join("")}</header>`;
}

function cabecera(r: ReciboGuardado, config: PrinterConfig, titulo: string, conResolucion: boolean, logo?: string): string {
  return [
    encabezado(config, conResolucion, logo),
    sep(true),
    r.reimpresiones > 0 ? `<div class="copia c">*** COPIA ${r.reimpresiones} ***</div>` : "",
    `<div class="titulo c">${esc(titulo)}</div>`,
    fila("Recibo No.", numeroRecibo(r.numero), true),
  ].join("");
}

function pie(r: ReciboGuardado, config: PrinterConfig): string {
  return [
    limpiar(config.piePagina) ? `<div class="nota legal">${lineas(config.piePagina)}</div>` : "",
    r.reimpresiones > 0 ? `<div class="copia c">*** COPIA ${r.reimpresiones} ***</div>` : "",
  ].join("");
}

const bloqueVehiculo = (tipo: string, placa: string): string =>
  `<div class="placa">${esc(limpiar(placa).toUpperCase())}</div><div class="tipo">${tipo === "moto" ? "MOTO" : "CARRO"}</div>`;

function bloqueTiempos(entrada: string, salida: string | null, minutos: number | null): string {
  return [
    fila("Entrada", `${formatearFecha(entrada)}  ${formatearHora24(entrada)}`),
    salida ? fila("Salida", `${formatearFecha(salida)}  ${formatearHora24(salida)}`) : "",
    minutos != null ? fila("Tiempo", formatearDuracion(minutos)) : "",
  ].join("");
}

function medioDePago(medio: string | null, referencia: string | null): string {
  return [
    medio ? fila("Pago", capitalizar(medio)) : "",
    referencia && limpiar(referencia) ? fila("Referencia", limpiar(referencia)) : "",
  ].join("");
}

// ------------------------------------------------------------------ plantillas

/** Cajero que sale en el recibo: el elegido en Configuración o, si no hay, quien hizo la operación. */
const cajeroDe = (config: PrinterConfig, operador: string): string => config.cajero?.nombre || operador;

function ingreso(r: ReciboGuardado & { tipo: "ingreso" }, config: PrinterConfig, logo?: string): string {
  const c = r.contenido;
  const p: string[] = [cabecera(r, config, "RECIBO DE ENTRADA", false, logo), sep(), bloqueVehiculo(c.tipoVehiculo, c.placa), sep()];
  // El número del recibo es el tiquete: lo que el cliente presenta para retirar el vehículo.
  p.push(fila("Tiquete No", numeroRecibo(r.numero), true), fila("Cajero", cajeroDe(config, c.operador)), bloqueTiempos(c.horaEntrada, null, null));

  if (c.mensualidad) {
    p.push(sep(), seccion("MENSUALIDAD"));
    if (c.mensualidad.cliente) p.push(fila("Cliente", c.mensualidad.cliente));
    const jornada = NOMBRE_JORNADA[c.mensualidad.jornada as keyof typeof NOMBRE_JORNADA] ?? c.mensualidad.jornada;
    p.push(fila("Jornada", jornada), fila("Vence", formatearDia(c.mensualidad.fechaFin)), nota("Ingreso sin cobro por hora"));
  } else if (c.tarifa) {
    const t = c.tarifa;
    p.push(sep(), seccion("TARIFAS"), fila("Hora", formatearCOP(t.valorHora)));
    if (t.valorBloque != null) p.push(fila("Cada 15 min", formatearCOP(t.valorBloque)));
    // Recibos antiguos (tope diario, festivo y nocturna): se reimprimen como se guardaron.
    if (t.valorHoraFestivo != null) p.push(fila("Dom/festivo", formatearCOP(t.valorHoraFestivo)));
    if (t.nocturnaActiva && t.valorHoraNocturna != null) p.push(fila("Nocturna", formatearCOP(t.valorHoraNocturna)));
    if (t.valorDia != null) p.push(fila("Máximo día", formatearCOP(t.valorDia)));
    p.push(fila("Gracia", `${t.graciaMinutos} min`));
  }

  p.push(sep());
  if (c.aviso && limpiar(c.aviso)) p.push(`<div class="nota legal">${esc(limpiar(c.aviso))}</div>`, sep());
  if (!c.esMensualidad) p.push(`<div class="nota legal">Conserve este recibo: lo necesita para retirar su vehículo.</div>`);
  p.push(pie(r, config));
  return p.join("");
}

function pago(r: ReciboGuardado & { tipo: "pago" }, config: PrinterConfig, logo?: string): string {
  const c = r.contenido;
  const p: string[] = [cabecera(r, config, "RECIBO DE PAGO", true, logo), sep(), bloqueVehiculo(c.tipoVehiculo, c.placa), sep()];
  if (c.tiquete != null) p.push(fila("Tiquete No", numeroRecibo(c.tiquete)));
  p.push(fila("Cajero", cajeroDe(config, c.operador)), bloqueTiempos(c.horaEntrada, c.horaSalida, c.minutosTotales), sep());

  if (c.esMensualidad) {
    p.push(seccion("MENSUALIDAD VIGENTE"), nota("Salida sin cobro"));
  } else if (c.total === 0) {
    p.push(seccion("Dentro del tiempo de gracia"), nota("Salida sin cobro"));
  } else {
    p.push(seccion("DETALLE DEL COBRO"));
    if (c.periodos.length === 0 && c.valorHora != null) {
      if (c.horasCobradas > 0) p.push(detalle(`${c.horasCobradas} h x ${formatearCOP(c.valorHora)}`, formatearCOP(c.horasCobradas * c.valorHora)));
      const bloques = c.bloquesCobrados ?? 0;
      if (bloques > 0 && c.valorBloque != null) {
        p.push(detalle(`${bloques} x 15 min x ${formatearCOP(c.valorBloque)}`, formatearCOP(bloques * c.valorBloque)));
      }
    } else {
      p.push(fila("Horas", String(c.horasCobradas)));
    }
    c.periodos.forEach((per, n) => {
      if (c.periodos.length > 1) p.push(`<div class="fila fuerte"><span>Día ${n + 1}</span></div>`);
      for (const t of per.tramos) p.push(detalle(`${t.horas} h ${NOMBRE_TRAMO[t.tipo]} x ${formatearCOP(t.valorHora)}`, formatearCOP(t.subtotal)));
      if (per.topeAplicado) p.push(detalle("Tope del día aplicado", formatearCOP(per.total)));
    });
  }
  p.push(medioDePago(c.medioPago, c.referencia), sep(), total(c.total), sep(), pie(r, config));
  return p.join("");
}

function mensualidad(r: ReciboGuardado & { tipo: "mensualidad" }, config: PrinterConfig, logo?: string): string {
  const c = r.contenido;
  const p: string[] = [
    cabecera(r, config, c.esRenovacion ? "RENOVACIÓN DE MENSUALIDAD" : "RECIBO DE MENSUALIDAD", true, logo),
    sep(),
    bloqueVehiculo(c.tipoVehiculo, c.placa),
    sep(),
    fila("Cliente", c.cliente),
  ];
  if (c.celular && limpiar(c.celular)) p.push(fila("Celular", c.celular));
  if (c.placaAlterna) p.push(fila("Placa alt.", limpiar(c.placaAlterna).toUpperCase()));
  if (c.tarjeta && limpiar(c.tarjeta)) p.push(fila("Tarjeta", c.tarjeta));
  p.push(
    sep(),
    fila("Periodo", NOMBRE_PERIODO[c.periodo] ?? c.periodo),
    fila("Jornada", NOMBRE_JORNADA[c.jornada] ?? c.jornada),
    fila("Desde", formatearDia(c.fechaInicio)),
    fila("Hasta", formatearDia(c.fechaFin)),
    fila("Cajero", cajeroDe(config, c.operador)),
    medioDePago(c.medioPago, c.referencia),
    sep(),
    total(c.valor),
    sep(),
    pie(r, config),
  );
  return p.join("");
}

function cierre(r: ReciboGuardado & { tipo: "cierre_caja" }, config: PrinterConfig, logo?: string): string {
  const c = r.contenido;
  const p: string[] = [cabecera(r, config, "CIERRE DE CAJA", false, logo), sep(), fila("Abrió", c.abiertoPor)];
  p.push(fila("Apertura", `${formatearFecha(c.fechaApertura)}  ${formatearHora24(c.fechaApertura)}`));
  if (c.cerradoPor) p.push(fila("Cerró", c.cerradoPor));
  if (c.fechaCierre) p.push(fila("Cierre", `${formatearFecha(c.fechaCierre)}  ${formatearHora24(c.fechaCierre)}`));

  p.push(sep(), seccion("BASES INICIALES"), fila("Efectivo", formatearCOP(c.baseEfectivo)), fila("Transferencias", formatearCOP(c.baseTransferencia)));
  p.push(
    sep(),
    seccion("COBRADO EN EL TURNO"),
    fila(`Efectivo (${c.movimientosEfectivo} mov.)`, formatearCOP(c.efectivo)),
    fila(`Transferencia (${c.movimientosTransferencia} mov.)`, formatearCOP(c.transferencia)),
    fila(`TOTAL (${c.totalTransacciones} mov.)`, formatearCOP(c.totalRecaudado), true),
  );

  const manuales = c.movimientosManuales ?? [];
  if (manuales.length > 0) {
    const sumar = (tipo: "ingreso" | "retiro") => manuales.filter((x) => x.tipo === tipo).reduce((t, x) => t + x.monto, 0);
    p.push(sep(), seccion("MOVIMIENTOS MANUALES"), fila("Total ingresos", formatearCOP(sumar("ingreso"))), fila("Total retiros", formatearCOP(sumar("retiro"))));
    for (const x of manuales) {
      const etiqueta = `${formatearHora24(x.fecha)} ${x.tipo === "retiro" ? "Retiro" : "Ingreso"} ${x.medio === "efectivo" ? "Ef." : "Tr."}`;
      p.push(detalle(etiqueta, `${x.tipo === "retiro" ? "-" : "+"}${formatearCOP(x.monto)}`), `<div class="sub">&nbsp;&nbsp;Motivo: ${esc(limpiar(x.motivo))}</div>`);
    }
  }

  p.push(sep(), seccion("EFECTIVO EN CAJA"), fila("Esperado", formatearCOP(c.esperadoEfectivo), true));
  if (c.efectivoContado != null) {
    const d = c.diferenciaEfectivo ?? c.efectivoContado - c.esperadoEfectivo;
    p.push(fila("Contado", formatearCOP(c.efectivoContado)), fila(d === 0 ? "CUADRADO" : d > 0 ? "SOBRANTE" : "FALTANTE", formatearCOP(Math.abs(d)), true));
  }
  p.push(fila("Transferencias esperadas", formatearCOP(c.esperadoTransferencia)));

  if (c.movimientos.length > 0) {
    p.push(sep(), seccion("DETALLE DE MOVIMIENTOS"));
    for (const mov of c.movimientos) {
      const placa = mov.placa ? limpiar(mov.placa).toUpperCase() : "-";
      const tipo = mov.operacion === "mensualidad" ? "Mens." : "Horas";
      p.push(detalle(`${formatearHora24(mov.fecha)} ${placa} ${tipo} ${mov.medio === "efectivo" ? "Ef." : "Tr."}`, formatearCOP(mov.monto)));
    }
  }
  if (c.notas && limpiar(c.notas)) p.push(sep(), `<div class="fila fuerte"><span>Notas:</span></div><div class="sub">${lineas(c.notas)}</div>`);
  p.push(sep(), `<div class="firma">Firma de quien cierra</div>`, pie(r, config));
  return p.join("");
}

/** Documento HTML completo (576 px de ancho) de cualquier recibo guardado. `logo` = data URL opcional. */
export function ticketHtml(r: ReciboGuardado, config: PrinterConfig, logo?: string): string {
  let cuerpo: string;
  switch (r.tipo) {
    case "ingreso":
      cuerpo = ingreso(r, config, logo);
      break;
    case "pago":
      cuerpo = pago(r, config, logo);
      break;
    case "mensualidad":
      cuerpo = mensualidad(r, config, logo);
      break;
    case "cierre_caja":
      cuerpo = cierre(r, config, logo);
      break;
  }
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${cuerpo}</body></html>`;
}
