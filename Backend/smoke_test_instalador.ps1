# Prueba de arranque del paquete: PostgreSQL portatil + backend compilado.
# No usa Python, PostgreSQL ni Docker del equipo (recorta el PATH) y trabaja en carpetas
# temporales con espacios, que se borran al terminar si todo sale bien.
# La carpeta de programas queda de solo lectura, como C:\Program Files para un usuario normal.
# -AccentedApp / -AccentedData agregan enie y tilde a la ruta de programas o de datos.
# initdb falla con -AccentedApp (PostgreSQL 18.7): el instalador no puede usar rutas asi.
#
# Uso: powershell -ExecutionPolicy Bypass -File smoke_test_instalador.ps1
# Requisitos: build_backend.ps1 ya ejecutado y PostgreSQL extraido en build\pg-extract\pgsql.
param(
    [string]$PgDir = (Join-Path $PSScriptRoot 'build\pg-extract\pgsql'),
    [string]$BackendDir = (Join-Path $PSScriptRoot 'dist\smartpark-backend'),
    [switch]$AccentedApp,
    [switch]$AccentedData
)
$ErrorActionPreference = 'Stop'

function Get-FreePort {
    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $port = $listener.LocalEndpoint.Port
    $listener.Stop()
    return $port
}

function New-Secret {
    $bytes = New-Object byte[] 32
    (New-Object System.Security.Cryptography.RNGCryptoServiceProvider).GetBytes($bytes)
    return -join ($bytes | ForEach-Object { $_.ToString('x2') })
}

# Start-Process no hereda la salida de esta consola: postgres no la deja abierta.
function Invoke-Tool($exe, $arguments, $log) {
    $params = @{ FilePath = $exe; ArgumentList = $arguments; PassThru = $true; WindowStyle = 'Hidden' }
    if ($log) {
        $params.Remove('WindowStyle')
        $params.NoNewWindow = $true
        $params.RedirectStandardOutput = "$log.out"
        $params.RedirectStandardError = "$log.err"
    }
    $process = Start-Process @params
    $null = $process.Handle
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "$(Split-Path $exe -Leaf) termino con codigo $($process.ExitCode)" }
}

# La enie y la tilde se arman con [char] para no depender de la codificacion del .ps1.
$accents = " Mu$([char]0x00F1)oz Jos$([char]0x00E9)"
$id = Get-Random
$appName = "SmartPark prueba app $id"
$dataName = "SmartPark prueba datos $id"
if ($AccentedApp) { $appName += $accents }
if ($AccentedData) { $dataName += $accents }
$appRoot = Join-Path ([System.IO.Path]::GetTempPath()) $appName
$root = Join-Path ([System.IO.Path]::GetTempPath()) $dataName
$app = Join-Path $appRoot 'app'
$data = Join-Path $root 'pgdata'
New-Item -ItemType Directory -Force $root | Out-Null
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item $PgDir (Join-Path $app 'pgsql') -Recurse
Copy-Item $BackendDir (Join-Path $app 'backend') -Recurse

$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot"
Get-ChildItem Env: | Where-Object { $_.Name -like 'PG*' -or $_.Name -like 'PYTHON*' } |
    ForEach-Object { Remove-Item "Env:$($_.Name)" }

$bin = Join-Path $app 'pgsql\bin'
$backend = Join-Path $app 'backend\smartpark-backend.exe'
$pgPort = Get-FreePort
$apiPort = Get-FreePort
$password = New-Secret

$env:DATABASE_HOST = '127.0.0.1'
$env:DATABASE_PORT = "$pgPort"
$env:DATABASE_NAME = 'smartpark'
$env:DATABASE_USER = 'smartpark'
$env:DATABASE_PASSWORD = $password
$env:SECRET_KEY = New-Secret
$env:PGPASSWORD = $password
$env:LOG_DIR = Join-Path $root 'logs'
Remove-Item Env:CORS_ORIGINS, Env:ALGORITHM, Env:DEBUG -ErrorAction SilentlyContinue

# Si el ejecutable leyera este .env, fallaria al validar DEBUG.
[System.IO.File]::WriteAllText((Join-Path $root '.env'), 'DEBUG=no-es-un-booleano')

# Se niega crear, modificar y borrar dentro de la carpeta de programas (por SID, sin depender del idioma).
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls.exe $appRoot /deny "*${sid}:(OI)(CI)(WD,AD,WEA,WA,DC)" | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'No se pudo dejar la carpeta de programas de solo lectura' }
try {
    [System.IO.File]::WriteAllText((Join-Path $app 'no-deberia-crearse'), '')
    throw 'La carpeta de programas sigue permitiendo escritura'
}
catch [System.UnauthorizedAccessException] { Write-Output 'OK  programas en solo lectura' }

$pwfile = Join-Path $root 'pw'
[System.IO.File]::WriteAllText($pwfile, $password)

