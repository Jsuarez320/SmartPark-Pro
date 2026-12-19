# Plan: instalador único de SmartPark Pro para Windows

**Objetivo:** un solo `SmartPark Pro Setup.exe` que, en un Windows sin Docker, Python ni PostgreSQL, deje la aplicación funcionando sin pasos manuales.

**Supuesto:** un solo PC (una caja), con la base de datos local.

## Cómo queda

```
SmartPark Pro.exe (Electron, proceso principal)
 ├─ PostgreSQL portátil    127.0.0.1:<puerto libre>
 ├─ Backend (FastAPI .exe) 127.0.0.1:<puerto libre>
 └─ Ventana React          app://smartpark

%LOCALAPPDATA%\SmartPark Pro\
 ├─ pgdata\      base de datos
 ├─ backups\     copias de seguridad
 ├─ logs\
 └─ config       puertos y claves generadas en este equipo
```

## Decisiones propuestas

| Tema | Propuesta | Motivo |
|---|---|---|
| Base de datos | Binarios portátiles de PostgreSQL 18 dentro del instalador | Las migraciones usan PL/pgSQL, `btree_gist` y `uuid-ossp`; cambiar a SQLite obligaría a reescribirlas |
| Backend | Congelado con PyInstaller en modo carpeta | El cliente no instala Python |
| Procesos | Electron los inicia y los detiene | No requiere permisos de administrador. Un servicio de Windows solo haría falta con varias cajas |
| Interfaz | Protocolo propio `app://` | Resuelve la pantalla en blanco, las rutas y el CORS sin admitir el origen `null` |
| Claves | Generadas en el primer arranque | Ningún `.env` ni contraseña viaja en el instalador |
| Ubicación | Instalación para todo el equipo en `C:\Program Files` (pide administrador una vez) | `initdb` falla si la ruta de los programas lleva tildes o `ñ`, y la instalación por usuario queda dentro de `C:\Users\<nombre>` |

PostgreSQL 18 implica actualizar `docker-compose.yml` (hoy usa la 16) para desarrollar con la misma versión.

## Fases

### Fase 0. Prueba de viabilidad
Es la parte con más riesgo, por eso va primero.

- Congelar el backend con PyInstaller (revisar `passlib`/`bcrypt`, `psycopg`, `uvicorn` y la carpeta `alembic`).
- Arrancar a mano PostgreSQL portátil (`initdb`, `pg_ctl`) y correr todas las migraciones en una base vacía.
- Fijar la versión de Python para compilar: el Dockerfile usa 3.11 y el entorno local 3.14.

**Listo cuando:** en un PC o máquina virtual limpia, el backend responde `GET /` con "Conexión exitosa".

**Estado (2026-12-07):** superada en el equipo de desarrollo, sin usar su Python ni su PostgreSQL. Falta repetirla en un PC limpio.

- Scripts en `Backend/`: `build_backend.ps1` (Python 3.13, PyInstaller), `fetch_postgres.ps1` (PostgreSQL 18.7) y `smoke_test_instalador.ps1`.
- Pasan `initdb`, migraciones, `GET /`, inicio de sesión y consulta de tarifas.
- Tildes en la ruta de los datos: funciona. En la ruta de los programas: `initdb` falla.
- PostgreSQL necesita `msvcp140.dll`, `vcruntime140.dll` y `vcruntime140_1.dll`; `fetch_postgres.ps1` las copia junto a los binarios.
- La prueba deja la carpeta de programas en solo lectura, como `C:\Program Files`, y funciona.
- `Frontend/package.json` ya instala para todo el equipo (`perMachine: true`).
- Para el PC limpio: copiar `Backend/build/prueba-pc-limpio.zip`, descomprimir en una ruta sin tildes y abrir `ejecutar.bat`.

### Fase 1. Backend ejecutable
- Nuevo punto de entrada con dos órdenes: `migrate` y `serve`.
- Configuración solo por variables de entorno, que le pasa Electron.
- CORS para `app://smartpark`.
- Registro de errores en `logs\`.
- Alinear `pyproject.toml` con `requirements.txt` (hoy declaran controladores distintos) y sacar `pytest` de las dependencias de producción.

**Listo cuando:** el `.exe` del backend migra y sirve sin el código fuente presente.

**Estado (2026-12-07):** terminada. La prueba de arranque cubre migración, API, CORS, inicio de sesión y registro, y las 163 pruebas del backend pasan.

Variables que Electron debe pasar (Fase 2): `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`, `SECRET_KEY` y `LOG_DIR`. El ejecutable ignora los archivos `.env`.

### Fase 2. Electron como orquestador
- Primer arranque: crear carpetas, `initdb` (UTF-8), claves y base de datos.
- Cada arranque: iniciar PostgreSQL, migrar, iniciar el backend, esperar respuesta y abrir la ventana.
- Pantalla de carga y pantalla de error con acceso a los registros.
- Una sola instancia de la aplicación.
- Apagado ordenado, y recuperación si quedaron procesos vivos o hubo un corte de luz.
- PostgreSQL y backend escuchan solo en `127.0.0.1`.

**Listo cuando:** abrir, cerrar, matar el proceso y reiniciar el equipo dejan la aplicación usable y los datos intactos.

**Estado (2026-12-07):** implementada en `Frontend/electron/runtime/` y `electron/main.ts`.

- `pnpm test:services`: 8 pruebas contra los binarios reales (primer arranque, cierre, reinicio, cierre forzado, corte de luz, fallos de configuración).
- Probada dentro de Electron en modo desarrollo con `SMARTPARK_EMBEDDED=1`.
- Sin probar: la aplicación empaquetada (Smart App Control la bloquea por no estar firmada) y un reinicio real del equipo.
- Los datos viven en `%LOCALAPPDATA%` y son de la cuenta de Windows: otra cuenta vería una base vacía.
- Si la app se mata a la fuerza, PostgreSQL queda encendido hasta el siguiente arranque. El instalador debe detenerlo antes de actualizar (Fase 6).

### Fase 3. Interfaz
- Servir `dist/` por `app://`.
- La URL de la API llega por el `preload`, porque el puerto cambia (`shared/api/api.ts`).
- Endurecer la política de seguridad: quitar `unsafe-eval` en producción.

