import { api } from "@/shared/api/api";

export interface Empleado {
  id: string;
  nombre: string;
  apellido: string;
  username: string;
}

export interface NuevoEmpleado {
  nombre: string;
  apellido: string;
  username: string;
  password: string;
}

export async function crearEmpleado(datos: NuevoEmpleado): Promise<Empleado> {
  const { data } = await api.post<Empleado>("/usuarios/empleados", datos);
  return data;
}

/** Cuentas con rol de empleado (activas). Solo las puede consultar un administrador. */
export async function listarEmpleados(): Promise<Empleado[]> {
  const { data } = await api.get<Empleado[]>("/usuarios/empleados");
  return data;
}
