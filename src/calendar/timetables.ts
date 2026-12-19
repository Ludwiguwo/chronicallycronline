import type { RegionCode } from '../../shared/types';

// Published wall times, Monday first. Each space separates days. A dash means no
// spawn and multiple letters mean simultaneous bosses. See SOURCES.md.
export const bosses: Record<string, string> = {
  Z: 'Kzarka', N: 'Nouver', K: 'Kutum', A: 'Karanda', O: 'Offin', Q: 'Quint',
  M: 'Muraka', G: 'Garmoth', V: 'Vell', P: 'Golden Pig King', S: 'Sangoon',
  B: 'Bulgasal', U: 'Uturi', R: 'Rawr-Rawr',
};

interface Timetable {
  zone: string;
  slots: Record<string, string>;
  utcRawr?: number;
  coverage?: string;
}

const asia: Timetable = {
  zone: 'Asia/Singapore',
  slots: {
    '00:00': '- - - V - - -',
    '01:30': 'AB NS OP KU NS - ZP',
    '11:00': 'ZU KP NB ZS KB AP NS',
    '14:00': 'G G G G G G G',
    '15:00': 'KP ZS AU NP AU KS KB',
    '16:00': '- - - - - - V',
    '17:00': 'R R R R R R R',
    '18:00': '- - - - - G -',
    '19:00': '- QM - - - QM -',
    '20:00': 'AS ZU KB ZS NP AB -',
    '20:15': '- - - - - - ZU',
    '23:15': 'G G G G G - G',
    '23:30': 'OU NB - AU OB - NP',
  },
};

const consoleCoverage = 'Partial console schedule. Garmoth, Vell and Rawr-Rawr times unconfirmed and excluded.';

export const timetables: Record<RegionCode, Timetable> = {
  eu: {
    zone: 'Europe/Berlin',
    utcRawr: 17,
    slots: {
      '00:15': 'KU AS ZP NU AP ZB NB',
      '02:00': 'AS - - ZP NB OU KP',
      '12:00': 'NS KB AS - KU NP ZU',
      '14:00': 'G G G G G G G',
      '16:00': 'KU NP OB AS ZB - V',
      '19:00': 'NP ZU V KB OS AS -',
      '19:15': '- - - - - - G',
      '22:15': 'ZB QM NU QM KP - AS',
      '23:15': 'G G G G G - G',
    },
  },
  na: {
    zone: 'America/Los_Angeles',
    utcRawr: 0,
    slots: {
      '00:00': 'ZP NS KP AB ZU NB OS',
      '10:00': 'NU KP NB ZS AB ZU KP',
      '12:00': 'G G G G G G G',
      '14:00': '- - - QM KS - V',
      '17:00': 'AS ZB V OU NP QM G',
      '20:15': 'KP NS AS KB ZU - AU',
      '21:15': 'G G G G G - G',
      '22:15': 'OB AU ZU NP AS KP NB',
    },
  },
  sea: asia,
  th: asia,
  kr: {
    zone: 'Asia/Seoul',
    slots: {
      '00:15': '- - - V - - G',
      '02:00': 'ZB NU OP AP KS KB NS',
      '11:00': 'NU KP - ZS AB AU KB',
      '14:00': 'G G G G G G G',
      '16:00': 'KP NS AS NB ZU ZP AU',
      '17:00': '- - - - - - V',
      '19:00': '- - QM - - QM -',
      '19:30': 'R R R R R R R',
      '20:00': 'AS ZB KB NU NP - ZS',
      '23:15': 'G G G G G - G',
      '23:30': 'OB AU ZU KP OS - NP',
    },
  },
  sa: {
    zone: 'America/Sao_Paulo',
    slots: {
      '02:00': 'ZB NU OP - AS KB NS',
      '11:00': 'NS KP NU ZS OB AU KB',
      '14:00': 'G G G G G G G',
      '16:00': 'KP NS AS NB ZU ZP AU',
      '17:00': '- - - - - - V',
      '17:30': '- - - - - - G',
      '19:00': '- - QM - V QM -',
      '19:30': 'R R R R R R R',
      '20:00': 'AU ZB KP AU KP - ZS',
      '23:15': 'G G G G G - G',
      '23:30': 'OB AU ZB KP NS - NP',
    },
  },
  ru: {
    zone: 'Europe/Moscow',
    slots: {
      '00:00': 'AU ZS KP - NS ZB G',
      '01:00': '- - - - - - ZB',
      '10:00': '- - - - - NU KP',
      '12:00': '- - NB - AP KP NS',
      '13:00': 'G G G G G G G',
      '14:00': 'NP - AU - KU QM -',
      '15:00': '- - - - - R R',
      '16:00': '- KP - NU - AS V',
      '18:00': 'KS AB OS ZB - KB -',
      '18:30': 'R R R R R - -',
      '19:00': 'ZB NU - AP ZB - AU',
      '22:15': 'G G G G G - G',
      '23:00': 'NP QM V ZS OU - OS',
    },
  },
  console_eu: {
    zone: 'Europe/Berlin',
    coverage: consoleCoverage,
    slots: {
      '00:00': 'NS ZU KB QMP AP OS -',
      '00:15': '- - - - - - NB',
      '01:00': '- KB NU ZU NS AB -',
      '09:00': 'ZB AU NP KP NS - -',
      '13:00': '- - - - - AU KB',
      '15:00': '- - - - - - OS',
      '16:00': '- - - - - QM AU',
      '17:00': 'O - - - - - -',
      '18:00': 'AS ZP KB ZB KP - ZP',
      '19:00': 'KP NS AS NU ZU - -',
    },
  },
  console_na: {
    zone: 'America/Los_Angeles',
    coverage: consoleCoverage,
    slots: {
      '07:00': 'ZB AU NP KP NS - -',
      '11:00': '- - - - - AU KB',
      '13:00': '- - - - - - O',
      '14:00': 'KP NS AU NU ZU - AU',
      '15:00': '- - - - - QM -',
      '16:00': 'O - - - - - -',
      '17:00': 'AS ZP KB NB KP S ZS',
      '21:00': 'ZU KB QMS AP OS - NP',
      '22:15': '- - - - - NB -',
      '23:00': 'KB NU ZP ZS AB - -',
    },
  },
};
