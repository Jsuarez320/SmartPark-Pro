import { api } from "@/shared/api/api";

export interface EstadoInstalacion {
  requiereAdministrador: boolean;
}

export interface AdministradorInicial {
  nombre: string;
  apellido: string;
  username: string;
  password: string;
}

export async function obtenerEstadoInstalacion(): Promise<EstadoInstalacion> {
  const { data } = await api.get<EstadoInstalacion>("/setup");
  return data;
}

export async function crearPrimerAdministrador(datos: AdministradorInicial): Promise<void> {
  await api.post("/setup/administrador", datos);
}
