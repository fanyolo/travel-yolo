using namespace System.Windows
using namespace System.Windows.Media
using namespace System.Windows.Media.Imaging

# The F wing is built from the same three paths at every Windows DPI.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationCore,PresentationFramework,WindowsBase

$tile=[Geometry]::Parse('M 32,0 H 68 C 92,0 100,8 100,32 V 68 C 100,92 92,100 68,100 H 32 C 8,100 0,92 0,68 V 32 C 0,8 8,0 32,0 Z')
$letter=[Geometry]::Parse('M 15,84 L 28,33 Q 30,25 38,24 L 90,16 Q 85,34 65,36 L 44,39 L 38,61 Q 34,78 15,84 Z')
$wing=[Geometry]::Parse('M 46,46 L 73,42 Q 69,57 56,59 L 42,61 Z')
$blue=[LinearGradientBrush]::new([Color]'#2484ff',[Color]'#0728aa',62.0)
$cyan=[LinearGradientBrush]::new([Color]'#a8faff',[Color]'#3edde7',116.0)
$edge=[Pen]::new([SolidColorBrush]::new([Color]'#1914294c'),.65)

function New-WingIconPng([int]$size) {
    $visual=[DrawingVisual]::new()
    $draw=$visual.RenderOpen()
    $draw.PushTransform([ScaleTransform]::new($size/100.0,$size/100.0))
    $draw.DrawGeometry($blue,$edge,$tile)
    $draw.DrawGeometry([Brushes]::White,$null,$letter)
    $draw.DrawGeometry($cyan,$null,$wing)
    $draw.Pop()
    $draw.Close()
    $bitmap=[RenderTargetBitmap]::new($size,$size,96,96,[PixelFormats]::Pbgra32)
    $bitmap.Render($visual)
    $encoder=[PngBitmapEncoder]::new()
    $encoder.Frames.Add([BitmapFrame]::Create($bitmap))
    $stream=[IO.MemoryStream]::new()
    try {
        $encoder.Save($stream)
        return ,$stream.ToArray()
    } finally { $stream.Dispose() }
}

# Each image in the ICO directory has its own alpha channel and native size.
$sizes = @(16,20,24,32,40,48,64,96,128,256)
$stream = [IO.MemoryStream]::new()
$icon = [IO.BinaryWriter]::new($stream)
try {
    $icon.Write([uint16]0)
    $icon.Write([uint16]1)
    $icon.Write([uint16]$sizes.Length)
    $offset = 6+16*$sizes.Length
    $images = foreach($size in $sizes){
        $png=New-WingIconPng $size
        $icon.Write([byte]($size%256))
        $icon.Write([byte]($size%256))
        $icon.Write([uint16]0)
        $icon.Write([uint16]1)
        $icon.Write([uint16]32)
        $icon.Write([uint32]$png.Length)
        $icon.Write([uint32]$offset)
        $offset+=$png.Length
        ,$png
    }
    foreach($png in $images){ $icon.Write([byte[]]$png) }
    $icon.Flush()
    [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot '..\app.ico'),$stream.ToArray())
    [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot '..\app.png'),$images[-1])
} finally {
    $icon.Dispose()
    $stream.Dispose()
}
