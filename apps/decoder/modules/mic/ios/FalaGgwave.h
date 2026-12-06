#ifndef FALA_GGWAVE_H
#define FALA_GGWAVE_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Plain-C bridge to ggwave/ (vendored ggwave-v0.4.0, the version the encoder's npm ggwave 0.4.0 is built from).
// Receive-only, audible-fastest only, mono float32 input at FALA_GGWAVE_SAMPLE_RATE.

#define FALA_GGWAVE_SAMPLE_RATE 48000
#define FALA_GGWAVE_CHUNK 1024
#define FALA_GGWAVE_MAX_PAYLOAD 256

/** Returns an instance id >= 0, or -1. */
int fala_ggwave_open(void);

/**
 * Feeds exactly FALA_GGWAVE_CHUNK samples: ggwave 0.4.0 loses sync on partial chunks, so other counts are ignored.
 * Returns the payload length written to `out` when a transmission has just ended, 0 when nothing ended,
 * < 0 when one ended but did not decode.
 */
int fala_ggwave_decode(int instance, const float *samples, int count, uint8_t *out, int outSize);

void fala_ggwave_close(int instance);

#ifdef __cplusplus
}
#endif

#endif
