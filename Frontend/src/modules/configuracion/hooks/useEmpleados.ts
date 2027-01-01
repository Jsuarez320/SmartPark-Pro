import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crearEmpleado, listarEmpleados } from "../services/empleados.service";

export function useEmpleados() {
  return useQuery({ queryKey: ["usuarios", "empleados"], queryFn: listarEmpleados });
}

export function useCrearEmpleado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: crearEmpleado,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["usuarios", "empleados"] }),
  });
}
