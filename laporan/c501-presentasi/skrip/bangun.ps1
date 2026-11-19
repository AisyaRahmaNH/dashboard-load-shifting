param([string]$Spec)
# Bangun deck dari spesifikasi JSON di atas template (PowerPoint COM). Slide template asli dihapus di akhir.
$ErrorActionPreference = "Stop"
$S = Get-Content -Raw -Encoding UTF8 $Spec | ConvertFrom-Json
$IN = 72.0
function RGBc([string]$h) { $r = [Convert]::ToInt32($h.Substring(0,2),16); $g = [Convert]::ToInt32($h.Substring(2,2),16); $b = [Convert]::ToInt32($h.Substring(4,2),16); return $r + 256*$g + 65536*$b }
function Has($o, $n) { return ($o.PSObject.Properties.Name -contains $n) -and ($null -ne $o.$n) }
function Val($o, $n, $d) { if (Has $o $n) { $v = $o.$n } else { $v = $d }; if ($v -is [decimal] -or $v -is [int] -or $v -is [long]) { return [double]$v }; return $v }
function N($v) { return [double]$v }

$FONT = $S.font
$app = New-Object -ComObject PowerPoint.Application
$pres = $null
try {
$pres = $app.Presentations.Open($S.template, $false, $false, $false)
$nAsli = $pres.Slides.Count
$layoutTitle = $null
foreach ($cl in $pres.SlideMaster.CustomLayouts) { if ($cl.Name -eq "TITLE_ONLY") { $layoutTitle = $cl } }

function IsiTeks($tf2, $paras, $defSize, $defColor, $defBold) {
    # $paras: array {runs:[{t,b,i,c,s,sub,sup}], bullet, align, after, lvl}
    $teks = @(); foreach ($p in $paras) { $teks += (($p.runs | ForEach-Object { $_.t }) -join "") }
    $tf2.TextRange.Text = ($teks -join "`r")
    $tr = $tf2.TextRange
    $tr.Font.Name = $FONT; $tr.Font.Size = [single](N $defSize); $tr.Font.Fill.ForeColor.RGB = (RGBc $defColor)
    $tr.Font.Bold = $(if ($defBold) { -1 } else { 0 })
    $pos = 1
    for ($k = 0; $k -lt $paras.Count; $k++) {
        $p = $paras[$k]
        $para = $tr.Paragraphs($k + 1)
        $al = Val $p "align" "l"
        $para.ParagraphFormat.Alignment = $(switch ($al) { "c" {2} "r" {3} default {1} })
        $para.ParagraphFormat.SpaceAfter = [single](Val $p "after" 0)
        $para.ParagraphFormat.SpaceBefore = 0
        if ((Val $p "bullet" $false)) {
            $lvl = (Val $p "lvl" 0)
            $para.ParagraphFormat.Bullet.Visible = -1
            $para.ParagraphFormat.Bullet.Character = $(if ($lvl -gt 0) { 8211 } else { 8226 })
            $para.ParagraphFormat.LeftIndent = [single](14 + 14*$lvl)
            $para.ParagraphFormat.FirstLineIndent = -14
        } else { $para.ParagraphFormat.Bullet.Visible = 0; $para.ParagraphFormat.LeftIndent = 0; $para.ParagraphFormat.FirstLineIndent = 0 }
        foreach ($r in $p.runs) {
            $len = $r.t.Length
            if ($len -gt 0) {
                $ch = $tr.Characters($pos, $len)
                if (Has $r "s") { $ch.Font.Size = [single](N $r.s) }
                if (Has $r "c") { $ch.Font.Fill.ForeColor.RGB = (RGBc $r.c) }
                if (Has $r "b") { $ch.Font.Bold = $(if ($r.b) { -1 } else { 0 }) }
                if (Has $r "i") { $ch.Font.Italic = $(if ($r.i) { -1 } else { 0 }) }
                if ((Val $r "sub" $false)) { $ch.Font.Subscript = -1 }
                if ((Val $r "sup" $false)) { $ch.Font.Superscript = -1 }
                if (Has $r "f") { $ch.Font.Name = $r.f }
            }
            $pos += $len
        }
        $pos += 1
    }
}

function Kotak($sl, $e) {
    $x = (N $e.x)*$IN; $y = (N $e.y)*$IN; $w = (N $e.w)*$IN; $h = (N $e.h)*$IN
    $bentuk = Val $e "shape" "rect"
    $adaIsian = (Has $e "fill") -or (Has $e "line")
    if (-not $adaIsian -and $bentuk -eq "rect") { $sh = $sl.Shapes.AddTextbox(1, $x, $y, $w, $h) }
    else {
        $tipe = $(switch ($bentuk) { "round" {5} "oval" {9} "chevron" {52} "pentagon" {51} default {1} })
        $sh = $sl.Shapes.AddShape($tipe, $x, $y, $w, $h)
        if ($bentuk -eq "round") { $sh.Adjustments.Item(1) = [single](Val $e "radius" 0.12) }
        if (Has $e "fill") { $sh.Fill.Visible = -1; $sh.Fill.Solid(); $sh.Fill.ForeColor.RGB = (RGBc $e.fill) } else { $sh.Fill.Visible = 0 }
        if (Has $e "line") { $sh.Line.Visible = -1; $sh.Line.ForeColor.RGB = (RGBc $e.line); $sh.Line.Weight = [single](Val $e "lw" 1) } else { $sh.Line.Visible = 0 }
        $sh.Shadow.Visible = 0
    }
    if (Has $e "name") { $sh.Name = $e.name }
    $tf2 = $sh.TextFrame2
    $tf2.WordWrap = -1; $tf2.AutoSize = 0
    $m = (Val $e "margin" 0.08) * $IN
    $tf2.MarginLeft = [single]$m; $tf2.MarginRight = [single]$m; $tf2.MarginTop = [single]($m*0.6); $tf2.MarginBottom = [single]($m*0.6)
    $tf2.VerticalAnchor = $(switch ((Val $e "anchor" "t")) { "m" {3} "b" {4} default {1} })
    if (Has $e "paras") { IsiTeks $tf2 $e.paras (Val $e "size" 14) (Val $e "color" "1E252D") (Val $e "bold" $false) }
    return $sh
}

function Gambar($sl, $e) {
    $sh = $sl.Shapes.AddPicture($e.path, 0, -1, 0, 0, -1, -1)
    $bw = (N $e.w)*$IN; $bh = (N $e.h)*$IN
    $sk = [Math]::Min($bw / $sh.Width, $bh / $sh.Height)
    $sh.LockAspectRatio = -1
    $sh.Width = $sh.Width * $sk
    $sh.Left = (N $e.x)*$IN + ($bw - $sh.Width)/2
    $al = Val $e "valign" "m"
    $sh.Top = $(if ($al -eq "t") { (N $e.y)*$IN } else { (N $e.y)*$IN + ($bh - $sh.Height)/2 })
    if ((Val $e "border" $false)) { $sh.Line.Visible = -1; $sh.Line.ForeColor.RGB = (RGBc "D5DDE6"); $sh.Line.Weight = 0.75 }
    if (Has $e "alt") { $sh.AlternativeText = $e.alt }
}

function Tabel($sl, $e) {
    $rows = $e.rows; $nr = $rows.Count; $nc = $e.colw.Count
    $rh = (Val $e "rowh" 0.3)
    $sh = $sl.Shapes.AddTable($nr, $nc, (N $e.x)*$IN, (N $e.y)*$IN, (N $e.w)*$IN, $nr*$rh*$IN)
    $t = $sh.Table
    $t.ApplyStyle("{5940675A-B579-460E-94D1-54222C63F5DA}")
    for ($j = 1; $j -le $nc; $j++) { $t.Columns.Item($j).Width = (N $e.colw[$j-1])*$IN }
    $size = Val $e "size" 12
    for ($i = 1; $i -le $nr; $i++) {
        $hdr = ($i -eq 1) -and (Val $e "header" $true)
        for ($j = 1; $j -le $nc; $j++) {
            $cv = $rows[$i-1][$j-1]
            $cell = $t.Cell($i, $j)
            $txt = $cv; $bold = $hdr; $col = $(if ($hdr) { "FFFFFF" } else { "1E252D" }); $fill = $(if ($hdr) { "01416B" } elseif (($i % 2) -eq 0) { "F4F7FB" } else { "FFFFFF" })
            if ($cv -isnot [string]) { $txt = $cv.t; if (Has $cv "b") { $bold = $cv.b }; if (Has $cv "c") { $col = $cv.c }; if (Has $cv "fill") { $fill = $cv.fill } }
            $cs = $cell.Shape
            $cs.Fill.Solid(); $cs.Fill.ForeColor.RGB = (RGBc $fill)
            $tf2 = $cs.TextFrame2
            $tf2.MarginLeft = 4; $tf2.MarginRight = 4; $tf2.MarginTop = 2; $tf2.MarginBottom = 2
            $tf2.VerticalAnchor = 3
            $tf2.TextRange.Text = $txt
            $tf2.TextRange.Font.Name = $FONT; $tf2.TextRange.Font.Size = [single](N $size)
            $tf2.TextRange.Font.Bold = $(if ($bold) { -1 } else { 0 })
            $tf2.TextRange.Font.Fill.ForeColor.RGB = (RGBc $col)
            $tf2.TextRange.ParagraphFormat.Alignment = $(if ((Has $e "align") -and $e.align[$j-1] -eq "c") { 2 } elseif ((Has $e "align") -and $e.align[$j-1] -eq "r") { 3 } else { 1 })
            foreach ($b in 1..4) { $cell.Borders.Item($b).ForeColor.RGB = (RGBc "C9D3DE"); $cell.Borders.Item($b).Weight = 0.75 }
        }
        $t.Rows.Item($i).Height = [single]($rh*$IN)
    }
}

function SetTeksBentuk($sl, $nama, $teks) {
    foreach ($sh in $sl.Shapes) { if ($sh.Name -eq $nama) { $sh.TextFrame.TextRange.Text = $teks; return $sh } }
    throw "bentuk $nama tidak ditemukan"
}

function SalinTemplate($idx) {
    $r = $pres.Slides.Item($idx).Duplicate()
    $r.MoveTo($pres.Slides.Count)
    return $pres.Slides.Item($pres.Slides.Count)
}

function SetAgenda($sl, $items, $aktif) {
    $bar = @(); $bul = @()
    foreach ($sh in $sl.Shapes) {
        if ([Math]::Abs($sh.Left/$IN - 1.47) -lt 0.05 -and [Math]::Abs($sh.Width/$IN - 4.40) -lt 0.05) { $bar += $sh }
        if ([Math]::Abs($sh.Left/$IN - 0.85) -lt 0.05 -and [Math]::Abs($sh.Width/$IN - 0.46) -lt 0.05) { $bul += $sh }
    }
    $bar = $bar | Sort-Object Top; $bul = $bul | Sort-Object Top
    for ($k = 0; $k -lt $bar.Count; $k++) {
        $bar[$k].TextFrame.TextRange.Text = $items[$k]
        $on = ($k + 1) -eq $aktif
        $bar[$k].Fill.ForeColor.RGB = (RGBc $(if ($on) { "FFC20E" } else { "01416B" }))
        $bar[$k].TextFrame.TextRange.Font.Color.RGB = (RGBc $(if ($on) { "01416B" } else { "FFFFFF" }))
        $bul[$k].Fill.ForeColor.RGB = (RGBc $(if ($on) { "FFC20E" } else { "FFFFFF" }))
        $bul[$k].Line.Visible = -1; $bul[$k].Line.ForeColor.RGB = (RGBc $(if ($on) { "FFC20E" } else { "01416B" })); $bul[$k].Line.Weight = 1.25
    }
}

$no = 0
foreach ($d in $S.slides) {
    $no++
    switch ($d.kind) {
        "cover" {
            $sl = SalinTemplate 1
            SetTeksBentuk $sl "Google Shape;44;p10" ($d.title -join "`r") | Out-Null
            SetTeksBentuk $sl "Google Shape;45;p10" ($d.sub -join "`r") | Out-Null
            foreach ($nm in "Google Shape;47;p10","Google Shape;48;p10") { foreach ($sh in $sl.Shapes) { if ($sh.Name -eq $nm) { $sh.TextFrame.WordWrap = 0 } } }
        }
        "agenda" {
            $sl = SalinTemplate 16
            SetAgenda $sl $S.agenda 0
            SetTeksBentuk $sl "Google Shape;253;p25" $d.desc | Out-Null
        }
        "divider" {
            $sl = SalinTemplate 18
            SetAgenda $sl $S.agenda $d.n
            SetTeksBentuk $sl "Google Shape;305;p27" ("BAGIAN {0:D2}" -f $d.n) | Out-Null
            SetTeksBentuk $sl "Google Shape;306;p27" $S.agenda[$d.n - 1] | Out-Null
            SetTeksBentuk $sl "Google Shape;307;p27" $d.desc | Out-Null
        }
        "closing" {
            $sl = SalinTemplate 65
            SetTeksBentuk $sl "Google Shape;1185;p74" ($d.lines -join "`r") | Out-Null
            foreach ($nm in "Google Shape;1182;p74","Google Shape;1183;p74") { foreach ($sh in $sl.Shapes) { if ($sh.Name -eq $nm) { $sh.TextFrame.WordWrap = 0 } } }
        }
        "lampiran" {
            $sl = SalinTemplate 66
            SetTeksBentuk $sl "Google Shape;1192;p75" ($d.items -join "`r") | Out-Null
        }
        default {
            $sl = $pres.Slides.AddSlide($pres.Slides.Count + 1, $layoutTitle)
            $ph = $sl.Shapes.Placeholders.Item(1)
            $ph.TextFrame.TextRange.Text = $d.title
            $ph.TextFrame.TextRange.Font.Name = $FONT; $ph.TextFrame.TextRange.Font.Size = 26
            $ph.TextFrame.TextRange.Font.Bold = -1; $ph.TextFrame.TextRange.Font.Color.RGB = (RGBc "01416B")
            $ph.Left = 0.5*$IN; $ph.Top = 0.3*$IN; $ph.Width = 10.9*$IN; $ph.Height = 0.62*$IN
            if (Has $d "sub") {
                $e = [pscustomobject]@{ x=0.5; y=0.9; w=11.2; h=0.36; margin=0.05; size=16; color="1F6FB2"; paras=@([pscustomobject]@{ runs=@([pscustomobject]@{ t=$d.sub }) }) }
                Kotak $sl $e | Out-Null
            }
            foreach ($e in $d.els) {
                switch ($e.t) { "box" { Kotak $sl $e | Out-Null } "img" { Gambar $sl $e } "table" { Tabel $sl $e } }
            }
            $pn = [pscustomobject]@{ x=6.17; y=6.98; w=1.0; h=0.22; margin=0; size=10.5; color="5B6570"; paras=@([pscustomobject]@{ align="c"; runs=@([pscustomobject]@{ t=("{0}" -f ($pres.Slides.Count - $nAsli)) }) }) }
            Kotak $sl $pn | Out-Null
        }
    }
    if (Has $d "notes") {
        foreach ($nph in $sl.NotesPage.Shapes.Placeholders) {
            if ($nph.PlaceholderFormat.Type -eq 2 -and $nph.HasTextFrame) { $nph.TextFrame.TextRange.Text = $d.notes; break }   # 2 = ppPlaceholderBody
        }
    }
}

# hapus slide template asli
for ($i = $nAsli; $i -ge 1; $i--) { $pres.Slides.Item($i).Delete() }
$pres.SaveAs($S.out)
"selesai: $($S.slides.Count) slide -> $($S.out)"
} catch {
    "GAGAL di baris $($_.InvocationInfo.ScriptLineNumber): $($_.InvocationInfo.Line.Trim())"
    "pesan: $($_.Exception.Message)"
    "slide spesifikasi ke-$no"
} finally {
    if ($null -ne $pres) { $pres.Saved = -1; $pres.Close() }
    if ($app.Presentations.Count -eq 0) { $app.Quit() }   # hanya bila tidak ada presentasi lain milik pengguna
}