$server = $null
$started = $false
$ok = $false
Push-Location $root
try {
    Invoke-Tool "$bin\initdb.exe" "-D `"$data`" -U smartpark --pwfile=`"$pwfile`" -A scram-sha-256 -E UTF8 --locale-provider=builtin --builtin-locale=C.UTF-8 --locale=C" "$root\initdb"
    Remove-Item $pwfile
    Write-Output 'OK  initdb'

    Invoke-Tool "$bin\pg_ctl.exe" "start -w -D `"$data`" -l `"$root\postgres.log`" -o `"-p $pgPort -h 127.0.0.1`""
    $started = $true
    Write-Output "OK  PostgreSQL en el puerto $pgPort"

    Invoke-Tool "$bin\createdb.exe" "-h 127.0.0.1 -p $pgPort -U smartpark smartpark" "$root\createdb"
    Invoke-Tool $backend 'migrate' "$root\migrate"
    Write-Output 'OK  migraciones'

    $server = Start-Process $backend -ArgumentList "serve --port $apiPort" -PassThru -NoNewWindow `
        -RedirectStandardOutput "$root\api.out" -RedirectStandardError "$root\api.err"
    $api = "http://127.0.0.1:$apiPort"
    $response = $null
    foreach ($i in 1..60) {
        try { $response = Invoke-RestMethod "$api/" -TimeoutSec 2; break }
        catch {
            if ($server.HasExited) { throw 'El backend se cerro antes de responder' }
            Start-Sleep -Milliseconds 500
        }
    }
    if ($null -eq $response) { throw 'El backend no respondio en 30 s' }
    Write-Output "OK  GET / -> $($response.message)"

    # Usuario de prueba solo para ejercitar bcrypt y JWT dentro del ejecutable.
    # El hash lo genera pgcrypto (formato $2a$, compatible con passlib).
    $sql = "CREATE EXTENSION IF NOT EXISTS pgcrypto; INSERT INTO usuarios (nombre, apellido, email, username, password_hash, es_admin, activo) VALUES ('Prueba', 'Local', 'prueba@localhost.invalid', 'prueba', crypt('clave-de-prueba', gen_salt('bf')), true, true);"
    $sqlFile = Join-Path $root 'seed.sql'
    [System.IO.File]::WriteAllText($sqlFile, $sql)
    Invoke-Tool "$bin\psql.exe" "-h 127.0.0.1 -p $pgPort -U smartpark -d smartpark -v ON_ERROR_STOP=1 -f `"$sqlFile`"" "$root\seed"

    $preflight = @{ Origin = 'app://smartpark'; 'Access-Control-Request-Method' = 'GET' }
    $cors = Invoke-WebRequest "$api/tarifas/vigentes" -Method Options -Headers $preflight -UseBasicParsing
    if ($cors.Headers['Access-Control-Allow-Origin'] -ne 'app://smartpark') { throw 'CORS no admite app://smartpark' }
    $preflight.Origin = 'http://localhost:5173'
    $rejected = $false
    try { $null = Invoke-WebRequest "$api/tarifas/vigentes" -Method Options -Headers $preflight -UseBasicParsing }
    catch { $rejected = $true }
    if (-not $rejected) { throw 'CORS admite el origen de desarrollo en el ejecutable' }
    Write-Output 'OK  CORS solo para app://smartpark'

    $token = Invoke-RestMethod "$api/auth/login" -Method Post -Body @{ username = 'prueba'; password = 'clave-de-prueba' }
    $headers = @{ Authorization = "Bearer $($token.access_token)" }
    Write-Output 'OK  inicio de sesion'

    $tarifas = Invoke-RestMethod "$api/tarifas/vigentes" -Headers $headers
    Write-Output "OK  GET /tarifas/vigentes -> $(@($tarifas).Count) tarifas"
    $log = Get-Content (Join-Path $env:LOG_DIR 'backend.log') -Raw
    if ($log -notmatch 'Running upgrade' -or $log -notmatch 'Uvicorn running') { throw 'El registro esta incompleto' }
    if ($log.Contains($password) -or $log.Contains($env:SECRET_KEY)) { throw 'El registro contiene claves' }
    Write-Output 'OK  registro en logs\backend.log, sin claves'
    $ok = $true
}
finally {
    if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force; $server.WaitForExit() }
    if ($started) { Invoke-Tool "$bin\pg_ctl.exe" "stop -w -m fast -D `"$data`"" }
    Pop-Location
    & icacls.exe $appRoot /remove:d "*$sid" | Out-Null
    if ($ok) {
        Start-Sleep -Seconds 1
        Remove-Item $root, $appRoot -Recurse -Force
        Write-Output 'PRUEBA SUPERADA'
    }
    else {
        Write-Output "PRUEBA FALLIDA. Registros en: $root"
    }
}
