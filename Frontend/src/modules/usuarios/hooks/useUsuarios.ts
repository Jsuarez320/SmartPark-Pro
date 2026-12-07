import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as servicio from "../services/usuarios.service";

const CLAVE = ["usuarios"] as const;

export function useUsuarios() {
  return useQuery({ queryKey: CLAVE, queryFn: servicio.listarUsuarios });
}

export function useCrearUsuario() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: servicio.crearUsuario, onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE }) });
}

export function useCambiarEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) => servicio.cambiarEstado(id, activo),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE }),
  });
}

export function useCambiarPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => servicio.cambiarPassword(id, password),
  });
}
