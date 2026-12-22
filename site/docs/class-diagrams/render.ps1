# Regenerer les images PNG + SVG des diagrammes de classe.
# Usage :  .\render.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

foreach ($name in @("state", "factory", "observer", "decorator", "overview")) {
    Write-Host "-> $name"
    npx -y "@mermaid-js/mermaid-cli@11" -i "$name.mmd" -o "$name.png" -b white -w 1600 -s 2
    npx -y "@mermaid-js/mermaid-cli@11" -i "$name.mmd" -o "$name.svg" -b white -w 1600
}

Write-Host "Done. Images dans $PSScriptRoot"
