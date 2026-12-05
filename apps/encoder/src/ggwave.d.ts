declare module 'ggwave' {
  interface Enum { value: number }
  interface Parameters {
    payloadLength: number;
    sampleRateInp: number;
    sampleRateOut: number;
    sampleRate: number;
    samplesPerFrame: number;
    soundMarkerThreshold: number;
    sampleFormatInp: Enum;
    sampleFormatOut: Enum;
    operatingMode: number;
  }
  export interface GGWave {
    SampleFormat: Record<'GGWAVE_SAMPLE_FORMAT_F32' | 'GGWAVE_SAMPLE_FORMAT_I16', Enum>;
    ProtocolId: Record<'GGWAVE_PROTOCOL_AUDIBLE_NORMAL' | 'GGWAVE_PROTOCOL_AUDIBLE_FAST' | 'GGWAVE_PROTOCOL_AUDIBLE_FASTEST', Enum>;
    getDefaultParameters(): Parameters;
    init(p: Parameters): number;
    encode(instance: number, data: Uint8Array, protocol: Enum, volume: number): Int8Array;
    decode(instance: number, data: Int8Array): Int8Array;
    disableLog(): void;
  }
  const factory: (opts?: { print?: (s: string) => void; printErr?: (s: string) => void }) => Promise<GGWave>;
  export default factory;
}
