import type { PointStatus } from '@fala/protocol';
import type { PointKind } from './points';

export type Language = 'pl' | 'uk' | 'en';

export type Strings = {
  offline: string;
  received: string;
  languageSwitch: string;
  tabs: { map: string; messages: string; history: string };
  tabUnreadA11y: string;
  tabActiveA11y: (count: number) => string;
  verified: string;
  verifiedA11y: string;
  drill: string;
  drillA11y: string;
  regionValidity: (issuedAt: string, validUntil: string) => string;
  noActiveAlerts: string;
  unverifiedTitle: string;
  unverifiedDescription: string;
  hide: string;
  messagesTitle: string;
  messagesEmpty: string;
  activeHeading: string;
  historyTitle: string;
  historyEmpty: string;
  endedHeading: string;
  historyMeta: (issuedAt: string, reason: 'replaced' | 'expired', endedAt: string) => string;
  noEndedAlerts: string;
  pointCount: (count: number, sender: string) => string;
  listen: string;
  listening: string;
  stop: string;
  listenA11y: string;
  stopA11y: string;
  micDeniedTitle: string;
  micDeniedDescription: string;
  micErrorTitle: string;
  micErrorDescription: string;
  openSettings: string;
  close: string;
  status: string;
  distance: string;
  sender: string;
  noGps: string;
  navigate: string;
  noMapTitle: string;
  noMapDescription: string;
  walking: (distance: string, minutes: number) => string;
  decimalSeparator: string;
  allDay: string;
  pointKinds: Record<PointKind, string>;
  pointStatuses: Record<PointStatus, string>;
};

