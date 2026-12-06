#include "FalaGgwave.h"

#include "ggwave/ggwave.h"

int fala_ggwave_open(void) {
  ggwave_setLogFile(nullptr);
  for (int id = 0; id < GGWAVE_PROTOCOL_COUNT; id++) {
    ggwave_rxToggleProtocol((ggwave_ProtocolId)id, id == GGWAVE_PROTOCOL_AUDIBLE_FASTEST);
  }

  ggwave_Parameters p = ggwave_getDefaultParameters();
  p.sampleRateInp = FALA_GGWAVE_SAMPLE_RATE;
  p.sampleRateOut = FALA_GGWAVE_SAMPLE_RATE;
  p.sampleRate = FALA_GGWAVE_SAMPLE_RATE;
  p.samplesPerFrame = FALA_GGWAVE_CHUNK;
  p.sampleFormatInp = GGWAVE_SAMPLE_FORMAT_F32;
  p.sampleFormatOut = GGWAVE_SAMPLE_FORMAT_F32;
  p.payloadLength = -1;
  p.operatingMode = GGWAVE_OPERATING_MODE_RX;
  return ggwave_init(p);
}

int fala_ggwave_decode(int instance, const float *samples, int count, uint8_t *out, int outSize) {
  if (instance < 0 || count != FALA_GGWAVE_CHUNK) return 0;
  return ggwave_ndecode(instance, samples, count * (int)sizeof(float), out, outSize);
}

void fala_ggwave_close(int instance) {
  if (instance >= 0) ggwave_free(instance);
}
