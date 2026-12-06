// Copied from SPEC.md "Kody alertów". TODO(BHL-59): move to @fala/protocol, the decoder needs the same table.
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
  { code: 0x0a01, text: 'Alarm powietrzny' },
  { code: 0x0a02, text: 'Droga zamknięta' },
];

export const alertText = (code: number) =>
  ALERTS.find((a) => a.code === code)?.text ?? `0x${code.toString(16).padStart(4, '0').toUpperCase()}`;
