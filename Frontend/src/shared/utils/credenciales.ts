// Mismas reglas que Backend/app/schemas/usuario.py; el backend es quien decide.

export function errorDeUsername(valor: string): string | null {
  return /^[A-Za-z0-9._-]{3,60}$/.test(valor.trim())
    ? null
    : "El usuario debe tener al menos 3 caracteres: letras sin tilde, números, punto o guion";
}

export function errorDePassword(password: string, repetida: string): string | null {
  if (password.length < 8) return "La contraseña debe tener al menos 8 caracteres";
  if (new TextEncoder().encode(password).length > 72) return "La contraseña es demasiado larga";
  return password === repetida ? null : "Las contraseñas no coinciden";
}
