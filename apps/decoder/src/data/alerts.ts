import type { Language } from './strings';

// SPEC "Kody alertów".
const alertTexts: Record<number, Record<Language, string>> = {
  0x0101: {
    pl: 'Słuchaj kolejnych komunikatów',
    uk: 'Слухайте наступні повідомлення',
    en: 'Listen for further messages',
  },
  0x0102: {
    pl: 'Test systemu, nic nie rób',
    uk: 'Перевірка системи, нічого не робіть',
    en: 'System test, no action needed',
  },
  0x0103: {
    pl: 'Oszczędzaj baterię telefonu',
    uk: 'Заощаджуйте заряд телефону',
    en: 'Save your phone battery',
  },
  0x0104: {
    pl: 'Uważaj na fałszywe informacje',
    uk: 'Остерігайтеся неправдивої інформації',
    en: 'Beware of false information',
  },
  0x0201: { pl: 'Zostań w domu', uk: 'Залишайтеся вдома', en: 'Stay at home' },
  0x0202: {
    pl: 'Zamknij okna i drzwi, wyłącz wentylację',
    uk: 'Зачиніть вікна й двері, вимкніть вентиляцію',
    en: 'Close windows and doors, turn off ventilation',
  },
  0x0203: {
    pl: 'Udaj się do najbliższego schronu',
    uk: 'Прямуйте до найближчого укриття',
    en: 'Go to the nearest shelter',
  },
  0x0204: {
    pl: 'Nie wychodź bez potrzeby',
    uk: 'Не виходьте без потреби',
    en: 'Do not go outside unless necessary',
  },
  0x0205: { pl: 'Zakaz przemieszczania się', uk: 'Заборона пересування', en: 'Movement is prohibited' },
  0x0301: { pl: 'Przygotuj się do ewakuacji', uk: 'Підготуйтеся до евакуації', en: 'Prepare to evacuate' },
  0x0302: { pl: 'Natychmiastowa ewakuacja', uk: 'Негайна евакуація', en: 'Evacuate immediately' },
  0x0303: { pl: 'Udaj się do punktu zbiórki', uk: 'Прямуйте до пункту збору', en: 'Go to the assembly point' },
  0x0304: {
    pl: 'Zabierz dokumenty, leki, wodę',
    uk: 'Візьміть документи, ліки, воду',
    en: 'Take documents, medicines and water',
  },
  0x0401: { pl: 'Zagrożenie powodziowe', uk: 'Загроза повені', en: 'Flood danger' },
  0x0402: { pl: 'Nie zbliżaj się do rzeki', uk: 'Не наближайтеся до річки', en: 'Stay away from the river' },
  0x0403: { pl: 'Przejdź na wyższe piętro', uk: 'Перейдіть на вищий поверх', en: 'Move to a higher floor' },
  0x0404: {
    pl: 'Nie wchodź do wody, nie wjeżdżaj na zalane drogi',
    uk: 'Не заходьте у воду, не заїжджайте на затоплені дороги',
    en: 'Stay out of the water, do not drive on flooded roads',
  },
  0x0501: { pl: 'Pożar w okolicy', uk: 'Пожежа поблизу', en: 'Fire nearby' },
  0x0502: { pl: 'Zakaz wstępu do lasu', uk: 'Заборона входу до лісу', en: 'Forest closed to the public' },
  0x0601: { pl: 'Skażenie powietrza', uk: 'Забруднення повітря', en: 'Air contamination' },
  0x0602: { pl: 'Zagrożenie chemiczne', uk: 'Хімічна загроза', en: 'Chemical hazard' },
  0x0603: { pl: 'Zagrożenie radiacyjne', uk: 'Радіаційна загроза', en: 'Radiation hazard' },
  0x0701: { pl: 'Silny wiatr / burza', uk: 'Сильний вітер / гроза', en: 'Strong wind / storm' },
  0x0702: { pl: 'Silny mróz', uk: 'Сильний мороз', en: 'Severe frost' },
  0x0703: { pl: 'Upał', uk: 'Спека', en: 'Heatwave' },
  0x0801: { pl: 'Brak prądu', uk: 'Немає електроенергії', en: 'Power outage' },
  0x0802: { pl: 'Woda niezdatna do picia', uk: 'Вода непридатна для пиття', en: 'Water not safe to drink' },
  0x0803: {
    pl: 'Przegotuj wodę przed piciem',
    uk: 'Перед вживанням закип’ятіть воду',
    en: 'Boil water before drinking',
  },
  0x0804: { pl: 'Brak sieci komórkowej', uk: 'Немає мобільного зв’язку', en: 'No mobile network' },
  0x0805: {
    pl: 'Nie używaj agregatów w zamkniętych pomieszczeniach',
    uk: 'Не використовуйте генератори в закритих приміщеннях',
    en: 'Do not use generators indoors',
  },
  0x0901: {
    pl: 'Szpital przyjmuje tylko nagłe przypadki',
    uk: 'Лікарня приймає лише невідкладні випадки',
    en: 'Hospital accepts emergencies only',
  },
  0x0a01: { pl: 'Alarm powietrzny', uk: 'Повітряна тривога', en: 'Air raid alert' },
  0x0a02: { pl: 'Droga zamknięta', uk: 'Дорогу перекрито', en: 'Road closed' },
};

