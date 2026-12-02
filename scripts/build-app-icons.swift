// Draws the app's icons and splash image from the same shield and tick as
// the login screen's mark (`warrantyFill` in icon-glyphs.json, on the brand
// gradient), so every place the app shows itself matches.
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
let shieldStroke: CGFloat = 1.5
let tickStroke: CGFloat = 1.8

// The palette's brand colour and the primary gradient around it (src/design/palette.ts).
let brand = rgb(0x2B6FF3)
let gradientTop = rgb(0x3A79F4)
let gradientBottom = rgb(0x2868E4)
let white = CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1)

/// The glyph's share of the tile, as AppMark draws it on the login screen.
let markScale: CGFloat = 0.56
/// An adaptive icon's layers are 108dp with 72dp showing, so the mark shrinks to match.
let adaptiveScale = markScale * 72 / 108

func rgb(_ hex: Int) -> CGColor {
  CGColor(
    srgbRed: CGFloat((hex >> 16) & 0xFF) / 255,
    green: CGFloat((hex >> 8) & 0xFF) / 255,
    blue: CGFloat(hex & 0xFF) / 255,
    alpha: 1)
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

enum Tick { case brand, cutOut }

/// The white shield with its tick, centred in a square canvas at `scale` of its side.
func drawMark(_ ctx: CGContext, size: CGFloat, scale: CGFloat, tick tickStyle: Tick) {
  let box = size * scale
  ctx.saveGState()
  ctx.translateBy(x: (size - box) / 2, y: (size - box) / 2)
  ctx.scaleBy(x: box / 24, y: box / 24)
  ctx.setLineJoin(.round)
  ctx.setLineCap(.round)

  ctx.addPath(path(shield))
  ctx.setFillColor(white)
  ctx.setStrokeColor(white)
  ctx.setLineWidth(shieldStroke)
  ctx.drawPath(using: .fillStroke)

  ctx.addPath(path(tick))
  ctx.setLineWidth(tickStroke)
  switch tickStyle {
  case .brand: ctx.setStrokeColor(brand)
  case .cutOut: ctx.setBlendMode(.clear)
  }
  ctx.strokePath()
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
  drawMark(ctx, size: size, scale: markScale, tick: .brand)
}

// Android's adaptive icon, as layers.
render("android-icon-background", size: 1024, opaque: true) { ctx, size in drawGradient(ctx, size: size) }
render("android-icon-foreground", size: 1024) { ctx, size in
  drawMark(ctx, size: size, scale: adaptiveScale, tick: .brand)
}
// Themed icons (Android 13+) use the shape only; the tick is cut through.
render("android-icon-monochrome", size: 1024) { ctx, size in
  drawMark(ctx, size: size, scale: adaptiveScale, tick: .cutOut)
}

// Android's notification icon: all white on transparent, at the glyph's own padding.
render("notification-icon", size: 96) { ctx, size in drawMark(ctx, size: size, scale: 1, tick: .cutOut) }

// The web favicon: the login mark itself, rounded the same way.
render("favicon", size: 196) { ctx, size in
  ctx.addPath(CGPath(
    roundedRect: CGRect(x: 0, y: 0, width: size, height: size), cornerWidth: size * 0.28, cornerHeight: size * 0.28,
    transform: nil))
  ctx.clip()
  drawGradient(ctx, size: size)
  drawMark(ctx, size: size, scale: markScale, tick: .brand)
}

// The native splash shows only the brand colour: the shield and tick are
// drawn in by the app (src/components/launch-splash.tsx) once it has loaded.
// A clear image, rather than none, so no Android version substitutes the icon.
render("splash-icon", size: 1024) { _, _ in }
