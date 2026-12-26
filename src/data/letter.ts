export interface LetterContent {
  date: string;
  fromName: string;
  fromLocation: string;
  toName: string;
  toLocation: string;
  ref: string;
  subject: string;
  salutation: string;
  /** '~' leaves a wider gap between sections; a leading '> ' sets a quotation in from both margins */
  paragraphs: string[];
  closing: string;
  signature: string;
  position: string;
  postscript: string;
  audioSrc: string;
}

/** The tag on the bouquet that appears on the table while she is reading. */
export const FLOWER_TAG = {
  front: 'for Abbie',
  lines: ['Roses from Kenya, and gum leaves', 'so New South Wales does not', 'feel left out. No occasion.', 'You should just have flowers.'],
  from: 'Farid',
};

/** Farid's reply to Abbie's letter of 24/12/2026. The sheets in the lounge are laid out from this text. */
export const FARID_LETTER: LetterContent = {
  date: '26th December 2026',
  fromName: 'Farid Nahadi',
  fromLocation: 'Mombasa',
  toName: 'Abbie',
  toLocation: 'Toronto, Newcastle, NSW',
  ref: 'Plot Twists',
  subject: 'On plot twists, marine insurance, and a soft life',
  salutation: 'Abbie, my dearest,',
  paragraphs: [
    'I am in receipt of your unsolicited end-of-year correspondence, and I have never been so glad of something I did not ask for. You opened by warning me about your longstanding tradition of being unnecessarily affectionate. I have looked into this tradition. I find it completely necessary. Please continue.',
    'You called me a lovely little plot twist. Abbie, I build models. Every model has a small term at the end for whatever it failed to see coming, and statisticians, who are not romantic people, call it the error. This year that term was you. I would like to apply to have it renamed.',
    'On the matter of my crimes. You say you were personally victimized by mathematics, and that a woman cannot grieve in peace without having her heartbreak subjected to quantitative analysis. Aki, pole sana. The defendant admits everything. But let me say the serious part once. You were allowed to mourn the forecast. A future can be missed even if it never got as far as happening. The numbers were never there to tell you that you felt too much. They were just me, trying to stand near it with the only tools I had on me.',
    '~',
    'Now let me be serious for longer than one paragraph, because you were, and you deserve it back.',
    'Whenever I talk to you, you are actually interested in what I have to say. You ask a question, and then you wait for the answer, and then you ask another one that is built out of what I just told you. Not many of my friends engage me at that level. I really love that about you.',
    'I have been reading your pages, so I know how closely you notice it when somebody listens properly. You write it down like a person who has spotted a rare bird. I would like to point out, in case nobody has, that you are the bird.',
    'And it is easy. It is hard work to hold a conversation with so many people, and with you it just flows. We can be very intelligent for an hour and then become two people you would not trust with a kettle. You said we have temporarily misplaced our frontal lobes. I have stopped looking for mine. I assume it is with yours, and that they are happy.',
    'Then there are the jokes you send me. I have decided that a joke is the shortest letter there is. It says: I saw this, and I thought of you. Nobody ever writes that part down. We just press send. So I am writing it down for both of us. I know what they say. Keep sending them.',
    '~',
    'You were very generous about my voice, and then you worried that my ego would become a third participant in this friendship. It is too late. It has a chair. It has opinions. It has asked me to get the words “inconveniently beautiful” from you in writing, and I have had to explain that we already have them.',
    'But you did say you would listen to me read the terms and conditions of a marine insurance policy, and you said it to a marine engineer, so I went and found you one. This is the old Lloyd’s policy, the one ships sailed under for about two hundred years:',
    '> “Touching the adventures and perils which we the assurers are contented to bear and do take upon us in this voyage: they are of the seas, men of war, fire, enemies, pirates, rovers, thieves…”',
    'It goes on like that for some time, until it gets tired and simply says, “and of all other perils, losses, and misfortunes.”',
    'Pirates, rovers, thieves. Whoever wrote that had clearly been dating.',
    'But look at the words before the list. Contented to bear. Somebody sat down, thought of everything that could go wrong out there, wrote it all out by name, and then signed underneath. I cannot think of a better description of a friend. So consider yourself covered: for the bad days, the slow weeks, the price of flights, the chapter that will not come right, and all other perils, losses and misfortunes, in 2027 and after. There is nothing to pay, and you do not have to be brave before you call.',
    '~',
    'There was one part of your letter I could not make a joke about, and I did look for one. You hoped I would get to experience being loved without having to do anything particularly impressive.',
    'I know how to be useful, Abbie. Show me something that is broken and I know exactly where to stand. Being welcome in the room when nothing is broken is newer to me, and you have been showing me what it is like without ever making a lesson of it. You are kind to me. You are so nice to me that I am reminded love is a thing that can happen to me too. And you have never, not once, made me feel any type of way about it. I do not think you knew that. So now you know. Asante.',
    'You also said I deserve a soft life too. I noticed the “too”. I hope it means you have kept some for yourself. The world will survive a few hours without me, as you say. I promise you it will survive a few without you as well.',
    '~',
    'Since we are handing out compliments, please stand still for yours. You are caring. You are genuine. When you do something for a person, you do it on purpose. And you are smart, Abbie, extremely smart, the kind of smart that can hold an idea and tease it at the same time. I believed you could write before. Now I have seen you make washing one plate feel like coming home, and I would like to be kept informed about every chapter from here on. I am also aware of what happens to people who promise you feedback and do not deliver. They go in the acknowledgements. I am choosing my words carefully.',
    'If you ever wonder what I call this, I would rather tell you than leave you to work it out from my punctuation. It is a deep friendship. That part I am sure of. There is also something in it that does not have a name yet, and I am not going to give it one just to look organized. I will not promise you more than I know. But I know I am very happy I met you. I know it is a place where I can think, and laugh, and flirt a little, and be nobody impressive. And I know I want it to grow, through all those seasons you wrote about, into whatever it honestly turns out to be.',
    'You said you hope we get to witness each other become the people we are working and praying to become. I would like that very much. Front row, if there is still space.',
    '~',
    'As for your heart. When you do come round to it, and only when you do, I hope you are met by somebody who worships you. I know that worship is reserved for God, so he may keep it to a respectful level in public. I hope he chooses you on the Saturday, when you are dressed for it, and again on the Tuesday, when you are not. I hope you never have to ask him twice where you stand. And should he require a quantitative review, you know who to call. My services are also comprehensive.',
    'You prayed for me, so let me do the same for you. May God keep you, and keep your people well on both sides of the ocean. May your house be loud with gospel on Sunday morning and quiet whenever you need it quiet. May the money come, and this time may it stay for supper. May your book find every person it was written for. May your passport be heavily stamped, preferably in this direction. And on some ordinary morning in 2027, with nothing finished and nobody watching, may you notice that you are happy, and that you did not have to earn it.',
    '~',
    'About that cup of Kenyan tea. You said we might have to book an entire venue. I took you at your word, and you are sitting in it. Nobody here is going to ask us to vacate the premises. The real cup is still owed, and it is one debt I am looking forward to paying.',
    '2027 gets to you eight hours before it gets to me. This is what comes of having a friend who lives in the future. When it arrives, have a look around and send word. I have agreed to be shamelessly, optimistically delusional about it, but I would still like a report.',
    'And your closing argument, that we were never delusional, only operating with a level of foresight that exceeded the available data? I have checked the working. It holds.',
  ],
  closing: 'With an amount of affection that I have checked twice and find entirely reasonable,',
  signature: 'Farid Nahadi',
  position: 'Your ‘Close’ Friend',
  postscript:
    'P.S. Agreed on the research paper and the additional chapter. If I ever turn up in yours, I ask only that the voice be described accurately. You already have the adjective.',
  audioSrc: import.meta.env.BASE_URL + 'audio/letter-reading.mp3',
};
