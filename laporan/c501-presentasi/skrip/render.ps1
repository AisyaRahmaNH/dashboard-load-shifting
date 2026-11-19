param([string]$Deck, [string]$OutDir, [int]$Width = 960)
# Render setiap slide .pptx ke PNG memakai PowerPoint (COM), tanpa menampilkan jendela edit.
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $OutDir | Out-Null
Get-ChildItem $OutDir -Filter *.png | Remove-Item -Force
$app = New-Object -ComObject PowerPoint.Application
$pres = $null
try {
    $pres = $app.Presentations.Open((Resolve-Path $Deck).Path, $true, $false, $false)  # ReadOnly, Untitled=false, WithWindow=false
    $h = [int]($Width * $pres.PageSetup.SlideHeight / $pres.PageSetup.SlideWidth)
    $n = $pres.Slides.Count
    for ($i = 1; $i -le $n; $i++) {
        $f = Join-Path (Resolve-Path $OutDir).Path ("s{0:D2}.png" -f $i)
        $pres.Slides.Item($i).Export($f, "PNG", $Width, $h)
    }
    $pres.Close(); $pres = $null
    "slide: $n"
} finally {
    if ($null -ne $pres) { $pres.Close() }
    if ($app.Presentations.Count -eq 0) { $app.Quit() }
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($app) | Out-Null
}
