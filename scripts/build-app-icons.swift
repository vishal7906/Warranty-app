// Draws the app's icons from one mark: a receipt being scanned, with a
// camera's viewfinder corners around it and the scan line across it. Above
// the line the receipt has been read (brand blue); below it, not yet (pale).
// Its header is the warranty shield and tick (`warrantyFill` in
// icon-glyphs.json), the brand the receipt is kept for. The app draws the
// same mark from the same numbers (src/components/scan-mark.tsx): change
// them in both.
//
//   swift scripts/build-app-icons.swift
//
// macOS only: it draws with CoreGraphics, so it needs no image libraries.

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

// The glyph, on its 24pt grid, exactly as icon-glyphs.json draws it.
let shield = "M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z"
let tick = "M9 11.5C9 11.5 10.4079 11.7519 11 13.5C11 13.5 12.5 10.5 15 9.5"

// The palette's brand colour and the primary gradient around it (src/design/palette.ts).
let brand = rgb(0x2B6FF3)
let gradientTop = rgb(0x3A79F4)
let gradientBottom = rgb(0x2868E4)
let white = rgb(0xFFFFFF)
/// The receipt's lines the scan hasn't reached yet.
let unread = rgb(0xC9D7F2)
let paperShadow = rgb(0x0B2E7A, 0.3)

// The mark, on a grid of 100 units centred on the origin; y runs down.
let frame = CGSize(width: 86, height: 106)  // the viewfinder corners, to the middle of their stroke
let frameStroke: CGFloat = 4.6
let frameRadius: CGFloat = 12
let frameArm: CGFloat = 10  // each corner's straight run past its curve
let paper = CGRect(x: -31, y: -42, width: 62, height: 82)
let paperCorner: CGFloat = 6
let teeth = 6
let toothDepth: CGFloat = 4.5
let beamY: CGFloat = 4.5
let beamWidth: CGFloat = 3.8
/// How far the scan line runs either side of the centre, outside the receipt.
let beamReach: CGFloat = 39
/// The gap the scan line leaves either side of the receipt's edges.
let beamGap: CGFloat = 4.5

/// The mark's share of the icon's side.
let markScale: CGFloat = 0.70
/// Every launcher's mask keeps a 66dp circle of an adaptive icon's 108dp layers.
/// The mark is sized for its farthest point, a viewfinder corner, to stop at a
/// 62dp circle inside that, so the corners don't crowd a round mask's edge.
let markReach = hypot(frame.width / 2 - frameRadius, frame.height / 2 - frameRadius) + frameRadius + frameStroke / 2
let adaptiveScale = (31 / 108) * 100 / markReach

func rgb(_ hex: Int, _ alpha: CGFloat = 1) -> CGColor {
  CGColor(
    srgbRed: CGFloat((hex >> 16) & 0xFF) / 255,
    green: CGFloat((hex >> 8) & 0xFF) / 255,
    blue: CGFloat(hex & 0xFF) / 255,
    alpha: alpha)
}

/// Parses the absolute M, L, H, V, C and Z commands these paths use.
func path(_ d: String) -> CGPath {
  let tokens = d.replacingOccurrences(of: ",", with: " ")
    .replacingOccurrences(of: "([MLHVCZ])", with: " $1 ", options: .regularExpression)
    .split(separator: " ").map(String.init)
  let p = CGMutablePath()
  var i = 0
  var command = ""
  var current = CGPoint.zero
  func number() -> CGFloat { defer { i += 1 }; return CGFloat(Double(tokens[i])!) }
  while i < tokens.count {
    if Double(tokens[i]) == nil { command = tokens[i]; i += 1 }
    switch command {
    case "M": current = CGPoint(x: number(), y: number()); p.move(to: current); command = "L"
    case "L": current = CGPoint(x: number(), y: number()); p.addLine(to: current)
    case "H": current.x = number(); p.addLine(to: current)
    case "V": current.y = number(); p.addLine(to: current)
    case "C":
      let c1 = CGPoint(x: number(), y: number())
      let c2 = CGPoint(x: number(), y: number())
      current = CGPoint(x: number(), y: number())
      p.addCurve(to: current, control1: c1, control2: c2)
    case "Z": p.closeSubpath()
    default: fatalError("Unsupported path command \(command)")
    }
  }
  return p
}

