// Copied 1:1 from packages/protocol/SPEC.md (BHL-58, branch feature/bhl-58-spec @ 69e440e). Replace with imports
// from @fala/protocol once the frame and STAN codec land there; never change values here on our own.
import type { PointKind } from '@fala/tokens';
import { FOOTER_LEN } from '@fala/protocol';

export const FRAME_HEADER_LEN = 4;
export const FRAME_DATA_MAX = 136;
export const MAX_FRAMES = 15;

/** STAN content: region centre 6 B + flags u8 + alert count u8, then 2 B per alert and 6 B per point. */
export const STATE_HEADER_LEN = 8;
export const ALERT_LEN = 2;
export const POINT_LEN = 6;
export const MAX_ALERTS = 255;
export const MAX_CONTENT_LEN = MAX_FRAMES * FRAME_DATA_MAX - FOOTER_LEN;

/** Point position: 12-bit signed dx/dy in 10 m steps from the region centre (−20 480…+20 470 m). */
export const POSITION_STEP_M = 10;
export const MAX_OFFSET_M = 2047 * POSITION_STEP_M;

/** Point offsets use this metres-per-degree on both axes (SPEC.md, "Rejon"). */
export const METERS_PER_DEGREE = 111_320;

/** Opening hours: 30-minute slots 0..47 in Polish time; `to < from` runs past midnight. */
export const SLOT_MINUTES = 30;
export const SLOTS_PER_DAY = 48;

export const DEFAULT_VALID_MINUTES = 60;

/** Not from SPEC.md (it loops until the state changes): our choice. SPEC.md: 2 full repetitions give ≥ 99% reception at ~6% frame loss. */
export const DEFAULT_REPEATS = 2;

/** Measured airtime per frame with ggwave audible-fastest and a 0.1 s gap between frames. */
export const FRAME_FIXED_S = 0.9;
export const SECONDS_PER_BYTE = 0.033;
export const FRAME_GAP_S = 0.1;

export const POINT_TYPE_CODES: Record<PointKind, number> = {
  water: 1,
  generator: 2,
  charging: 3,
  pharmacy: 4,
  shelter: 5,
  fuel: 6,
  food: 7,
  medical: 8,
  assembly: 9,
};

export type Alert = { code: number; text: string };

export const ALERTS: Alert[] = [
  { code: 0x0101, text: 'Słuchaj kolejnych komunikatów' },
  { code: 0x0102, text: 'Test systemu, nic nie rób' },
  { code: 0x0103, text: 'Oszczędzaj baterię telefonu' },
  { code: 0x0104, text: 'Uważaj na fałszywe informacje' },
  { code: 0x0201, text: 'Zostań w domu' },
  { code: 0x0202, text: 'Zamknij okna i drzwi, wyłącz wentylację' },
  { code: 0x0203, text: 'Udaj się do najbliższego schronu' },
  { code: 0x0204, text: 'Nie wychodź bez potrzeby' },
  { code: 0x0205, text: 'Zakaz przemieszczania się' },
  { code: 0x0301, text: 'Przygotuj się do ewakuacji' },
  { code: 0x0302, text: 'Natychmiastowa ewakuacja' },
  { code: 0x0303, text: 'Udaj się do punktu zbiórki' },
  { code: 0x0304, text: 'Zabierz dokumenty, leki, wodę' },
  { code: 0x0401, text: 'Zagrożenie powodziowe' },
  { code: 0x0402, text: 'Nie zbliżaj się do rzeki' },
  { code: 0x0403, text: 'Przejdź na wyższe piętro' },
  { code: 0x0404, text: 'Nie wchodź do wody, nie wjeżdżaj na zalane drogi' },
  { code: 0x0501, text: 'Pożar w okolicy' },
  { code: 0x0502, text: 'Zakaz wstępu do lasu' },
  { code: 0x0601, text: 'Skażenie powietrza' },
  { code: 0x0602, text: 'Zagrożenie chemiczne' },
  { code: 0x0603, text: 'Zagrożenie radiacyjne' },
  { code: 0x0701, text: 'Silny wiatr / burza' },
  { code: 0x0702, text: 'Silny mróz' },
  { code: 0x0703, text: 'Upał' },
  { code: 0x0801, text: 'Brak prądu' },
  { code: 0x0802, text: 'Woda niezdatna do picia' },
  { code: 0x0803, text: 'Przegotuj wodę przed piciem' },
  { code: 0x0804, text: 'Brak sieci komórkowej' },
  { code: 0x0805, text: 'Nie używaj agregatów w zamkniętych pomieszczeniach' },
  { code: 0x0901, text: 'Szpital przyjmuje tylko nagłe przypadki' },
  { code: 0x0A01, text: 'Alarm powietrzny' },
  { code: 0x0A02, text: 'Droga zamknięta' },
];

export const formatAlertCode = (code: number) => `0x${code.toString(16).padStart(4, '0').toUpperCase()}`;
