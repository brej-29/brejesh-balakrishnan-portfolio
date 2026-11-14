$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Join-Path $PSScriptRoot '../content.updated.xlsx'))
function Read-ZipXml($name) {
  $reader = [IO.StreamReader]::new($zip.GetEntry($name).Open())
  try { return [xml]$reader.ReadToEnd() } finally { $reader.Dispose() }
}
$strings = @()
if ($zip.GetEntry('xl/sharedStrings.xml')) {
  $ss = Read-ZipXml 'xl/sharedStrings.xml'
  foreach ($si in $ss.sst.si) { $strings += $si.InnerText }
}
$book = Read-ZipXml 'xl/workbook.xml'
$rels = Read-ZipXml 'xl/_rels/workbook.xml.rels'
$result = [ordered]@{}
foreach ($sheet in $book.workbook.sheets.sheet) {
  $id = $sheet.GetAttribute('id','http://schemas.openxmlformats.org/officeDocument/2006/relationships')
  $target = ($rels.Relationships.Relationship | Where-Object Id -eq $id).Target
  $target = if ($target.StartsWith('/')) { $target.TrimStart('/') } else { 'xl/' + $target }
  $xml = Read-ZipXml $target
  $headers = @{}
  $rows = @()
  foreach ($row in $xml.worksheet.sheetData.row) {
    $obj = [ordered]@{}
    foreach ($cell in $row.c) {
      $col = $cell.r -replace '\d',''
      $value = if ($cell.t -eq 's') { $strings[[int]$cell.v] } elseif ($cell.t -eq 'inlineStr') { $cell.is.InnerText } else { [string]$cell.v }
      if ($row.r -eq '1') { $headers[$col] = $value } elseif ($headers[$col]) { $obj[$headers[$col]] = $value }
    }
    if ($row.r -ne '1' -and $obj.Count) { $rows += $obj }
  }
  $result[$sheet.name] = $rows
}
$zip.Dispose()
$result | ConvertTo-Json -Depth 12 | Set-Content -Encoding UTF8 (Join-Path $PSScriptRoot '../src/content/exhibition.json')
Write-Output 'Imported workbook into src/content/exhibition.json'