/// The receipt: rounded at the top, torn off in a zigzag at the bottom.
func paperPath() -> CGPath {
  let r = paper
  let base = r.maxY - toothDepth
  let p = CGMutablePath()
  p.move(to: CGPoint(x: r.minX, y: base))
  p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY), radius: paperCorner)
  p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: base), radius: paperCorner)
  p.addLine(to: CGPoint(x: r.maxX, y: base))
  let tooth = r.width / CGFloat(teeth)
  for i in 0..<teeth {
    let x = r.maxX - CGFloat(i) * tooth
    p.addLine(to: CGPoint(x: x - tooth / 2, y: r.maxY))
    p.addLine(to: CGPoint(x: x - tooth, y: base))
  }
  p.closeSubpath()
  return p
}

func viewfinderPath() -> CGPath {
  let w = frame.width / 2, h = frame.height / 2, r = frameRadius
  let p = CGMutablePath()
  for (sx, sy) in [(-1, -1), (1, -1), (1, 1), (-1, 1)] as [(CGFloat, CGFloat)] {
    p.move(to: CGPoint(x: sx * w, y: sy * (h - r - frameArm)))
    p.addArc(tangent1End: CGPoint(x: sx * w, y: sy * h), tangent2End: CGPoint(x: 0, y: sy * h), radius: r)
    p.addLine(to: CGPoint(x: sx * (w - r - frameArm), y: sy * h))
  }
  return p
}

func stroke(_ ctx: CGContext, _ x0: CGFloat, _ x1: CGFloat, y: CGFloat, width: CGFloat) {
  ctx.move(to: CGPoint(x: x0, y: y))
  ctx.addLine(to: CGPoint(x: x1, y: y))
  ctx.setLineWidth(width)
  ctx.strokePath()
}

/// The receipt's printing: a header and two item rows above the scan line,
/// an item and the total below it. Each line is a stroke between two x's.
struct Row { let y: CGFloat; let left: CGFloat; let right: CGFloat; let width: CGFloat }
let inset: CGFloat = 9
let rows = [
  Row(y: -18, left: 22, right: 7, width: 4),
  Row(y: -7, left: 17, right: 7, width: 4),
  Row(y: 15, left: 20, right: 7, width: 4),
  Row(y: 25.5, left: 12, right: 11, width: 4.4),  // the total
]
let headerY: CGFloat = -30

enum Style {
  /// White on the brand gradient, with the printing in colour.
  case color
  /// One opaque colour with the printing cut through, for Android's themed
  /// and notification icons, which use only the shape.
  case shape
}

/// The mark, centred in a square canvas at `scale` of its side.
func drawMark(_ ctx: CGContext, size: CGFloat, scale: CGFloat, style: Style) {
  let unit = size * scale / 100
  ctx.saveGState()
  ctx.translateBy(x: size / 2, y: size / 2)
  ctx.scaleBy(x: unit, y: unit)
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)
  ctx.setStrokeColor(white)
  ctx.setFillColor(white)

  ctx.addPath(viewfinderPath())
  ctx.setLineWidth(frameStroke)
  ctx.strokePath()

  // The scan line, outside the receipt.
  stroke(ctx, -beamReach, paper.minX - beamGap, y: beamY, width: beamWidth)
  stroke(ctx, paper.maxX + beamGap, beamReach, y: beamY, width: beamWidth)

  ctx.saveGState()
  if style == .color {
    // The shadow's offset is in device space, where y runs up.
    ctx.setShadow(offset: CGSize(width: 0, height: -size * 0.012), blur: size * 0.035, color: paperShadow)
  }
  // Filled and stroked, so the round join softens the zigzag's points; in one
  // layer, so the two cast one shadow rather than the stroke's falling inside.
  ctx.beginTransparencyLayer(auxiliaryInfo: nil)
  ctx.addPath(paperPath())
  ctx.setLineWidth(1.6)
  ctx.drawPath(using: .fillStroke)
  ctx.endTransparencyLayer()
  ctx.restoreGState()

  ctx.saveGState()
  ctx.addPath(paperPath())
  ctx.clip()
  let left = paper.minX + inset, right = paper.maxX - inset
  switch style {
  case .color:
    // The part the scan has passed over, tinted toward the line.
    let swept = CGGradient(
      colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [rgb(0x2B6FF3, 0), rgb(0x2B6FF3, 0.16)] as CFArray,
      locations: [0, 1])!
    ctx.drawLinearGradient(swept, start: CGPoint(x: 0, y: beamY - 26), end: CGPoint(x: 0, y: beamY), options: [])
  case .shape:
    ctx.setBlendMode(.clear)
  }
  for row in rows {
    if style == .color { ctx.setStrokeColor(row.y < beamY ? brand : unread) }
    stroke(ctx, left, left + row.left, y: row.y, width: row.width)
    stroke(ctx, right - row.right, right, y: row.y, width: row.width)
  }

  // The header: the shield and tick, then the shop's name.
  if style == .color { ctx.setStrokeColor(brand) }
  stroke(ctx, left + 14, left + 26, y: headerY, width: 4.4)
  ctx.saveGState()
  ctx.translateBy(x: left - 1.2, y: headerY - 5.6)
  ctx.scaleBy(x: 0.5, y: 0.5)
  ctx.addPath(path(shield))
  if style == .color { ctx.setFillColor(brand) }
  ctx.setLineWidth(1.5)
  ctx.drawPath(using: .fillStroke)
  ctx.setBlendMode(.normal)
  ctx.addPath(path(tick))
  ctx.setStrokeColor(white)
  ctx.setLineWidth(2.2)
  ctx.strokePath()
  ctx.restoreGState()

  // The scan line, across the receipt.
  if style == .color {
    ctx.setShadow(offset: .zero, blur: size * 0.02, color: rgb(0x2B6FF3, 0.55))
    ctx.setStrokeColor(brand)
  } else {
    ctx.setBlendMode(.clear)
  }
  stroke(ctx, paper.minX, paper.maxX, y: beamY, width: beamWidth)
  ctx.restoreGState()

  ctx.restoreGState()
}

