// Four groups of sixteenths per bar. A dash holds the previous note and a dot is a rest.
const pitchClass = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const chords = {
  Em: [40, 43, 47, 50], C: [36, 40, 43, 47], G: [43, 47, 50, 54],
  D: [38, 42, 45, 49], Am: [45, 48, 52, 55], B7: [35, 39, 42, 45],
  D7: [38, 42, 45, 48], F: [41, 45, 48, 52], E7: [40, 44, 47, 50],
  Dm: [38, 41, 45, 48], Bb: [34, 38, 41, 45], Gm: [43, 46, 50, 53], A7: [45, 49, 52, 55]
};

function melody(row) {
  let held;
  return row.split(/\s+/).map(cell => {
    if (cell === "-") { held.length++; return null; }
    if (cell === ".") { held = null; return null; }
    const octave = Number(cell.at(-1)) + 1;
    held = { pitch: 12 * octave + pitchClass.indexOf(cell.slice(0, -1)), length: 1 };
    return held;
  });
}

function track({ name, bpm, duty, swing, bass, kick, arp, phrases, form }) {
  const lines = phrases.map(melody);
  return {
    name, bpm, duty, swing, arp,
    bass: bass.replaceAll(" ", ""), kick: kick.replaceAll(" ", ""),
    bars: form.map(([chord, phrase]) => ({ chord: chords[chord], lead: lines[phrase] }))
  };
}

export const TRACKS = [
  // Harbor Row. A clipped three-note pickup and its long, descending answer.
  track({
    name: "Exact Change", bpm: 136, duty: .25, swing: 0,
    bass: "0..0 ..2. 4.0. 2...", kick: "x... ..x. x..x ....", arp: [0, 2, 1, 3],
    phrases: [
      "E5 - . B4  D5 - E5 .  . G5 - -  F#5 E5 - .",
      "E5 - . G4  B4 - C5 .  . G5 - E5  D5 - . B4",
      "F#5 - A5 -  . F#5 - D5  E5 - - .  D5 . A4 B4",
      ". E5 G5 -  B5 - - G5  . E5 - -  D5 . C5 .",
      "A4 - C5 E5  . G5 - E5  . C5 - A4  B4 - C5 .",
      "D#5 - . F#5  A5 - F#5 .  D#5 - - .  B4 . A4 .",
      "F#4 . B4 -  D#5 . F#5 .  A5 - - -  . G5 F#5 D#5",
      "B5 - - .  G5 - E5 .  F#5 E5 - B4  . D5 - E5",
      "D5 - G5 .  B5 - - -  A5 G5 - .  D5 - B4 .",
      "A5 - F#5 .  D5 . E5 F#5  A5 - - -  G5 . F#5 .",
      "F#5 . D#5 B4  . A4 - F#4  B4 - - .  . B4 D#5 F#5"
    ],
    form: [["Em",0],["C",1],["Em",0],["D",2],["C",3],["Am",4],["B7",5],["B7",6],
           ["Em",7],["G",8],["Em",7],["D",9],["C",3],["Am",4],["B7",5],["B7",10]]
  }),
  // Neon Market. Offbeat stabs and a swung response over a four-on-the-floor kick.
  track({
    name: "Express Lane", bpm: 142, duty: .50, swing: .14,
    bass: "0..4 ..0. .12. 4.2.", kick: "x... x... x... x...", arp: [1, 0, 3, 2],
    phrases: [
      ". A4 C5 .  E5 - . G5  . E5 - C5  . B4 C5 E5",
      ". A4 C5 .  F5 - . A5  . G5 - E5  F5 - - .",
      ". C5 E5 .  G5 - - E5  . D5 E5 G5  . E5 - .",
      "B4 - . G#4  B4 D5 . E5  . G#5 - .  E5 . D5 B4",
      "A5 - - E5  . G5 - .  E5 C5 . .  G4 A4 C5 .",
      "F#5 - . A5  . F#5 D5 .  C5 - - D5  . A4 C5 D5",
      "E5 - . B4  . D5 G#5 -  B5 - - .  . A5 G#5 E5",
      ". E5 - A5  C6 - . A5  . G5 E5 .  C5 E5 - .",
      ". C5 - G5  B5 - . G5  . E5 G5 -  . D5 E5 .",
      "F5 - A5 .  . C6 - A5  G5 . F5 E5  . C5 - .",
      "G#5 - E5 .  B4 . G#4 B4  D5 - - .  . E5 D5 B4"
    ],
    form: [["Am",0],["F",1],["C",2],["E7",3],["Am",4],["D7",5],["F",1],["E7",6],
           ["Am",7],["C",8],["F",9],["E7",3],["Am",4],["D7",5],["F",9],["E7",10]]
  }),
  // Dry Docks. A lower saw-edged riff with space for the snare, then an octave answer.
  track({
    name: "Pier Pressure", bpm: 150, duty: .125, swing: 0,
    bass: "0.0. .20. 0..4 .2..", kick: "x..x .... x.x. ..x.", arp: [0, 0, 2, 3],
    phrases: [
      "D4 D4 . A4  . D5 - C5  . A4 . F4  G4 A4 - .",
      "F4 F4 . A#4  . D5 - F5  . D5 . A#4  A4 F4 - .",
      "G4 G4 . D5  . F5 - D5  . A#4 . G4  A4 A#4 - .",
      "A4 . E5 .  C#5 - . A4  G4 - . E4  A4 . C#5 E5",
      "F5 - - A5  . G5 . F5  D5 - A4 .  C5 D5 - .",
      "F5 - A5 .  . C6 - A5  . G5 F5 E5  . C5 - .",
      "E5 - . A5  G5 - E5 .  C#5 - - .  E5 G5 A5 C#6",
      "D5 D5 . A5  . F5 - E5  . D5 . A4  C5 D5 - .",
      "A#4 . D5 F5  A#5 - . F5  . D5 - A#4  A4 F4 - .",
      "G5 . D5 .  A#4 D5 F5 -  . G5 - A5  . A#5 - .",
      "E5 C#5 . A4  G4 E4 . C#4  A4 - - .  . A4 C#5 E5"
    ],
    form: [["Dm",0],["Bb",1],["Gm",2],["A7",3],["Dm",4],["F",5],["Gm",2],["A7",6],
           ["Dm",7],["Bb",8],["Gm",9],["A7",3],["Dm",4],["F",5],["Gm",9],["A7",10]]
  })
];

