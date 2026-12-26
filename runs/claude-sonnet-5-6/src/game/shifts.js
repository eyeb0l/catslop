// The five shifts, the staff benefits, and the noise everything makes.

export const SHIFTS = [
  {
    name: 'Induction',
    memo: 'Welcome aboard. Nothing up high is safe from you now.',
    duration: 180,
    doors: [],
    vacuum: false,
    light: 0.75,
    tasks: [
      { id: 'knock', text: 'Knock 5 things off their perches', goal: 5 },
      { id: 'eye', text: 'Push one off while maintaining eye contact', goal: 1 },
      { id: 'box', text: 'Quality-check the delivery box', goal: 1 },
    ],
  },
  {
    name: 'Catering',
    memo: 'The kitchen is open. Health and safety has not been informed.',
    duration: 210,
    doors: ['kitchen'],
    vacuum: true,
    light: 0.85,
    tasks: [
      { id: 'ride', text: 'Ride the robot vacuum', goal: 1 },
      { id: 'fish', text: 'Liberate the sardine', goal: 1 },
      { id: 'glass', text: 'Smash 2 bits of kitchenware', goal: 2 },
      { id: 'summit', text: 'Conquer the top of the fridge', goal: 1 },
    ],
  },
  {
    name: 'I.T. Support',
    memo: 'Your human works from home. Time to help with that.',
    duration: 210,
    doors: ['kitchen', 'study'],
    vacuum: true,
    light: 0.93,
    tasks: [
      { id: 'email', text: 'Send an email (stroll on the laptop)', goal: 1 },
      { id: 'roll', text: 'Unroll the loo roll', goal: 1 },
      { id: 'plant', text: 'Redistribute the monstera', goal: 1 },
      { id: 'combo', text: 'Chain a ×4 combo', goal: 4 },
    ],
  },
  {
    name: 'Night Manager',
    memo: 'The bedroom. Tread carefully, or do not. You are management.',
    duration: 225,
    doors: ['kitchen', 'study', 'bedroom'],
    vacuum: true,
    light: 1,
    cucumber: true,
    tasks: [
      { id: 'gift', text: 'Leave the toy mouse on their pillow', goal: 1 },
      { id: 'knead', text: 'Knead your human', goal: 1 },
      { id: 'clock', text: 'Sort out that alarm clock', goal: 1 },
      { id: 'cucumber', text: 'Survive the night', goal: 1 },
    ],
  },
  {
    name: 'Breakfast',
    memo: 'It is 5:45. Your bowl is empty. This is an emergency.',
    duration: 0,
    doors: ['kitchen', 'study', 'bedroom'],
    vacuum: true,
    light: 1,
    finale: true,
    tasks: [
      { id: 'wake', text: 'Get your human out of bed. Any means.', goal: 1 },
      { id: 'eat', text: 'Eat breakfast', goal: 1 },
    ],
  },
];

export const OVERTIME = {
  name: 'Overtime',
  memo: 'No clock, no work order, no shame.',
  duration: 0,
  doors: ['kitchen', 'study', 'bedroom'],
  vacuum: true,
  light: 0.8,
  overtime: true,
  tasks: [],
};

export const UPGRADES = [
  { id: 'springs', name: 'Spring-loaded haunches', text: 'Leap a lot higher.', cost: 14 },
  { id: 'velvet', name: 'Velvet toe beans', text: 'Everything you do wakes them 35% less.', cost: 16 },
  { id: 'turbo', name: 'Espresso fur', text: 'Faster zoomies that last twice as long.', cost: 10 },
  { id: 'heavy', name: 'Heavy paw', text: 'Heavy things go over in one swat.', cost: 12 },
  { id: 'innocent', name: 'Enormous eyes', text: 'Forgiven once per shift when caught.', cost: 14 },
];

export const HATS = [
  { id: 'bowtie', name: 'Bow tie', text: 'For important meetings.', cost: 6 },
  { id: 'nightcap', name: 'Nightcap', text: 'Ironic, on a night shift.', cost: 8 },
  { id: 'party', name: 'Party hat', text: 'Every shift is a birthday.', cost: 8 },
  { id: 'shades', name: 'Sunglasses', text: 'Worn at night. Naturally.', cost: 12 },
  { id: 'crown', name: 'Tiny crown', text: 'Merely a formality.', cost: 24 },
];

/** How much each kind of racket disturbs the sleeper. */
export const NOISE = { glass: 20, ceramic: 18, metal: 16, alarm: 34, wood: 10, plastic: 7, paper: 3, soft: 2, squeak: 6 };

export const RATINGS = [
  [0, 'Needs improvement'],
  [400, 'Meets expectations'],
  [1100, 'Exceeds expectations'],
  [2200, 'Menace of the month'],
  [3800, 'Completely feral'],
];
