# Genera dist\smartpark-backend\smartpark-backend.exe (modo carpeta).
# Uso: powershell -ExecutionPolicy Bypass -File build_backend.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$PythonVersion = '3.13'
$PyInstallerVersion = '6.16.0'
$venv = Join-Path $PSScriptRoot 'build\venv'
$python = Join-Path $venv 'Scripts\python.exe'

function Assert-LastExit($paso) {
    if ($LASTEXITCODE -ne 0) { throw "Fallo: $paso (codigo $LASTEXITCODE)" }
}

if (-not (Test-Path $python)) {
    py "-$PythonVersion" -m venv $venv
    Assert-LastExit 'crear el entorno virtual'
}

& $python -m pip install --quiet -r requirements.txt "pyinstaller==$PyInstallerVersion"
Assert-LastExit 'instalar dependencias'

# alembic\ viaja como datos: Alembic carga env.py y las revisiones desde disco,
# asi que PyInstaller no ve sus imports (de ahi logging.config y collect-submodules).
& $python -m PyInstaller server.py `
    --name smartpark-backend `
    --noconfirm --clean --onedir `
    --distpath dist --workpath build\pyinstaller --specpath build `
    --add-data "$PSScriptRoot\alembic\env.py;alembic" `
    --add-data "$PSScriptRoot\alembic\script.py.mako;alembic" `
    --add-data "$PSScriptRoot\alembic\versions\*.py;alembic\versions" `
    --paths $PSScriptRoot `
    --collect-submodules app `
    --collect-submodules uvicorn `
    --collect-all psycopg `
    --collect-all psycopg_binary `
    --hidden-import passlib.handlers.bcrypt `
    --hidden-import logging.config
Assert-LastExit 'PyInstaller'
