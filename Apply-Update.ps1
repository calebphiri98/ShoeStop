param([string]$ProjectPath = "$env:USERPROFILE\Documents\ShoeStop-main")
$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$project = (Resolve-Path -LiteralPath $ProjectPath).Path
if ($source -eq $project) { throw 'Extract the ZIP into a separate temporary folder first.' }
if (-not (Test-Path (Join-Path $project 'client\package.json')) -or -not (Test-Path (Join-Path $project 'server\package.json'))) { throw 'The specified folder does not look like your existing ShoeStop project.' }
$backup = "$project-backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
robocopy $project $backup /E /XD node_modules .git dist build coverage /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw "Backup failed ($LASTEXITCODE). No source update applied." }
robocopy $source $project /E /XD node_modules .git dist build coverage /XF .env .env.local .env.production .env.development .env.production.local .env.development.local /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw "Copy failed ($LASTEXITCODE). Restore source from $backup if needed." }
Write-Host "Source update copied successfully. Local backup: $backup" -ForegroundColor Green
Write-Host 'The backup may contain your private .env. Keep it private. No database changes were executed.'
Write-Host 'Read README.md, run the Neon migration, then install and test both applications.'
