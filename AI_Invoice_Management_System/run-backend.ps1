param(
    [string]$Profile = "dev",
    [string]$DriveLetter = "X"
)

$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot

# 1. Ensure JDK 21 is used
$jdk21 = "C:\Program Files\Java\jdk-21"
if (Test-Path $jdk21) {
    $env:JAVA_HOME = $jdk21
    $env:PATH = "$jdk21\bin;$env:PATH"
}

# 2. Load local .env if present (so DB/MinIO credentials match Docker Compose)
$envFile = Join-Path $projectRoot ".env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            $key = $parts[0].Trim()
            $val = $parts[1].Trim().Trim('"').Trim("'")
            if ($key) {
                [System.Environment]::SetEnvironmentVariable($key, $val, "Process")
            }
        }
    }
}

# 3. Map ASCII virtual drive to avoid Gradle wrapper failure on Unicode paths (e.g. "Dự án")
$driveRoot = "${DriveLetter}:"
$createdMapping = $false
if (-not (Test-Path "$driveRoot\")) {
    subst $driveRoot $projectRoot
    $createdMapping = $true
}

try {
    Push-Location "$driveRoot\backend"
    Write-Host "Starting AIMS Backend (profile=$Profile) using JAVA_HOME=$env:JAVA_HOME ..." -ForegroundColor Cyan
    & .\gradlew.bat bootRun "--args=--spring.profiles.active=$Profile"
} finally {
    Pop-Location -ErrorAction SilentlyContinue
    if ($createdMapping) {
        subst $driveRoot /D | Out-Null
    }
}
