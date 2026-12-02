// Lesson text for every experiment: what it teaches, the safety card shown
// before it, and the three-question quiz shown after it.
// `answer` is the index of the correct option.

export const SCIENCES = [
  { id: 'chemistry', label: 'Chemistry', colour: '#e8459b' },
  { id: 'physics', label: 'Physics', colour: '#3c8dde' },
  { id: 'biology', label: 'Biology & Earth', colour: '#2fb37c' },
];

export const EXPERIMENTS = [
  {
    id: 'colour-change',
    science: 'chemistry',
    title: 'Colour-Changing Potion',
    summary: 'Use red cabbage juice to find out which liquids are acids and which are bases.',
    safety: [
      'In real life, ask a grown-up before using anything from the kitchen.',
      'Never taste or drink an experiment, even if it looks like juice.',
      'Wear goggles and wipe up spills straight away.',
    ],
    quiz: [
      { q: 'What colour did the cabbage juice turn with vinegar?', options: ['Pink', 'Green', 'Blue'], answer: 0, explain: 'Acids like vinegar turn cabbage juice pink.' },
      { q: 'Baking soda turned the juice green. What does that tell us?', options: ['It is an acid', 'It is a base', 'It is neutral'], answer: 1, explain: 'Bases turn cabbage juice green or blue.' },
      { q: 'Why did the cup with water stay purple?', options: ['Water is neutral', 'Water is an acid', 'We forgot to stir'], answer: 0, explain: 'Water is neither an acid nor a base, so the colour does not change.' },
    ],
  },
  {
    id: 'density-tower',
    science: 'chemistry',
    title: 'Rainbow Density Tower',
    summary: 'Stack four liquids and see why some float and some sink.',
    safety: [
      'In real life, pour slowly over a tray to catch drips.',
      'Never taste or drink an experiment.',
      'Small objects like beads and nuts are choking hazards. Keep them away from little children.',
    ],
    quiz: [
      { q: 'Which liquid always ended up at the bottom?', options: ['Cooking oil', 'Honey', 'Water'], answer: 1, explain: 'Honey is the densest, so it sinks below the others.' },
      { q: 'The cork floated on top. Why?', options: ['It is less dense than every liquid', 'It is heavier than honey', 'It is wet'], answer: 0, explain: 'Things float on any liquid that is denser than they are.' },
      { q: 'Did the order you poured the liquids change the tower?', options: ['Yes, a lot', 'No, they sorted themselves by density', 'Only for water'], answer: 1, explain: 'Each liquid finds its place by density, whatever order you pour.' },
    ],
  },
  {
    id: 'ramps',
    science: 'physics',
    title: 'Racing Ramps',
    summary: 'Change the slope of a ramp and time how fast a ball rolls down.',
    safety: [
      'In real life, roll balls on the floor or a low table so they cannot fall far.',
      'Keep the path clear so nobody trips over the ball.',
    ],
    quiz: [
      { q: 'At which angle did the ball reach the bottom fastest?', options: ['10°', '20°', '30°'], answer: 2, explain: 'The steepest ramp gave the shortest time.' },
      { q: 'What pulls the ball down the ramp?', options: ['Gravity', 'Magnetism', 'Wind'], answer: 0, explain: 'Gravity pulls everything towards the ground.' },
      { q: 'To make a fair test, what did we keep the same each time?', options: ['The angle', 'The ball and the ramp length', 'Nothing'], answer: 1, explain: 'We changed only the angle, so we know the angle caused the difference.' },
    ],
  },
  {
    id: 'magnets',
    science: 'physics',
    title: 'Magnet Detective',
    summary: 'Test six everyday objects to discover which ones a magnet attracts.',
    safety: [
      'In real life, keep magnets away from phones, tablets and bank cards.',
      'Never put small magnets in your mouth. Swallowing two can be very dangerous.',
    ],
    quiz: [
      { q: 'Which object stuck to the magnet?', options: ['Rubber eraser', 'Iron nail', 'Copper wire'], answer: 1, explain: 'Iron is attracted to magnets.' },
      { q: 'Is every metal magnetic?', options: ['Yes, all metals', 'No, only some, like iron and steel', 'Only shiny ones'], answer: 1, explain: 'Aluminium and copper are metals, but magnets do not pull them.' },
      { q: 'A paper clip sticks to a magnet. What is it made of?', options: ['Steel', 'Plastic', 'Aluminium'], answer: 0, explain: 'Steel is mostly iron, so it is magnetic.' },
    ],
  },
  {
    id: 'plant-growth',
    science: 'biology',
    title: 'Sprout Detective',
    summary: 'Grow three bean plants for a week and find out what plants need.',
    safety: [
      'In real life, wash your hands after touching soil.',
      'Do not eat seeds or plants from an experiment.',
    ],
    quiz: [
      { q: 'Which pot grew strong and green?', options: ['Pot A, with light and water', 'Pot B, in the dark', 'Pot C, with no water'], answer: 0, explain: 'Plants need both light and water to grow well.' },
      { q: 'The plant in the dark grew tall but pale. Why?', options: ['It was too hot', 'It was stretching to find light', 'It had too much water'], answer: 1, explain: 'Without light a plant cannot make food, so it stretches upward looking for light.' },
      { q: 'What happened to the plant with no water?', options: ['It grew the tallest', 'It wilted', 'It turned blue'], answer: 1, explain: 'Without water, plants droop and stop growing.' },
    ],
  },
  {
    id: 'water-cycle',
    science: 'biology',
    title: 'Journey of a Raindrop',
    summary: 'Follow water from the sea to the sky and back again.',
    safety: [
      'In real life, never touch a hot kettle or pan to watch steam. Ask a grown-up to show you.',
      'Stay indoors during thunderstorms.',
    ],
    quiz: [
      { q: 'What makes water evaporate from the sea?', options: ['The sun’s heat', 'The moon', 'Fish swimming'], answer: 0, explain: 'Heat from the sun turns liquid water into vapour.' },
      { q: 'What is it called when vapour cools and forms a cloud?', options: ['Collection', 'Condensation', 'Evaporation'], answer: 1, explain: 'Condensation is gas turning back into liquid drops.' },
      { q: 'Rain, snow and hail are all kinds of…', options: ['Precipitation', 'Condensation', 'Evaporation'], answer: 0, explain: 'Precipitation is any water that falls from clouds.' },
    ],
  },
];

export const byId = Object.fromEntries(EXPERIMENTS.map((e) => [e.id, e]));
