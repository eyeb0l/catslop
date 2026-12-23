// Words and numbers: who lives here, what they say, what things cost.
export const LINES = {
  intro: ['The power is out in Upper Crust.', 'Luckily, somebody has tied toast to your back.'],
};
// where: [T, s]; roof: stand on whatever is highest there
export const TOWNSFOLK = [
  { n: 'Pretzel', c: 'tuxedo', at: [0.034, 0.34], pose: 'sit', d: "Lights went out Tuesday. I've been sitting in the dark ever since. I was before, too, but now it isn't my decision.", l: "Oh good. Now I can see what I'm ignoring." },
  { n: 'Crouton', c: 'cream', at: [0.1, 0.7], pose: 'sit', kid: 1, d: 'Is that toast? Is that toast on your back? Can I have the toast? What about now?', l: "I'm going to be toast when I grow up." },
  { n: 'Captain Rusk', c: 'grey', at: [0.997, 0], xyz: [76.4, 0.05, -15], pose: 'loaf', d: "The ferry runs on a schedule. The schedule runs on electricity. I run on spite.", l: "Departures resume shortly. I won't be on one. This spot is warm." },
  { n: 'Farl', c: 'brown', at: [0.33, 0.6], pose: 'stand', d: "Mill's stopped. You'd think a windmill would run on wind. Aye. You'd think.", l: "Would you look at her go. Grand wee mill, that." },
  { n: 'Ciabatta', c: 'calico', at: [0.583, 0.66], pose: 'sit', d: "I fell in that pond once. We don't discuss the pond.", l: "It's lovely lit up. I still won't discuss it." },
  { n: 'Melba', c: 'siamese', at: [0.79, 0.36], pose: 'sit', d: "I came for strawberry jam and I can't tell which one's strawberry. I've opened eleven.", l: "It was the first one. It is always the first one." },
  { n: 'Brioche', c: 'cream', at: [0.965, 0.69], pose: 'loaf', fat: 1, d: 'I am not fat. I am enriched dough.', l: "Bounce on my awning all you like. I'm charging the awning." },
  { n: 'Nan Bread', c: 'grey', at: [1.13, 0.6], pose: 'sleep', d: "Mmf. Five more minutes. It's dark, so it's still five more minutes.", l: "Who turned that on? I was having a dream about a bigger windowsill." },
  { n: 'Pumpernickel', c: 'void', at: [1.375, 0.62], pose: 'sit', d: "I'm right here. No, here. You'll have to trust the eyes.", l: "Ah. Visibility. I'd grown used to being a rumour." },
  { n: 'Scone', c: 'cow', at: [1.56, 0.62], pose: 'groom', d: "Rhymes with 'gone', before you ask. So do the lights.", l: "Rhymes with 'on' now. I've changed my mind." },
  { n: 'Focaccia', c: 'brown', at: [1.83, 0.4], pose: 'stand', d: "Hot tip: jump, hold it, and then lose the argument. You come down fast and you leave faster.", l: "I saw you up there. Fourteen rotations. The judges wept." },
  { n: 'Old Sourdough', c: 'siamese', at: [2.1, 0.7], pose: 'loaf', d: "I was started in 1892. That clock's said ten to seven since before you had toast.", l: "It's moving. Oh, I don't care for that. That means it's been counting." },
  { n: 'Baguette', c: 'tuxedo', at: [2.36, 0.4], pose: 'sit', d: "They say if you wake the Toaster, it's morning. Imagine. Breakfast, on purpose.", l: "You can smell it warming up. Or that's you. Is that you?" },
  { n: 'Crumbs', c: 'calico', at: [2.72, 0.5], pose: 'sit', kid: 1, d: "The big toaster blinked at me. Nobody believes me. It BLINKED.", l: "IT'S BLINKING. TELL EVERYONE. TELL MY MUM." },
];
export const BAKER = { first: "Bap's Bakery. Bread's for wearing, not eating. What'll it be?", again: ["Crumbs only. I don't do credit. I don't do anything, really, I'm sitting down.", "You've a bit of butter on you. All of you.", "Mind the gulls. They tip terribly.", "Back again. I've not moved."] };

export const SHOP = [
  { id: 'butter', kind: 'up', name: 'More butter', desc: 'Hover for longer.', cost: [30, 70, 130], max: 3 },
  { id: 'crust', kind: 'up', name: 'Thicker slice', desc: 'Climb faster when you hover.', cost: [40, 100], max: 2 },
  { id: 'zoom', kind: 'up', name: 'Jam on the paws', desc: 'Zoomies get zoomier.', cost: [35, 90], max: 2 },
  { id: 'bell', kind: 'up', name: 'Louder bell', desc: 'Crumbs come to you.', cost: [25, 60], max: 2 },
  { id: 'sourdough', kind: 'bread', name: 'Sourdough', desc: 'Has opinions.', cost: [30] },
  { id: 'crumpet', kind: 'bread', name: 'Crumpet', desc: 'Holds more butter, spiritually.', cost: [40] },
  { id: 'waffle', kind: 'bread', name: 'Waffle', desc: 'Grid-connected.', cost: [55] },
  { id: 'bagel', kind: 'bread', name: 'Bagel', desc: 'Aerodynamic in the middle.', cost: [55] },
  { id: 'chef', kind: 'hat', name: "Chef's hat", desc: 'Yes, chef.', cost: [25] },
  { id: 'cosy', kind: 'hat', name: 'Tea cosy', desc: 'Keeps ideas warm.', cost: [35] },
  { id: 'egg', kind: 'hat', name: 'Egg cup', desc: 'Egg included.', cost: [45] },
  { id: 'cone', kind: 'hat', name: 'Traffic cone', desc: 'Found it.', cost: [60] },
  { id: 'crown', kind: 'hat', name: 'Upper crust crown', desc: 'You know who you are.', cost: [120] },
];

// Bagel runs: hoops as [T, s, height above the lane]. Each opens with its district.
export const RUNS = [
  { id: 0, name: 'Quay Dash', needs: 0, hoops: [[0.155, 0.5, 1.2], [0.18, 0.5, 1.2], [0.205, 0.5, 4.5], [0.232, 0.5, 6.2], [0.26, 0.5, 3], [0.287, 0.5, 1.2], [0.31, 0.5, 4]] },
  { id: 1, name: 'Rye Roundabout', needs: 1, hoops: [[0.34, 0.5, 1.2], [0.37, 0.5, 5], [0.4, 0.5, 6.5], [0.435, 0.42, 3], [0.47, 0.38, 1.2], [0.505, 0.5, 5], [0.54, 0.5, 7], [0.575, 0.5, 3], [0.61, 0.5, 1.2]] },
  { id: 2, name: 'Pie to Pie', needs: 2, hoops: [[1.0, 0.5, 1.2], [1.03, 0.5, 4], [1.07, 0.5, 6], [1.12, 0.74, 9], [1.16, 0.5, 6], [1.2, 0.5, 2], [1.24, 0.5, 1.2], [1.28, 0.5, 5], [1.32, 0.5, 7], [1.36, 0.5, 3]] },
  { id: 3, name: 'The Long Drop', needs: 4, hoops: [[2.24, 0.5, 1.2], [2.27, 0.5, 5], [2.3, 0.2, 8], [2.33, -0.35, 5], [1.37, 0.35, 8], [1.41, 0.0, 6], [1.44, -0.35, 2], [0.48, 0.45, 9], [0.51, 0.45, 5], [0.545, 0.45, 1.2]] },
];
