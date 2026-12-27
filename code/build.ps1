param([switch]$Test,[switch]$Package)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$compiler = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$files = @("code\Program.cs", "code\Library.cs", "code\Storage.cs", "code\Window.cs")
$target = "travel-yolo.exe"
if ($Package) {
    if ($Test) {throw "Use either -Test or -Package"}
    New-Item -ItemType Directory -Force -Path .build\package | Out-Null
    $target = ".build\package\travel-yolo.exe"
}
if ($Test) {
    $target = "travel-yolo-test.exe"
    $files += @("/define:TEST", "code\tools\Tests.cs")
    New-Item -ItemType Directory -Force -Path .build | Out-Null
}
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32manifest:code\app.manifest /win32icon:code\app.ico /out:$target /reference:System.Web.Extensions.dll /reference:System.IO.Compression.dll /reference:code\runtime\Microsoft.Web.WebView2.Core.dll /reference:code\runtime\Microsoft.Web.WebView2.WinForms.dll @files
if ($LASTEXITCODE -ne 0) {throw "Build failed"}
Get-Item -LiteralPath $target | Select-Object FullName,Length
