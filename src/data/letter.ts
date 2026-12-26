export interface LetterContent {
  date: string;
  fromName: string;
  fromLocation: string;
  toName: string;
  toLocation: string;
  salutation: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  postscript: string;
  audioSrc: string;
}

/**
 * Placeholder letter structure — ready to be replaced seamlessly once
 * Farid & we craft the full, deeply personal reply letter together.
 */
export const FARID_LETTER: LetterContent = {
  date: '26/12/2026',
  fromName: 'Farid Nahadi',
  fromLocation: 'Mombasa, Kenya',
  toName: 'Abbie Mathea',
  toLocation: 'Toronto, Newcastle, NSW',
  salutation: 'Abbie, my dearest,',
  paragraphs: [
    'This space is held for your full letter—crafted together to match (and exceed) the warmth, wit, and depth of hers.',
    'Once we write your final letter and you record your voice reading it aloud, drop your recording into public/audio/letter-reading.mp3. She will be able to break the wax seal right here at the table, pour through every word beside two steaming cups of Kenyan chai, and press play to hear your voice read it to her over soft rain.',
    'Every detail of the stationery—the coral poppies, lavender sprigs, warm linen paper, and generous editorial rhythm—is already set up to hold as many pages as your letter takes.',
  ],
  closing: 'With all the warmth this side of the Indian Ocean,',
  signature: 'Farid',
  postscript:
    'P.S. The venue is booked all night, the chai is still hot, and 2027 has no idea what is coming.',
  audioSrc: import.meta.env.BASE_URL + 'audio/letter-reading.mp3',
};
