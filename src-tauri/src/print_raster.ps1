$ErrorActionPreference = 'Stop'

$pdfPath = '%PDF_PATH%'
$printerName = '%PRINTER%'
$copies = [int]'%COPIES%'
if ($copies -lt 1) { $copies = 1 }

Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
$null = [Windows.Data.Pdf.PdfDocument,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null = [Windows.Data.Pdf.PdfPageRenderOptions,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapEncoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null = [Windows.UI.Colors,Windows.UI,ContentType=WindowsRuntime]

function Await($op, $resultType) {
  $m = [System.WindowsRuntimeSystemExtensions].GetMethods() |
    Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } |
    Select-Object -First 1
  $t = $m.MakeGenericMethod($resultType).Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
  $t.Result
}

function AwaitAction($op) {
  $m = [System.WindowsRuntimeSystemExtensions].GetMethods() |
    Where-Object { $_.Name -eq 'AsTask' -and -not $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } |
    Select-Object -First 1
  $t = $m.Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
}

# 1) Ø§Ù„ØªØ­Ù‚Ù‚ Ù…Ù† ÙˆØ¬ÙˆØ¯ Ø§Ù„Ø·Ø§Ø¨Ø¹Ø©
$pname = ''
if ($printerName -ne $null) { $pname = $printerName.Trim() }
$installed = @()
try { $installed = @(Get-Printer | Select-Object -ExpandProperty Name) } catch { }
if ($installed.Count -gt 0 -and $pname -ne '' -and $installed -notcontains $pname) {
  [Console]::Error.WriteLine('Printer not found')
  exit 2
}

# 2) ØªØ­Ù…ÙŠÙ„ Ù…Ù„Ù PDF
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdfPath)) ([Windows.Storage.StorageFile])
$doc = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
if ($doc.PageCount -lt 1) {
  [Console]::Error.WriteLine('Empty PDF')
  exit 3
}

# 3) ØªØ­ÙˆÙŠÙ„ ØµÙØ­Ø§Øª PDF Ø¥Ù„Ù‰ ØµÙˆØ± PNG Ø¨Ø¯Ù‚Ø© Ø·Ø¨Ø§Ø¹Ø© (3Ã— â‰ˆ 288 Ù†Ù‚Ø·Ø©/Ø¨ÙˆØµØ©)
$pngs = @()
$firstW = 0.0
$firstH = 0.0
for ($i = 0; $i -lt $doc.PageCount; $i++) {
  $page = $doc.GetPage($i)
  if ($i -eq 0) { $firstW = $page.Size.Width; $firstH = $page.Size.Height }
  $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opts.BitmapEncoderId = [Windows.Graphics.Imaging.BitmapEncoder]::PngEncoderId
  $opts.BackgroundColor = [Windows.UI.Colors]::White
  $opts.DestinationWidth = [uint32]($page.Size.Width * 3)
  $opts.DestinationHeight = [uint32]($page.Size.Height * 3)
  AwaitAction ($page.RenderToStreamAsync($stream, $opts))
  $stream.Seek(0)
  $reader = New-Object Windows.Storage.Streams.DataReader($stream)
  $size = [uint32]$stream.Size
  $loaded = Await ($reader.LoadAsync($size)) ([uint32])
  $bytes = New-Object byte[] $loaded
  $reader.ReadBytes($bytes)
  $png = Join-Path $env:TEMP ("tabarak_raster_{0}.png" -f ([guid]::NewGuid().ToString('N')))
  [System.IO.File]::WriteAllBytes($png, $bytes)
  $pngs += $png
}

# 4) Ø§Ù„Ø·Ø¨Ø§Ø¹Ø© Ù…Ø¨Ø§Ø´Ø±Ø© Ø¹Ù„Ù‰ Ø§Ù„Ø·Ø§Ø¨Ø¹Ø©
$pd = New-Object System.Drawing.Printing.PrintDocument
$pd.DocumentName = 'Tabarak Print'
$pd.OriginAtMargins = $false
if ($pname -ne '') { $pd.PrinterSettings.PrinterName = $pname }
if (-not $pd.PrinterSettings.IsValid) {
  foreach ($p in $pngs) { Remove-Item $p -ErrorAction SilentlyContinue }
  [Console]::Error.WriteLine('Invalid printer')
  exit 4
}

# Ù…Ø·Ø§Ø¨Ù‚Ø© Ù…Ù‚Ø§Ø³ Ø§Ù„ÙˆØ±Ù‚ Ù…Ø¹ Ù…Ù‚Ø§Ø³ ØµÙØ­Ø© Ø§Ù„Ù€ PDF (Ù‚ÙÙŠÙŽÙ… Ø§Ù„Ù€ PrinterSettings Ø¨Ø§Ù„Ø¨ÙˆØµØ©/100)
$targetW = [int]($firstW * 100 / 96)
$targetH = [int]($firstH * 100 / 96)
$best = $null
$bestDiff = [int]::MaxValue
foreach ($ps in $pd.PrinterSettings.PaperSizes) {
  $diff = [Math]::Abs($ps.Width - $targetW) + [Math]::Abs($ps.Height - $targetH)
  if ($diff -lt $bestDiff) { $bestDiff = $diff; $best = $ps }
}
if ($best -ne $null -and $bestDiff -le 300) {
  try { $pd.DefaultPageSettings.PaperSize = $best } catch { }
}
if ($firstW -gt $firstH) { try { $pd.DefaultPageSettings.Landscape = $true } catch { } }

$idx = 0
$pd.add_PrintPage({
  param($sender, $e)
  if ($script:idx -ge $script:pngs.Count) { $e.HasMorePages = $false; return }
  $img = [System.Drawing.Image]::FromFile($script:pngs[$script:idx])
  $pw = $e.PageBounds.Width
  $ph = $e.PageBounds.Height
  $ratio = [Math]::Min($pw / $img.Width, $ph / $img.Height)
  $w2 = [single]($img.Width * $ratio)
  $h2 = [single]($img.Height * $ratio)
  $x2 = [single](($pw - $w2) / 2)
  $y2 = [single](($ph - $h2) / 2)
  $e.Graphics.DrawImage($img, $x2, $y2, $w2, $h2)
  $img.Dispose()
  $script:idx++
  $e.HasMorePages = ($script:idx -lt $script:pngs.Count)
})

$failed = $false
for ($c = 0; $c -lt $copies; $c++) {
  $script:idx = 0
  try { $pd.Print() } catch { $failed = $true; [Console]::Error.WriteLine($_.Exception.Message); break }
}

foreach ($p in $pngs) { Remove-Item $p -ErrorAction SilentlyContinue }
if ($failed) { exit 5 }
exit 0