const unknownAlert: Record<Language, string> = {
  pl: 'Nieznany komunikat, zaktualizuj aplikację',
  uk: 'Невідоме повідомлення, оновіть застосунок',
  en: 'Unknown message, update the app',
};

export function alertText(code: number, language: Language): string {
  return alertTexts[code]?.[language] ?? unknownAlert[language];
}

export type AlertTone = 'danger' | 'warning' | 'stayHome' | 'neutral';
export type AlertTopic = { name: Record<Language, string>; tone: AlertTone };

// Same grouping as the console (apps/encoder domain/alerts.ts). UI-only: SPEC says the high byte means nothing to the protocol.
const topics: Record<number, AlertTopic> = {
  0x01: { name: { pl: 'Ogólne', uk: 'Загальні', en: 'General' }, tone: 'neutral' },
  0x02: { name: { pl: 'Zostań w ukryciu', uk: 'Залишайтеся в укритті', en: 'Shelter in place' }, tone: 'stayHome' },
  0x03: { name: { pl: 'Ewakuacja', uk: 'Евакуація', en: 'Evacuation' }, tone: 'danger' },
  0x04: { name: { pl: 'Powódź', uk: 'Повінь', en: 'Flood' }, tone: 'warning' },
  0x05: { name: { pl: 'Pożar', uk: 'Пожежа', en: 'Fire' }, tone: 'warning' },
  0x06: { name: { pl: 'Skażenie', uk: 'Забруднення', en: 'Contamination' }, tone: 'danger' },
  0x07: { name: { pl: 'Pogoda', uk: 'Погода', en: 'Weather' }, tone: 'warning' },
  0x08: { name: { pl: 'Prąd, woda, łączność', uk: 'Світло, вода, зв’язок', en: 'Power, water, network' }, tone: 'neutral' },
  0x09: { name: { pl: 'Szpitale', uk: 'Лікарні', en: 'Hospitals' }, tone: 'neutral' },
  0x0a: { name: { pl: 'Inne', uk: 'Інше', en: 'Other' }, tone: 'neutral' },
};
const codeTopics: Record<number, AlertTopic> = {
  0x0a01: { name: { pl: 'Alarm', uk: 'Тривога', en: 'Alert' }, tone: 'danger' },
};

export function alertTopic(code: number): AlertTopic | undefined {
  if (!(code in alertTexts)) return undefined;
  return codeTopics[code] ?? topics[code >> 8];
}
