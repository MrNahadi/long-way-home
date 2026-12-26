export interface Track {
  id: string;
  title: string;
  artist: string;
  subtitle: string;
  src: string;
  accentHex: string;
  accentRgb: [number, number, number];
  durationLabel: string;
  /** evens out how loud each recording was mastered */
  gain: number;
  bpm: number;
  chords: number[][]; // Frequencies in Hz for lush procedural fallback
}

export const PLAYLIST: Track[] = [
  {
    id: 'christmas-in-toronto',
    title: 'Christmas in Toronto',
    artist: 'Mariah the Scientist',
    subtitle: 'Dec 24 · Toronto, NSW',
    src: import.meta.env.BASE_URL + 'audio/01-christmas-in-toronto.m4a',
    accentHex: '#e87c6e',
    accentRgb: [232, 124, 110],
    durationLabel: '3:58',
    gain: 0.55,
    bpm: 72,
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G6/7
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
  },
  {
    id: 'god-was-showing-off',
    title: 'God Was Showing Off',
    artist: 'Bruno Mars',
    subtitle: 'Aesthetically blessed, obviously',
    src: import.meta.env.BASE_URL + 'audio/02-god-was-showing-off.m4a',
    accentHex: '#f2b866',
    accentRgb: [242, 184, 102],
    durationLabel: '3:31',
    gain: 0.66,
    bpm: 86,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 329.63, 392.0], // G13
    ],
  },
  {
    id: 'adorn',
    title: 'Adorn',
    artist: 'Miguel',
    subtitle: 'Midnight velvet · Rain on glass',
    src: import.meta.env.BASE_URL + 'audio/03-adorn.m4a',
    accentHex: '#b388ff',
    accentRgb: [179, 136, 255],
    durationLabel: '3:39',
    gain: 0.55,
    bpm: 78,
    chords: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [261.63, 311.13, 392.0, 466.16], // Cm7
      [174.61, 220.0, 261.63, 311.13], // F7
    ],
  },
  {
    id: 'nothing',
    title: 'Nothing',
    artist: 'Bruno Major',
    subtitle: 'Quiet roads · Nowhere to rush',
    src: import.meta.env.BASE_URL + 'audio/04-nothing.m4a',
    accentHex: '#7cc6fe',
    accentRgb: [124, 198, 254],
    durationLabel: '2:45',
    gain: 0.68,
    bpm: 68,
    chords: [
      [207.65, 261.63, 311.13, 392.0], // Abmaj7
      [174.61, 207.65, 261.63, 311.13], // Fm7
      [233.08, 277.18, 349.23, 415.3], // Bbm7
      [155.56, 196.0, 233.08, 277.18], // Eb7
    ],
  },
  {
    id: 'grateful',
    title: 'Grateful',
    artist: 'dhruv',
    subtitle: 'Grateful (greatful?) for 2026',
    src: import.meta.env.BASE_URL + 'audio/05-grateful.m4a',
    accentHex: '#7be0b5',
    accentRgb: [123, 224, 181],
    durationLabel: '4:01',
    gain: 0.73,
    bpm: 75,
    chords: [
      [246.94, 311.13, 369.99, 466.16], // Bmaj7
      [207.65, 246.94, 311.13, 369.99], // G#m7
      [164.81, 207.65, 246.94, 311.13], // Emaj7
      [185.0, 233.08, 277.18, 329.63], // F#7
    ],
  },
];

export const SECRET_RADIO = {
  frequency: '98.4 FM',
  stationName: 'LATE NIGHT MOMBASA',
  showTitle: 'Marine Insurance Policy · Sec. 4.2',
  src: import.meta.env.BASE_URL + 'audio/radio-984.mp3',
  captionLines: [
    '“Pursuant to Section 4.2 of the Institute Cargo Clauses (A)...”',
    '“...all risks of physical loss or damage are covered, excluding romantic forecasts.”',
    '“Okay, fine—I couldn’t keep a straight face. Glad you’re in the car, Abbie.”',
  ],
};
