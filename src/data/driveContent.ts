export interface DialogueChoice {
  label: string;
  faridReply: string;
  subtext?: string;
}

export interface DialogueBeat {
  id: string;
  tag: string;
  prompt: string;
  choices: DialogueChoice[];
}

export const DIALOGUE_BEATS: DialogueBeat[] = [
  {
    id: 'delusion-check',
    tag: '01 · ON THE HIGHWAY',
    prompt:
      'Quick question before we even hit the bridge—tonight, are we being realistic about 2027, or shamelessly, optimistically delusional?',
    choices: [
      {
        label: 'Shamelessly delusional. Exceeding all available data.',
        faridReply:
          'Good. Because I already threw out the spreadsheets. Heavy passports, overflowing accounts, and zero tragedy left to write memoirs about.',
        subtext: 'Dashboard mode updated → FORESIGHT EXCEEDING DATA',
      },
      {
        label: 'A little realism? Just for intellectual accountability?',
        faridReply:
          'Denied. We suffered enough intellectual accountability in 2026. Tonight we let the frontal lobes take the night off.',
        subtext: 'Frontal lobe status → TEMPORARILY MISPLACED',
      },
    ],
  },
  {
    id: 'quant-analysis',
    tag: '02 · PASSING THE LIGHTS',
    prompt:
      'Be honest with me—did having your heartbreak subjected to quantitative analysis help, even 4%?',
    choices: [
      {
        label: 'I was personally victimized by mathematics, Farid.',
        faridReply:
          'Fair. In my defense, somebody had to tell you that you were mourning a forecast. Peer-reviewed friendship is a premium service.',
        subtext: 'Research paper status → CO-AUTHORED',
      },
      {
        label: 'Okay fine… maybe 4.2%. Only because of your voice.',
        faridReply:
          'Careful, you already warned me about letting my ego become a third passenger in this car. There is barely enough legroom.',
        subtext: 'Radio frequency → 98.4 FM UNLOCKED',
      },
    ],
  },
  {
    id: 'kenyan-tea',
    tag: '03 · APPROACHING THE VENUE',
    prompt:
      'Scale of one to getting politely asked to vacate the premises—how long are we lasting over that cup of Kenyan tea?',
    choices: [
      {
        label: 'At least six hours. Better book the whole venue.',
        faridReply:
          'Already handled. No closing time, two cups steaming on the table, and zero rush. Look up ahead—we’re almost there.',
        subtext: 'Destination ahead → ENTIRE VENUE RESERVED',
      },
      {
        label: 'Until sunrise, and still mid-sentence.',
        faridReply:
          'Wouldn’t expect anything less from us. Good thing I told them to keep the kettle on all night.',
        subtext: 'Destination ahead → ENTIRE VENUE RESERVED',
      },
    ],
  },
];

export interface DossierCard {
  id: string;
  eyebrow: string;
  title: string;
  accent: string;
  theme: 'thermal' | 'ripple' | 'holographic' | 'boarding';
  badge: string;
  stats?: { label: string; value: string; note: string }[];
  body?: string;
  footer: string;
}

export const DOSSIER_CARDS: DossierCard[] = [
  {
    id: 'quant-wrapped',
    eyebrow: '2026 WRAPPED · QUANTITATIVE REVIEW',
    title: 'An Unlikely Plot Twist.',
    accent: '#D8F85F',
    theme: 'thermal',
    badge: 'PEER-REVIEWED',
    stats: [
      { label: 'PLOT TWIST PROBABILITY', value: '0.003% → 100%', note: 'Mombasa ↔ Toronto, NSW' },
      { label: 'FORECASTS MOURNED', value: '1', note: 'Successfully audited by math' },
      { label: 'FRONTAL LOBE UPTIME', value: '11.4%', note: 'Suspiciously low, zero regrets' },
      { label: 'GREATFULNESS INDEX', value: '∞', note: '(spelled however you want)' },
    ],
    footer: 'SWIPE OR TAP NEXT CARD',
  },
  {
    id: 'voice-report',
    eyebrow: 'AUDIO TELEMETRY · 98.4 FM',
    title: 'Radio Hours Logged.',
    accent: '#A79EFF',
    theme: 'ripple',
    badge: 'AUDIO REACTIVE',
    body: 'Subject demonstrated remarkable strength of character remaining intellectually engaged through late-night voice calls. Marine Insurance Policy T&Cs reading officially cleared for broadcast.',
    stats: [
      { label: 'LISTENING ATTENTION', value: '100%', note: 'Even for underwriting clauses' },
      { label: 'EGO CONTAINMENT', value: 'CRITICAL', note: 'Third participant warning' },
    ],
    footer: 'TIP: TUNE THE CAR STEREO TO 98.4 FM',
  },
  {
    id: 'delusion-permit',
    eyebrow: '2027 CLEARANCE · OFFICIAL PASS',
    title: 'Shamelessly, Optimistically Delusional.',
    accent: '#FF8577',
    theme: 'holographic',
    badge: 'APPROVED FOR 2027',
    body: 'We were never delusional. We were simply operating with a level of foresight that exceeded the available data.',
    stats: [
      { label: 'SOFT LIFE ALLOCATION', value: 'UNLIMITED', note: 'No performance required' },
      { label: 'PASSPORT STAMPS', value: 'HEAVY', note: 'Bank accounts flourishing' },
    ],
    footer: 'ISSUED DEC 2026 · VALID ALL YEAR',
  },
  {
    id: 'boarding-pass',
    eyebrow: 'RESERVED TABLE · NO CLOSING TIME',
    title: 'MBA ⇄ TORONTO, NSW',
    accent: '#F5D07A',
    theme: 'boarding',
    badge: 'ENTIRE VENUE BOOKED',
    body: 'Admits two people with far too much to say. Includes unlimited Kenyan chai, unhurried conversation, and zero chance of being asked to vacate the premises.',
    stats: [
      { label: 'PASSENGERS', value: 'ABBIE & FARID', note: 'Window seats, rain optional' },
      { label: 'CLOSING TIME', value: 'NONE', note: 'Kettle stays on' },
    ],
    footer: 'PULL UP TO THE VENUE WHEN READY',
  },
];

export const HOLD_HANDS_LINES = [
  'The rain slows down.',
  'No forecasts. No rushing. Nowhere else to be.',
  'Just warm light on the dash, good music, and how glad I am that 2026 brought you here.',
];

export const WINDOW_NOTE = {
  route: 'TORONTO, NSW  →  MOMBASA',
  date: '24 · 12 · 2026',
  message: 'somehow you became my favorite plot twist too.',
};
