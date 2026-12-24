param([switch]$Subir)
$cfg = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
$env:NETLIFY_AUTH_TOKEN = $cfg.users.($cfg.userId).auth.token
$env:WSLENV = "NETLIFY_AUTH_TOKEN"
$arg = if ($Subir) { "--subir" } else { "" }
wsl -d Ubuntu -- bash "/mnt/c/Users/JLPA/Desktop/portal web/scripts/publicar-netlify.sh" $arg
