<#
.SYNOPSIS
Install and verify F1 Race Intelligence on Windows using uv + Python 3.11.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts\setup\setup_windows.ps1 -Dev
#>
[CmdletBinding()]
param([switch]$Dev)
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $repoRoot

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    throw "Install uv from https://docs.astral.sh/uv/getting-started/installation/ and reopen PowerShell."
}
& uv python install 3.11
if ($LASTEXITCODE -ne 0) { throw "Unable to install Python 3.11." }

$python = Join-Path $repoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    & uv venv --python 3.11 --managed-python .venv
    if ($LASTEXITCODE -ne 0) { throw "Unable to create the virtual environment." }
}
if (-not (Test-Path $python)) { throw "Python executable missing from virtual environment." }

& $python -c "import sys; assert sys.version_info[:2] == (3, 11), 'Existing .venv must use Python 3.11. Back it up before rebuilding.'"
if ($LASTEXITCODE -ne 0) { throw "Python version check failed." }

& uv pip install --python $python -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed." }
if ($Dev) {
    & uv pip install --python $python -r requirements/dev.txt
    if ($LASTEXITCODE -ne 0) { throw "Development dependency installation failed." }
}
& uv pip check --python $python
if ($LASTEXITCODE -ne 0) { throw "Dependency consistency check failed." }

Write-Host "Setup complete!" -ForegroundColor Green
Write-Host "Start with: .\.venv\Scripts\python.exe -m streamlit run app.py"
Write-Host "Open: http://localhost:8501"