**Listo cuando:** se puede iniciar sesión y navegar por todas las pantallas en la versión empaquetada.

**Estado (2026-12-07):** implementada. Probada con `SMARTPARK_EMBEDDED=1` (interfaz compilada y servicios propios): inicio de sesión de administrador y empleado, las 9 pantallas, 40 llamadas a la API sin errores, impresión por IPC y cierre ordenado. Falta repetirlo en la versión empaquetada, bloqueada por no estar firmada.

- DevTools y menú de la aplicación desactivados fuera del modo desarrollo.
- Una instalación nueva deja la impresora en "Solo archivo (pruebas)": hay que elegirla en Configuración al entregar.

### Fase 4. Usuarios
Hoy el backend solo tiene inicio de sesión, renovación y cierre. No hay forma de crear usuarios.

- Asistente de primer uso para crear el administrador (solo funciona si no existe ningún usuario).
- Pantalla de administración: crear empleados, desactivarlos y cambiar contraseñas.

**Listo cuando:** una instalación nueva se configura por completo desde la aplicación.

**Estado (2026-12-07):** implementada: asistente de primer uso (`/setup`), pantalla Usuarios (`/usuarios`) y migración `l7b3d9a50c61` (correo opcional). **Actualización:** la pantalla y los endpoints de gestión de usuarios se retiraron (el parqueadero usa una sola cuenta); se conserva el asistente de primer uso y el inicio de sesión.

- Probada con el backend ejecutado desde el código fuente: 7 pruebas de reglas y el recorrido de las pantallas.
- Sin probar en el `.exe`: Smart App Control bloqueó el backend recién compilado. `pnpm test:services` falla en el equipo de desarrollo hasta que se pueda ejecutar.
- Pendiente de decidir: no hay recuperación si el único administrador olvida su contraseña.

### Fase 5. Copias de seguridad
Con la base en el PC de la caja, un disco dañado significa perderlo todo.

- Copia automática diaria con `pg_dump`, con rotación.
- Segunda copia en una carpeta elegida por el usuario (USB o carpeta sincronizada).
- Copia obligatoria antes de aplicar migraciones al actualizar.
- Restauración desde Configuración, solo para administradores.

**Listo cuando:** se restaura una copia en un equipo limpio y aparecen los mismos datos.

### Fase 6. Instalador y entrega
- Un comando (`pnpm dist`) que compile backend e interfaz y genere el instalador.
- Incluir PostgreSQL y backend como `extraResources`.
- Comprobar la instalación real en `C:\Program Files` (NSIS ya está en `perMachine: true`, sin elegir carpeta).
- Icono, autor, descripción y número de versión.
- Desinstalar o actualizar nunca borra `%LOCALAPPDATA%\SmartPark Pro`.
- Actualizar `docs/instalacion.md`.

**Listo cuando:** pasa la lista de abajo.

## Prueba de aceptación (en un Windows limpio)

1. Instalar sin Docker, Python ni PostgreSQL, y sin internet.
2. Crear el administrador y un empleado.
3. Abrir caja, registrar entrada y salida, cobrar, imprimir y cerrar caja.
4. Reiniciar el equipo y comprobar los datos.
5. Instalar una versión superior encima y comprobar los datos.
6. Repetir con un usuario de Windows que tenga tildes o espacios en el nombre.
7. Instalar en un equipo que ya tenga PostgreSQL, para descartar choques de puerto.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El antivirus marca el backend de PyInstaller | Modo carpeta, probar con Defender, firmar si hay certificado |
| Smart App Control bloquea la aplicación y el instalador sin firma (ocurrió el 2026-12-07 en el equipo de desarrollo) | Certificado de firma de código. Sin él, no funcionará en equipos que tengan esa protección activa |
| Windows muestra la advertencia de SmartScreen | Certificado de firma de código, o documentar el aviso |
| Corte de luz con la base abierta | Recuperación propia de PostgreSQL, arranque tolerante y copias |
| Cambio futuro de versión mayor de PostgreSQL | No cambiarla en actualizaciones normales; si se hace, volcar y restaurar |

## Pendiente por confirmar

1. ¿Hay datos reales que pasar a la instalación nueva? Si los hay, se añade la importación a la Fase 5.
2. ¿Habrá una segunda caja? Si la habrá, cambia la arquitectura de procesos.
3. ¿Se va a comprar un certificado de firma de código?
