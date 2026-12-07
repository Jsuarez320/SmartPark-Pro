# Descarga los binarios portatiles de PostgreSQL (EDB) y extrae solo lo que va en el
# instalador en build\pg-extract\pgsql.
# Uso: powershell -ExecutionPolicy Bypass -File fetch_postgres.ps1
$ErrorActionPreference = 'Stop'

$Version = '18.7-1'
# Hash de la primera descarga desde get.enterprisedb.com; EDB no se consulto para contrastarlo.
$Sha256 = 'ead0bbc27fb678fa24dcf86b738981323042abd073c744103bf7f3aed23f9a33'
$Url = "https://get.enterprisedb.com/postgresql/postgresql-$Version-windows-x64-binaries.zip"
$Include = '^pgsql/(bin/|lib/|share/|server_license\.txt$|commandlinetools_3rd_party_licenses\.txt$)'

$zip = Join-Path $PSScriptRoot 'build\pg-download\pg.zip'
$target = Join-Path $PSScriptRoot 'build\pg-extract'

if (-not (Test-Path $zip)) {
    New-Item -ItemType Directory -Force (Split-Path $zip) | Out-Null
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest $Url -OutFile $zip -UseBasicParsing
}
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $Sha256) {
    throw "El hash de $zip no coincide. Borralo y vuelve a descargarlo."
}

if (Test-Path $target) { Remove-Item $target -Recurse -Force }
New-Item -ItemType Directory -Force $target | Out-Null
$root = [System.IO.Path]::GetFullPath($target) + '\'

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
$count = 0
try {
    foreach ($entry in $archive.Entries) {
        if ($entry.FullName -notmatch $Include -or $entry.FullName.EndsWith('/')) { continue }
        $path = [System.IO.Path]::GetFullPath((Join-Path $target $entry.FullName))
        if (-not $path.StartsWith($root)) { throw "Ruta fuera del destino: $($entry.FullName)" }
        [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($path)) | Out-Null
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $path)
        $count++
    }
}
finally { $archive.Dispose() }

# El zip no trae el runtime de Visual C++ y un Windows limpio puede no tenerlo.
# Se copia junto a los binarios desde el equipo que compila.
foreach ($dll in 'msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll') {
    Copy-Item (Join-Path $env:SystemRoot "System32\$dll") (Join-Path $target 'pgsql\bin')
}

Write-Output "$count archivos extraidos en $target"
