Add-Type -AssemblyName System.Drawing

function Generate-OffShieldIcon {
    param(
        [string]$outputPath,
        [int]$targetSize
    )

    $renderSize = 512
    $srcBmp = New-Object System.Drawing.Bitmap($renderSize, $renderSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($srcBmp)
    
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # 1. Shield Path
    $shieldPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $shieldPath.AddBezier(
        [System.Drawing.PointF]::new(256, 42),
        [System.Drawing.PointF]::new(360, 42),
        [System.Drawing.PointF]::new(430, 60),
        [System.Drawing.PointF]::new(452, 85)
    )
    $shieldPath.AddBezier(
        [System.Drawing.PointF]::new(452, 85),
        [System.Drawing.PointF]::new(465, 230),
        [System.Drawing.PointF]::new(400, 360),
        [System.Drawing.PointF]::new(256, 475)
    )
    $shieldPath.AddBezier(
        [System.Drawing.PointF]::new(256, 475),
        [System.Drawing.PointF]::new(112, 360),
        [System.Drawing.PointF]::new(47, 230),
        [System.Drawing.PointF]::new(60, 85)
    )
    $shieldPath.AddBezier(
        [System.Drawing.PointF]::new(60, 85),
        [System.Drawing.PointF]::new(82, 60),
        [System.Drawing.PointF]::new(152, 42),
        [System.Drawing.PointF]::new(256, 42)
    )
    $shieldPath.CloseFigure()

    # Outer Shield Fill - Muted Charcoal / Slate Grayscale
    $shieldRect = [System.Drawing.RectangleF]::new(40, 30, 432, 450)
    $shieldGrad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $shieldRect,
        [System.Drawing.Color]::FromArgb(255, 100, 116, 139), # Slate 500
        [System.Drawing.Color]::FromArgb(255, 30, 41, 59),     # Slate 800
        65
    )
    $g.FillPath($shieldGrad, $shieldPath)

    # Outer Rim Border - Muted gray stroke
    $rimPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 148, 163, 184), 10)
    $rimPen.Alignment = [System.Drawing.Drawing2D.PenAlignment]::Inset
    $g.DrawPath($rimPen, $shieldPath)

    # 2. Inner Shield Plate - Dark Muted Core
    $innerPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $innerPath.AddBezier(
        [System.Drawing.PointF]::new(256, 75),
        [System.Drawing.PointF]::new(340, 75),
        [System.Drawing.PointF]::new(395, 90),
        [System.Drawing.PointF]::new(415, 110)
    )
    $innerPath.AddBezier(
        [System.Drawing.PointF]::new(415, 110),
        [System.Drawing.PointF]::new(425, 225),
        [System.Drawing.PointF]::new(370, 335),
        [System.Drawing.PointF]::new(256, 435)
    )
    $innerPath.AddBezier(
        [System.Drawing.PointF]::new(256, 435),
        [System.Drawing.PointF]::new(142, 335),
        [System.Drawing.PointF]::new(87, 225),
        [System.Drawing.PointF]::new(97, 110)
    )
    $innerPath.AddBezier(
        [System.Drawing.PointF]::new(97, 110),
        [System.Drawing.PointF]::new(117, 90),
        [System.Drawing.PointF]::new(172, 75),
        [System.Drawing.PointF]::new(256, 75)
    )
    $innerPath.CloseFigure()

    $innerGrad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $shieldRect,
        [System.Drawing.Color]::FromArgb(255, 15, 23, 42),    # Slate 900
        [System.Drawing.Color]::FromArgb(255, 30, 41, 59),    # Slate 800
        90
    )
    $g.FillPath($innerGrad, $innerPath)

    # Inner subtle gray outline
    $innerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(100, 100, 116, 139), 4)
    $g.DrawPath($innerPen, $innerPath)

    # 3. Top Glass Specular Arc - Very subtle
    $specularPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $specularPath.AddBezier(
        [System.Drawing.PointF]::new(256, 82),
        [System.Drawing.PointF]::new(330, 82),
        [System.Drawing.PointF]::new(375, 95),
        [System.Drawing.PointF]::new(395, 115)
    )
    $specularPath.AddBezier(
        [System.Drawing.PointF]::new(395, 115),
        [System.Drawing.PointF]::new(340, 125),
        [System.Drawing.PointF]::new(280, 130),
        [System.Drawing.PointF]::new(256, 130)
    )
    $specularPath.AddBezier(
        [System.Drawing.PointF]::new(256, 130),
        [System.Drawing.PointF]::new(232, 130),
        [System.Drawing.PointF]::new(172, 125),
        [System.Drawing.PointF]::new(117, 115)
    )
    $specularPath.AddBezier(
        [System.Drawing.PointF]::new(117, 115),
        [System.Drawing.PointF]::new(137, 95),
        [System.Drawing.PointF]::new(182, 82),
        [System.Drawing.PointF]::new(256, 82)
    )
    $specularPath.CloseFigure()
    $specularBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 255, 255, 255))
    $g.FillPath($specularBrush, $specularPath)

    # 4. Dimmed Muted Silver Bolt
    $boltPoints = @(
        [System.Drawing.PointF]::new(282, 125),
        [System.Drawing.PointF]::new(182, 260),
        [System.Drawing.PointF]::new(252, 260),
        [System.Drawing.PointF]::new(232, 385),
        [System.Drawing.PointF]::new(332, 240),
        [System.Drawing.PointF]::new(264, 240)
    )

    $boltShadowPoints = @(
        [System.Drawing.PointF]::new(282, 129),
        [System.Drawing.PointF]::new(182, 264),
        [System.Drawing.PointF]::new(252, 264),
        [System.Drawing.PointF]::new(232, 389),
        [System.Drawing.PointF]::new(332, 244),
        [System.Drawing.PointF]::new(264, 244)
    )
    $shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(100, 0, 0, 0))
    $g.FillPolygon($shadowBrush, $boltShadowPoints)

    # Dimmed Silver Gradient for Bolt
    $boltRect = [System.Drawing.RectangleF]::new(180, 120, 160, 270)
    $boltGrad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $boltRect,
        [System.Drawing.Color]::FromArgb(255, 148, 163, 184), # Slate 400
        [System.Drawing.Color]::FromArgb(255, 100, 116, 139), # Slate 500
        90
    )
    $g.FillPolygon($boltGrad, $boltPoints)

    $boltPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 71, 85, 105), 2)
    $g.DrawPolygon($boltPen, $boltPoints)

    # 5. Crisp Diagonal Slash across the shield to make it 100% crystal clear that it is OFF / PAUSED
    # Elegant sleek red-amber slash
    $slashPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(235, 239, 68, 68), 28) # Red-500
    $slashPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $slashPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($slashPen, 130, 130, 382, 382)

    # Inner white core of slash for high contrast
    $slashInnerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 255, 255, 255), 8)
    $slashInnerPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $slashInnerPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($slashInnerPen, 130, 130, 382, 382)

    $g.Dispose()

    # Downsample
    $dstBmp = New-Object System.Drawing.Bitmap($targetSize, $targetSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $dg = [System.Drawing.Graphics]::FromImage($dstBmp)
    $dg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $dg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $dg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $dg.Clear([System.Drawing.Color]::Transparent)

    if ($targetSize -le 24) {
        $dg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
    } else {
        $dg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    }

    $dg.DrawImage($srcBmp, 0, 0, $targetSize, $targetSize)
    $dg.Dispose()
    $srcBmp.Dispose()

    $dstBmp.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $dstBmp.Dispose()

    Write-Host "Generated $outputPath ($targetSize x $targetSize)"
}

$dir = "C:\Users\athul_nuy2ni9\.gemini\antigravity\scratch\speedshield-adblocker\icons"
Generate-OffShieldIcon -outputPath "$dir\icon_off128.png" -targetSize 128
Generate-OffShieldIcon -outputPath "$dir\icon_off48.png" -targetSize 48
Generate-OffShieldIcon -outputPath "$dir\icon_off32.png" -targetSize 32
Generate-OffShieldIcon -outputPath "$dir\icon_off16.png" -targetSize 16
