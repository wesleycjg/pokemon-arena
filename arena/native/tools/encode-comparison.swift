import Foundation
import AVFoundation
import CoreGraphics
import ImageIO

// macOS review helper; consumes actual native captures, adds no audio.
// swiftc encode-comparison.swift -o /tmp/arena-encode
// /tmp/arena-encode BEFORE AFTER comparison.mp4 2
// Use "-" for BEFORE to encode AFTER alone.
let args = CommandLine.arguments
guard args.count >= 4 else { fatalError("Usage: encode-comparison BEFORE|- AFTER OUTPUT.mp4 [stride]") }
let left = args[1], right = args[2], output = args[3]
let stride = Int(args.count > 4 ? args[4] : "2")!
guard stride > 0 && 60 % stride == 0 else { fatalError("Stride must be a positive divisor of 60") }
let single = left == "-"
let width = single ? 1920 : 3840, height = 1080
let url = URL(fileURLWithPath: output)
try? FileManager.default.removeItem(at: url)
let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 18000000, AVVideoExpectedSourceFrameRateKey: 60 / stride]])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height, kCVPixelBufferCGImageCompatibilityKey as String: true, kCVPixelBufferCGBitmapContextCompatibilityKey as String: true])
writer.add(input)
writer.startWriting(); writer.startSession(atSourceTime: .zero)
func image(_ path: String) -> CGImage {
 let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil)!
 return CGImageSourceCreateImageAtIndex(source, 0, nil)!
}
for frame in Swift.stride(from: 0, to: 480, by: stride) {
 while !input.isReadyForMoreMediaData {
  if writer.status == .failed { fatalError("Encoding failed: \(String(describing: writer.error))") }
  Thread.sleep(forTimeInterval: 0.005)
 }
 try autoreleasepool {
  var pixel: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pixel)
  let buffer = pixel!
  CVPixelBufferLockBaseAddress(buffer, [])
  let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  let filename = String(format: "frame-%04d", frame)
  func source(_ directory: String) -> String {
   let png = directory+"/"+filename+".png"
   return FileManager.default.fileExists(atPath: png) ? png : directory+"/"+filename+".jpg"
  }
  if !single { context.draw(image(source(left)), in: CGRect(x: 0, y: 0, width: 1920, height: 1080)) }
  context.draw(image(source(right)), in: CGRect(x: single ? 0 : 1920, y: 0, width: 1920, height: 1080))
  CVPixelBufferUnlockBaseAddress(buffer, [])
  guard adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(frame), timescale: 60)) else { throw writer.error! }
 }
}
input.markAsFinished()
writer.endSession(atSourceTime: CMTime(value: 480, timescale: 60))
let finished = DispatchSemaphore(value: 0)
writer.finishWriting { finished.signal() }
finished.wait()
if writer.status != .completed { fatalError("Encoding failed: \(String(describing: writer.error))") }
print("NATIVE_COMPARISON_VIDEO_OK \(output)")