// A checkout-scanner call and response over a bouncing frozen-food-aisle bass line.
export const PHARMACY_TRACK = track({
  name:"Unexpected Item", bpm:146, duty:.25, swing:.11,
  bass:"0..4 .2.0 4..2 .10.", kick:"x... ..x. x... .x..", arp:[2,0,3,1],
  phrases:[
    "A4 . E5 E5  . C5 - .  G4 A4 . C5  E5 - . .",
    "D5 . F5 F5  . D5 - .  A4 C5 . A4  F4 - . .",
    "G4 . D5 D5  . B4 - .  D5 E5 . B4  G4 - . .",
    "B4 . D5 G#5  . E5 - .  D5 B4 . G#4  E5 - - .",
    "E5 - G5 .  C6 . A5 .  E5 - C5 .  A4 C5 E5 .",
    "F5 - A5 .  C6 . A5 .  F5 E5 D5 .  A4 . D5 .",
    "G5 - B5 .  D6 . B5 .  G5 - D5 .  B4 D5 G5 .",
    "B5 . G#5 E5  . D5 E5 .  B4 G#4 B4 .  E5 - - ."
  ],
  form:[["Am",0],["Dm",1],["G",2],["E7",3],["Am",0],["F",1],["G",2],["E7",3],
    ["Am",4],["Dm",5],["G",6],["E7",7],["Am",4],["F",5],["G",6],["E7",7]]
});