export const strings: Record<Language, Strings> = {
  pl: {
    offline: 'Bez sieci',
    received: 'Odebrano',
    languageSwitch: 'Język',
    tabs: { map: 'Mapa', messages: 'Komunikaty', history: 'Historia' },
    tabUnreadA11y: 'nowe',
    tabActiveA11y: (count) => `aktywne: ${count}`,
    verified: '✓ Zweryfikowano',
    verifiedA11y: 'Podpis nadawcy zweryfikowany',
    drill: 'ĆWICZENIA',
    drillA11y: 'Ćwiczenia, to nie jest prawdziwy komunikat',
    regionValidity: (issuedAt, validUntil) => `stan na ${issuedAt}, ważny do ${validUntil}`,
    noActiveAlerts: 'Brak aktywnych alertów w rejonie',
    unverifiedTitle: 'Odebrano niezweryfikowany komunikat',
    unverifiedDescription: 'Nie udało się potwierdzić nadawcy. Treść nie jest pokazywana.',
    hide: 'Ukryj',
    messagesTitle: 'Komunikaty',
    messagesEmpty: 'Tu pojawią się aktywne polecenia i alerty po odebraniu sygnału. Naciśnij Nasłuchuj na mapie.',
    activeHeading: 'Aktywne',
    historyTitle: 'Historia',
    historyEmpty: 'Tu pojawią się zakończone alerty i wygasłe stany rejonów.',
    endedHeading: 'Zakończone',
    historyMeta: (issuedAt, reason, endedAt) =>
      `Stan na ${issuedAt}, ${reason === 'replaced' ? 'zastąpiony nowszym' : 'wygasł'} o ${endedAt}`,
    noEndedAlerts: 'Żaden alert się nie zakończył',
    pointCount: (count, sender) => `Punkty: ${count}, ${sender}`,
    listen: 'Nasłuchuj',
    listening: 'Słucham',
    stop: 'Stop',
    listenA11y: 'Nasłuchuj komunikatów przez mikrofon',
    stopA11y: 'Zatrzymaj nasłuchiwanie',
    micDeniedTitle: 'Brak dostępu do mikrofonu',
    micDeniedDescription:
      'Fala słucha komunikatów przez mikrofon. Włącz go w Ustawieniach: Fala › Mikrofon, a potem wróć i naciśnij Nasłuchuj.',
    micErrorTitle: 'Nie udało się włączyć mikrofonu',
    micErrorDescription:
      'Mikrofon może być zajęty przez inną aplikację, na przykład rozmowę. Zakończ ją i spróbuj ponownie.',
    openSettings: 'Otwórz Ustawienia',
    close: 'Zamknij',
    status: 'Status',
    distance: 'Odległość',
    sender: 'Nadawca',
    noGps: 'brak pozycji GPS',
    navigate: 'Prowadź',
    noMapTitle: 'Brak mapy',
    noMapDescription: 'Nie udało się wczytać mapy zapisanej w aplikacji.',
    walking: (distance, minutes) => `${distance}, ${minutes} min pieszo`,
    decimalSeparator: ',',
    allDay: 'całą dobę',
    pointKinds: {
      water: 'Woda',
      generator: 'Agregat',
      charging: 'Ładowanie telefonów',
      pharmacy: 'Apteka',
      shelter: 'Schron',
      fuel: 'Paliwo',
      food: 'Jedzenie',
      medical: 'Punkt medyczny',
      assembly: 'Punkt zbiórki',
      other: 'Inny',
    },
    pointStatuses: { open: 'Czynny', limited: 'Ograniczony', empty: 'Brak', closed: 'Zamknięty' },
  },
  uk: {
    offline: 'Без мережі',
    received: 'Отримано',
    languageSwitch: 'Мова',
    tabs: { map: 'Мапа', messages: 'Повідомлення', history: 'Історія' },
    tabUnreadA11y: 'нові',
    tabActiveA11y: (count) => `активні: ${count}`,
    verified: '✓ Перевірено',
    verifiedA11y: 'Підпис відправника перевірено',
    drill: 'НАВЧАННЯ',
    drillA11y: 'Навчання, це не справжнє повідомлення',
    regionValidity: (issuedAt, validUntil) => `стан на ${issuedAt}, дійсний до ${validUntil}`,
    noActiveAlerts: 'У районі немає активних сповіщень',
    unverifiedTitle: 'Отримано неперевірене повідомлення',
    unverifiedDescription: 'Не вдалося підтвердити відправника. Вміст не показано.',
    hide: 'Сховати',
    messagesTitle: 'Повідомлення',
    messagesEmpty: 'Тут з’являться активні вказівки та сповіщення після отримання сигналу. Натисніть «Слухати» на мапі.',
    activeHeading: 'Активні',
    historyTitle: 'Історія',
    historyEmpty: 'Тут з’являться завершені сповіщення та застарілі стани районів.',
    endedHeading: 'Завершені',
    historyMeta: (issuedAt, reason, endedAt) =>
      `Стан на ${issuedAt}, ${reason === 'replaced' ? 'замінено новішим' : 'термін дії минув'} о ${endedAt}`,
    noEndedAlerts: 'Жодне сповіщення не завершилося',
    pointCount: (count, sender) => `Пункти: ${count}, ${sender}`,
    listen: 'Слухати',
    listening: 'Слухаю',
    stop: 'Стоп',
    listenA11y: 'Слухати повідомлення через мікрофон',
    stopA11y: 'Зупинити прослуховування',
    micDeniedTitle: 'Немає доступу до мікрофона',
    micDeniedDescription:
      'Fala слухає повідомлення через мікрофон. Увімкніть його в Параметрах: Fala › Мікрофон, потім поверніться й натисніть «Слухати».',
    micErrorTitle: 'Не вдалося увімкнути мікрофон',
    micErrorDescription:
      'Мікрофон може бути зайнятий іншим застосунком, наприклад розмовою. Завершіть її та спробуйте ще раз.',
    openSettings: 'Відкрити Параметри',
    close: 'Закрити',
    status: 'Статус',
    distance: 'Відстань',
    sender: 'Відправник',
    noGps: 'немає GPS-позиції',
    navigate: 'Маршрут',
    noMapTitle: 'Немає мапи',
    noMapDescription: 'Не вдалося завантажити мапу, збережену в застосунку.',
    walking: (distance, minutes) => `${distance}, ${minutes} хв пішки`,
    decimalSeparator: ',',
    allDay: 'цілодобово',
    pointKinds: {
      water: 'Вода',
      generator: 'Генератор',
      charging: 'Зарядка телефонів',
      pharmacy: 'Аптека',
      shelter: 'Укриття',
      fuel: 'Пальне',
      food: 'Їжа',
      medical: 'Медичний пункт',
      assembly: 'Пункт збору',
      other: 'Інше',
    },
    pointStatuses: { open: 'Працює', limited: 'Обмежено', empty: 'Немає', closed: 'Зачинено' },
  },
  en: {
    offline: 'Offline',
    received: 'Received',
    languageSwitch: 'Language',
    tabs: { map: 'Map', messages: 'Messages', history: 'History' },
    tabUnreadA11y: 'new',
    tabActiveA11y: (count) => `active: ${count}`,
    verified: '✓ Verified',
    verifiedA11y: 'Sender’s signature verified',
    drill: 'DRILL',
    drillA11y: 'Drill, not a real message',
    regionValidity: (issuedAt, validUntil) => `as of ${issuedAt}, valid until ${validUntil}`,
    noActiveAlerts: 'No active alerts in this area',
    unverifiedTitle: 'Unverified message received',
    unverifiedDescription: 'The sender could not be confirmed. The content is not shown.',
    hide: 'Hide',
    messagesTitle: 'Messages',
    messagesEmpty: 'Active instructions and alerts will appear here once a signal is received. Tap Listen on the map.',
    activeHeading: 'Active',
    historyTitle: 'History',
    historyEmpty: 'Ended alerts and expired area updates will appear here.',
    endedHeading: 'Ended',
    historyMeta: (issuedAt, reason, endedAt) =>
      `As of ${issuedAt}, ${reason === 'replaced' ? 'replaced by a newer one' : 'expired'} at ${endedAt}`,
    noEndedAlerts: 'No alerts ended',
    pointCount: (count, sender) => `Points: ${count}, ${sender}`,
    listen: 'Listen',
    listening: 'Listening',
    stop: 'Stop',
    listenA11y: 'Listen for messages through the microphone',
    stopA11y: 'Stop listening',
    micDeniedTitle: 'No microphone access',
    micDeniedDescription:
      'Fala listens for messages through the microphone. Turn it on in Settings: Fala › Microphone, then come back and tap Listen.',
    micErrorTitle: 'Could not turn on the microphone',
    micErrorDescription: 'Another app, such as a call, may be using the microphone. End it and try again.',
    openSettings: 'Open Settings',
    close: 'Close',
    status: 'Status',
    distance: 'Distance',
    sender: 'Sender',
    noGps: 'no GPS position',
    navigate: 'Directions',
    noMapTitle: 'No map',
    noMapDescription: 'Could not load the map stored in the app.',
    walking: (distance, minutes) => `${distance}, ${minutes} min walk`,
    decimalSeparator: '.',
    allDay: '24/7',
    pointKinds: {
      water: 'Water',
      generator: 'Generator',
      charging: 'Phone charging',
      pharmacy: 'Pharmacy',
      shelter: 'Shelter',
      fuel: 'Fuel',
      food: 'Food',
      medical: 'Medical point',
      assembly: 'Assembly point',
      other: 'Other',
    },
    pointStatuses: { open: 'Open', limited: 'Limited', empty: 'None left', closed: 'Closed' },
  },
};
