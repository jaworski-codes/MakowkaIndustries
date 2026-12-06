import AVFoundation

/// Microphone buffers → 48 kHz mono float → ggwave → frame bytes. Optionally keeps the 48 kHz audio as a WAV.
final class FrameDecoder {
  private let lock = NSLock()
  private let format: AVAudioFormat
  private let converter: AVAudioConverter?
  private var instance: Int32
  private var file: AVAudioFile?
  private let onFrame: ([UInt8]) -> Void
  private let onUndecoded: () -> Void
  private var payload = [UInt8](repeating: 0, count: Int(FALA_GGWAVE_MAX_PAYLOAD))
  private var pending = [Float](repeating: 0, count: Int(FALA_GGWAVE_CHUNK))
  private var filled = 0

  init?(
    input: AVAudioFormat, recordTo url: URL?, onFrame: @escaping ([UInt8]) -> Void,
    onUndecoded: @escaping () -> Void
  ) {
    guard
      let format = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: Double(FALA_GGWAVE_SAMPLE_RATE), channels: 1, interleaved: false)
    else { return nil }
    let direct = input.commonFormat == .pcmFormatFloat32 && input.sampleRate == format.sampleRate && input.channelCount == 1
    let converter = direct ? nil : AVAudioConverter(from: input, to: format)
    if !direct && converter == nil { return nil }

    let instance = fala_ggwave_open()
    if instance < 0 { return nil }

    self.format = format
    self.converter = converter
    self.instance = instance
    self.onFrame = onFrame
    self.onUndecoded = onUndecoded
    if let url {
      file = try? AVAudioFile(
        forWriting: url,
        settings: [
          AVFormatIDKey: kAudioFormatLinearPCM,
          AVSampleRateKey: format.sampleRate,
          AVNumberOfChannelsKey: 1,
          AVLinearPCMBitDepthKey: 16,
          AVLinearPCMIsFloatKey: false,
          AVLinearPCMIsBigEndianKey: false,
        ],
        commonFormat: .pcmFormatFloat32,
        interleaved: false)
    }
  }

  deinit {
    close()
  }

  func process(_ buffer: AVAudioPCMBuffer) {
    lock.lock()
    defer { lock.unlock() }
    guard instance >= 0, let mono = convert(buffer), let samples = mono.floatChannelData?[0] else { return }

    try? file?.write(from: mono)

    // Workaround (ggwave 0.4.0): a partial chunk without resampling corrupts its sample count
    // (GGWave::decode ignores the offset), after which it never analyses again. Always pass full chunks.
    let count = Int(mono.frameLength)
    var at = 0
    while at < count {
      let n = min(pending.count - filled, count - at)
      for i in 0..<n { pending[filled + i] = samples[at + i] }
      filled += n
      at += n
      if filled == pending.count {
        let length = fala_ggwave_decode(instance, pending, Int32(filled), &payload, Int32(payload.count))
        if length > 0 {
          onFrame(Array(payload[0..<Int(length)]))
        } else if length < 0 {
          onUndecoded()
        }
        filled = 0
      }
    }
  }

  func close() {
    lock.lock()
    defer { lock.unlock() }
    file = nil
    if instance >= 0 {
      fala_ggwave_close(instance)
      instance = -1
    }
  }

  private func convert(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
    guard let converter else { return buffer }
    let ratio = format.sampleRate / buffer.format.sampleRate
    let capacity = AVAudioFrameCount((Double(buffer.frameLength) * ratio).rounded(.up)) + 32
    guard let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity) else { return nil }

    var supplied = false
    var error: NSError?
    let status = converter.convert(to: out, error: &error) { _, inputStatus in
      if supplied {
        inputStatus.pointee = .noDataNow
        return nil
      }
      supplied = true
      inputStatus.pointee = .haveData
      return buffer
    }
    return status == .error ? nil : out
  }
}
