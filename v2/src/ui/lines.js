// What people say. Visitors come from everywhere.

export const LINES = {
  bump: [
    'Hé !', 'Oi!', 'My foot!', 'Attention !', 'Excuse YOU.', 'Doucement !', 'Vorsicht!', '¡Cuidado!', 'Ehi!',
    'Rude.', 'Rustig aan!', 'I was here first.', 'There is a line. Probably.', 'Mind the backpack!', 'Really?',
  ],
  yield: ['Oh, sorry!', 'Go ahead.', 'Allez-y.', 'Prego.', 'Bitte schön.', 'Of course.', 'Pase, pase.', 'So polite!'],
  chatter: [
    'Is that it?', "It's smaller than I thought.", "C'est tout ?", "She's looking at me.", 'No, at ME.',
    'I can only see phones.', 'Did you get it? Take another.', 'I liked the postcard better.',
    'Wait, there are other paintings?', 'Where is the bathroom?', '¿Es la auténtica?', 'We flew nine hours for this.',
    'Benjamin was right about the aura.', "I'm not looking at her. I'm looking at them looking.",
    'If it were a copy, would you know?', 'Sfumato. It means blurry.', 'The gift shop has a bigger one.',
    'We have four minutes. Then Venus.', 'No eyebrows. I never noticed.', 'Is she smiling? I think she stopped.',
    'I came to see it being seen.', 'Mooi hoor. Koffie?', 'Papa, je vois rien !', 'Hold my scarf.',
  ],
  guide: ['This way, please!', 'Follow the flag!', 'Stay together!', 'Two minutes, everybody!', 'Who is missing?'],
  flash: ['No flash!', 'Pas de flash !', 'No flash, please!'],
  you: ['Pardon !', 'Excusez-moi !', 'Pardon, pardon !', 'Coming through!'],
};

/** Deals lines without repeating one until all of them have been used. */
export function createDealer(lines) {
  const decks = {};
  return (kind) => {
    if (!decks[kind]?.length) decks[kind] = [...lines[kind]].sort(() => Math.random() - 0.5);
    return decks[kind].pop();
  };
}