func drawGradient(_ ctx: CGContext, size: CGFloat) {
  let gradient = CGGradient(
    colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [gradientTop, gradientBottom] as CFArray,
    locations: [0, 1])!
  // Top to bottom, as AppMark's 180deg gradient runs.
  ctx.drawLinearGradient(gradient, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: size), options: [])
}

/// Renders a square PNG. `opaque` writes no alpha channel, as App Store icons require.
func render(_ name: String, size: Int, opaque: Bool = false, draw: (CGContext, CGFloat) -> Void) {
  let ctx = CGContext(
    data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: opaque ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue)!
  // SVG's y axis runs down; CoreGraphics' runs up.
  ctx.translateBy(x: 0, y: CGFloat(size))
  ctx.scaleBy(x: 1, y: -1)
  draw(ctx, CGFloat(size))

  let url = URL(fileURLWithPath: "assets/images/\(name).png")
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
  guard CGImageDestinationFinalize(dest) else { fatalError("Couldn't write \(url.path)") }
  print("Wrote \(url.path) (\(size)x\(size))")
}

// The app icon (iOS, and the in-app copies of it): full bleed, the OS rounds it.
render("icon", size: 1024, opaque: true) { ctx, size in
  drawGradient(ctx, size: size)
  drawMark(ctx, size: size, scale: markScale, style: .color)
}

// Android's adaptive icon, as layers.
render("android-icon-background", size: 1024, opaque: true) { ctx, size in drawGradient(ctx, size: size) }
render("android-icon-foreground", size: 1024) { ctx, size in
  drawMark(ctx, size: size, scale: adaptiveScale, style: .color)
}
render("android-icon-monochrome", size: 1024) { ctx, size in
  drawMark(ctx, size: size, scale: adaptiveScale, style: .shape)
}

// Android's notification icon: all white on transparent, filling the 24dp
// grid's 22dp live area.
render("notification-icon", size: 96) { ctx, size in
  drawMark(ctx, size: size, scale: (22 / 24) * 100 / (frame.height + frameStroke), style: .shape)
}

// The web favicon: the app icon, rounded as AppMark rounds the login mark.
render("favicon", size: 196) { ctx, size in
  ctx.addPath(CGPath(
    roundedRect: CGRect(x: 0, y: 0, width: size, height: size), cornerWidth: size * 0.28, cornerHeight: size * 0.28,
    transform: nil))
  ctx.clip()
  drawGradient(ctx, size: size)
  drawMark(ctx, size: size, scale: markScale, style: .color)
}

// The native splash shows only the brand colour: the mark is drawn in by the
// app (src/components/launch-splash.tsx) once it has loaded.
// A clear image, rather than none, so no Android version substitutes the icon.
render("splash-icon", size: 1024) { _, _ in }
