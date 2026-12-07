export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  username: string;
  esAdmin: boolean;
  activo: boolean;
}

export interface UsuarioNuevo {
  nombre: string;
  apellido: string;
  username: string;
  password: string;
  esAdmin: boolean;
}
