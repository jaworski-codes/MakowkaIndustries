import AVFoundation
import ExpoModulesCore

final class MicUnavailableException: Exception {
  override var reason: String {
    "The microphone input is not available"
  }
}

public class MicModule: Module {
  private var engine: AVAudioEngine?
  private var decoder: FrameDecoder?

  public func definition() -> ModuleDefinition {
    Name("Mic")

    Events("onLevel", "onFrame", "onUndecoded")

    AsyncFunction("requestPermission") { (promise: Promise) in
      if #available(iOS 17.0, *) {
        AVAudioApplication.requestRecordPermission { granted in promise.resolve(granted) }
      } else {
        AVAudioSession.sharedInstance().requestRecordPermission { granted in promise.resolve(granted) }
      }
    }

    AsyncFunction("start") { (record: Bool) in
      try self.start(record: record)
    }.runOnQueue(.main)

    Function("stop") {
      self.stop()
    }

    OnDestroy {
      self.stop()
    }
  }

  // Plain playAndRecord/default session: expo-audio's record/measurement setup left the iPhone mic
  // silent system-wide on iOS 27 until a phone call reset the audio route.
  private func start(record: Bool) throws {
    if engine != nil { return }

    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .mixWithOthers])
    try session.setActive(true)

    let engine = AVAudioEngine()
    let input = engine.inputNode
    let format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0 else {
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      throw MicUnavailableException()
    }

    guard
      let decoder = FrameDecoder(
        input: format, recordTo: record ? Self.recordingURL() : nil,
        onFrame: { [weak self] bytes in self?.sendEvent("onFrame", ["bytes": bytes.map { Int($0) }]) },
        onUndecoded: { [weak self] in self?.sendEvent("onUndecoded", [:]) })
    else {
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      throw MicUnavailableException()
    }

    input.installTap(onBus: 0, bufferSize: 4096, format: format) { [weak self] buffer, _ in
      self?.emitLevel(buffer)
      decoder.process(buffer)
    }

    do {
      try engine.start()
    } catch {
      input.removeTap(onBus: 0)
      decoder.close()
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      throw error
    }
    self.engine = engine
    self.decoder = decoder
  }

  // Documents is visible in Finder (UIFileSharingEnabled), so recordings can be decoded on a laptop.
  private static func recordingURL() -> URL? {
    let formatter = DateFormatter()
    formatter.dateFormat = "yyyyMMdd-HHmmss"
    let name = "fala-\(formatter.string(from: Date())).wav"
    return FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?.appendingPathComponent(name)
  }

  private func stop() {
    guard let engine else { return }
    engine.inputNode.removeTap(onBus: 0)
    engine.stop()
    self.engine = nil
    decoder?.close()
    decoder = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private func emitLevel(_ buffer: AVAudioPCMBuffer) {
    guard let samples = buffer.floatChannelData?[0] else { return }
    let count = Int(buffer.frameLength)
    guard count > 0 else { return }
    var sum: Float = 0
    for i in 0..<count {
      sum += samples[i] * samples[i]
    }
    let db = 20 * log10(max(sqrt(sum / Float(count)), 1e-9))
    sendEvent("onLevel", ["db": Double(db)])
  }
}
