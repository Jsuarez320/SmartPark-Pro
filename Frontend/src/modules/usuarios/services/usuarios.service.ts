import { api } from "@/shared/api/api";
import type { Usuario, UsuarioNuevo } from "../usuarios.types";

export async function listarUsuarios(): Promise<Usuario[]> {
  const { data } = await api.get<Usuario[]>("/usuarios");
  return data;
}

export async function crearUsuario(datos: UsuarioNuevo): Promise<Usuario> {
  const { data } = await api.post<Usuario>("/usuarios", datos);
  return data;
}

export async function cambiarEstado(id: string, activo: boolean): Promise<Usuario> {
  const { data } = await api.put<Usuario>(`/usuarios/${id}/estado`, { activo });
  return data;
}

export async function cambiarPassword(id: string, password: string): Promise<void> {
  await api.put(`/usuarios/${id}/password`, { password });
}
