declare module 'ggwave' {
  interface EnumValue {
    value: number;
  }
  export interface GgwaveParameters {
    payloadLength: number;
    sampleRateInp: number;
    sampleRateOut: number;
    sampleRate: number;
    samplesPerFrame: number;
    soundMarkerThreshold: number;
    sampleFormatInp: EnumValue;
    sampleFormatOut: EnumValue;
    operatingMode: number;
  }
  export interface GgwaveModule {
    SampleFormat: { GGWAVE_SAMPLE_FORMAT_F32: EnumValue };
    ProtocolId: { GGWAVE_PROTOCOL_AUDIBLE_FASTEST: EnumValue };
    getDefaultParameters(): GgwaveParameters;
    init(parameters: GgwaveParameters): number;
    free(instance: number): void;
    encode(instance: number, payload: Uint8Array, protocol: EnumValue, volume: number): Int8Array;
    decode(instance: number, data: Uint8Array): Int8Array;
    disableLog(): void;
  }
  const factory: (overrides?: { print?: (s: string) => void; printErr?: (s: string) => void }) => Promise<GgwaveModule>;
  export default factory;
}
