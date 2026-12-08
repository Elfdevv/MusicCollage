Tone.setContext(new Tone.Context({ latencyHint: 'playback', lookAhead: 0.15 }));


const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 480;
const IMAGE_COLS = 32;
const IMAGE_ROWS = 16;
const PITCH_ROW_COUNTS = [4, 8, 16];
const OCTAVES = 3;
const LOWEST_MIDI_NOTE = 40;

const MIN_SATURATION = 0.15;
const MIN_BRIGHTNESS = 0.18;
const MAX_NOTES_PER_STEP = 8;
const MAX_VOICES_PER_SYNTH = 32;
const MAX_FILTER_CUTOFF = 9000;
const SIZE_NAMES = ['Small', 'Medium', 'Large'];
const MAX_SHAPE_SIZE = SIZE_NAMES.length;

const SCALES = {
  major: {
    pentatonic: [0, 2, 4, 7, 9],
    hexatonic:  [0, 2, 4, 5, 7, 9],
    heptatonic: [0, 2, 4, 5, 7, 9, 11],
  },
  minor: {
    pentatonic: [0, 3, 5, 7, 10],
    hexatonic:  [0, 2, 3, 5, 7, 10],
    heptatonic: [0, 2, 3, 5, 7, 8, 10],
  },
};
const CHROMATIC = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const BELLS = 0;
const PADS = 1;
const PLUCKS = 2;
const KEYS = 3;

const INSTRUMENTS = [
  {   // BELLS
    synthType: Tone.FMSynth,
    options: {
      harmonicity: 3.01,
      modulationIndex: 8,
      envelope: { attack: 0.005, decay: 1, sustain: 0, release: 1 },
      modulationEnvelope: { attack: 0.005, decay: 0.4, sustain: 0, release: 0.4 },
    },
    volume: -14,
    length: 1.6,
  },
  {
    synthType: Tone.Synth,
    options: {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.2, decay: 0.3, sustain: 0.7, release: 0.8 },
    },
    volume: -8,
    length: 2.5,
  },
  {
    synthType: Tone.Synth,
    options: {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.008, decay: 0.3, sustain: 0, release: 0.25 },
    },
    volume: -6,
    length: 1,
  },
  {
    synthType: Tone.FMSynth,
    options: {
      harmonicity: 2,
      modulationIndex: 2.5,
      envelope: { attack: 0.01, decay: 0.5, sustain: 0.08, release: 0.4 },
    },
    volume: -10,
    length: 1.5,
  },
];

const SHAPE_TYPES = [
  { name: 'Колокольчик',     symbol: '●' },  
  { name: 'Синтезатор', symbol: '■' },  
  { name: 'Отрывистые',    symbol: '▲' },  
  { name: 'Клавиши',      symbol: '◆' },  
];

const COLORS = {
  red:    { hex: '#e63946', description: 'Яркий, короткий',
            sound: { cutoff: 9000,  reverb: 0.08, echo: 0,    length: 0.6, volume: 1 } },
  orange: { hex: '#f77f00', description: 'Мягкий, ровный',
            sound: { cutoff: 3800,  reverb: 0.2,  echo: 0.12, length: 0.9, volume: 0.9 } },
  yellow: { hex: '#ffd23f', description: 'С эхом',
            sound: { cutoff: 9000,  reverb: 0.12, echo: 0.4,  length: 0.7, volume: 0.85 } },
  green:  { hex: '#52b788', description: 'Естественный',
            sound: { cutoff: 6000,  reverb: 0.3,  echo: 0.1,  length: 1.1, volume: 0.9 } },
  blue:   { hex: '#3a86ff', description: 'Глубокий',
            sound: { cutoff: 1500,  reverb: 0.55, echo: 0,    length: 1.6, volume: 0.8 } },
  purple: { hex: '#9b5de5', description: 'С долгим эхом',
            sound: { cutoff: 2800,  reverb: 0.4,  echo: 0.45, length: 1.3, volume: 0.8 } },
};

const NEUTRAL_BUS = { cutoff: 9000, reverb: 0.25, echo: 0, length: 1, volume: 1 };


/* имеем*/

const $ = id => document.getElementById(id);

const ui = {
  canvas: null,
  canvasFrame: $('canvas-frame'),
  playButton: $('play-button'),
  sampleSunset: $('sample-sunset'),
  sampleOcean: $('sample-ocean'),
  fileInput: $('file-input'),
  scatterButton: $('scatter-button'),
  clearButton: $('clear-button'),
  toolButtons: $('tool-buttons'),
  sizeButtons: $('size-buttons'),
  shapeButtons: $('shape-buttons'),
  colorButtons: $('color-buttons'),
  colorDescription: $('color-description'),
  gridSize: $('grid-size'),
  temperatureMarker: $('temperature-marker'),
  majorMinor: $('major-minor'),
  majorMinorNote: $('major-minor-note'),
  modeTabs: $('mode-tabs'),
  
  tempo: $('tempo'),
  direction: $('direction'),
  maxNotes: $('max-notes'),
};

let ctx;
const pictureCanvas = document.createElement('canvas');
pictureCanvas.width = CANVAS_WIDTH;
pictureCanvas.height = CANVAS_HEIGHT;
const pictureCtx = pictureCanvas.getContext('2d', { willReadFrequently: true });

const staticLayer = document.createElement('canvas');
staticLayer.width = CANVAS_WIDTH;
staticLayer.height = CANVAS_HEIGHT;
const staticCtx = staticLayer.getContext('2d');

let mode = 'shp';

let imageCells = [];
let imageTemperature = 0;

let shapeGrid = { cols: 16, rows: 8 };
let shapes = [];
let selectedShape = null;
let currentShapeType = 0;
let currentColor = 'red';
let currentSize = 1;
let currentTool = 'place';

const majorMinor = { img: 'auto', shp: 'major' };

const chordChoiceByMode = { img: 'chord', shp: 'off' };

const settings = {
  direction: 'ltr',
  trigger: 'changes',
  maxNotes: 3,
  instrument: 'hue',
  tonicChord: 'chord',
  rootNote: 9,
  scale: 'pentatonic',
};

const pitchTable = {};

let needsRepaint = true;

function activeMajorMinor() {
  const choice = majorMinor[mode];
  if (mode === 'img' && choice === 'auto') {
    return imageTemperature >= 0 ? 'major' : 'minor';
  }
  return choice === 'auto' ? 'major' : choice;
}
function midiToFrequency(midiNote) {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}
function rebuildPitchTable() {
  const scaleNotes = settings.scale === 'none'
    ? CHROMATIC
    : SCALES[activeMajorMinor()][settings.scale];
  const stepCount = OCTAVES * scaleNotes.length + 1;

  for (const rowCount of PITCH_ROW_COUNTS) {
    const frequencies = [];
    for (let row = 0; row < rowCount; row++) {
      const stepFromBottom = Math.round((rowCount - 1 - row) * (stepCount - 1) / (rowCount - 1));
      const octave = Math.floor(stepFromBottom / scaleNotes.length);
      const semitone = scaleNotes[stepFromBottom % scaleNotes.length];
      frequencies.push(midiToFrequency(LOWEST_MIDI_NOTE + settings.rootNote + 12 * octave + semitone));
    }
    pitchTable[rowCount] = frequencies;
  }
}

function refreshSettings() {
  settings.direction = ui.direction.value;
  settings.maxNotes = Number(ui.maxNotes.value);
  Tone.Transport.bpm.value = Number(ui.tempo.value);
  rebuildPitchTable();
}


/* аудио*/

let audioReady = null;
let masterOut;
let anchorSynth;
const buses = {};
const synths = {};

function ensureAudio() {
  if (!audioReady) audioReady = buildAudio();
  return audioReady;
}

async function buildAudio() {
  await Tone.start();

  masterOut = new Tone.Gain(0.7);
  masterOut.chain(new Tone.Compressor(-20, 3), new Tone.Limiter(-2), Tone.getDestination());

  const reverb = new Tone.Reverb({ decay: 2, preDelay: 0.02, wet: 1 });
  const reverbInput = new Tone.Filter(4500, 'lowpass');
  reverbInput.connect(reverb);
  reverb.connect(masterOut);
  await reverb.ready;

  const echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.35, wet: 1 });
  const echoFilter = new Tone.Filter(3500, 'lowpass');
  echo.connect(echoFilter);
  echoFilter.connect(masterOut);

  anchorSynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.05, decay: 0.4, sustain: 0.4, release: 0.8 },
  });
  anchorSynth.maxPolyphony = 6;
  anchorSynth.volume.value = -16;
  anchorSynth.connect(masterOut);

  const busSettings = { neutral: NEUTRAL_BUS };
  for (const name in COLORS) busSettings[name] = COLORS[name].sound;

  for (const name in busSettings) {
    const sound = busSettings[name];
    const filter = new Tone.Filter(Math.min(sound.cutoff, MAX_FILTER_CUTOFF), 'lowpass');
    filter.connect(masterOut);
    if (sound.reverb) filter.connect(new Tone.Gain(sound.reverb).connect(reverbInput));
    if (sound.echo) filter.connect(new Tone.Gain(sound.echo).connect(echo));
    buses[name] = { filter, sound };
  }

  for (let i = 0; i < INSTRUMENTS.length; i++) getSynth(i, 'neutral');

  Tone.Transport.scheduleRepeat(tick, '16n');
}

function getSynth(instrument, busName) {
  const key = instrument + busName;
  let synth = synths[key];

  if (!synth) {
    const definition = INSTRUMENTS[instrument];
    synth = new Tone.PolySynth(definition.synthType, definition.options);
    synth.maxPolyphony = MAX_VOICES_PER_SYNTH;
    synth.volume.value = definition.volume;
    synth.connect(buses[busName].filter);
    synths[key] = synth;

    synth.triggerAttackRelease(220, 0.01, Tone.now(), 0);
  }
  return synth;
}

function warmUpShapeSynths() {
  for (const shape of shapes) getSynth(shape.type, shape.color);
}

function playNote(frequency, instrument, busName, time, velocity, lengthFactor, stepSeconds) {
  const sound = buses[busName].sound;
  const length = Math.min(3, stepSeconds * INSTRUMENTS[instrument].length * sound.length * lengthFactor);
  const synth = getSynth(instrument, busName);
  synth.triggerAttackRelease(frequency, length, time, Math.min(1, velocity * sound.volume));
}

let testS = null;
let testT = null;
let MS = null;

function MTS() {
  if (!MS) {
    MS = new Tone.Synth();
    MS.connect(masterOut);
  }
  console.log(Tone.getContext().state);
  MS.triggerAttackRelease('A5','4n', Tone.now() + 0.02, 0.4);
}

function testA(busName){
  const target = buses[busName] && buses[busName].filter;
  if(!target) return;
  if(!testS){
    testS = new Tone.Synth();
    testS.connect(target);
    testT = target;
  } else if (testT !== target) {
    testS.disconnect();
    testS.connect(target);
    testT = target;
  }
  
  testS.triggerAttackRelease('A5','4n', Tone.now() + 0.02, 0.4);
}

function playTonicChord(time, stepSeconds) {
  if (settings.tonicChord === 'off' || !anchorSynth) return;

  const root = settings.rootNote;
  const frequencies = [midiToFrequency(36 + root)];

  if (settings.tonicChord === 'chord') {
    if (settings.scale === 'none') {
      frequencies.push(midiToFrequency(55 + root));                       
    } else {
      const third = activeMajorMinor() === 'minor' ? 3 : 4;
      frequencies.push(midiToFrequency(48 + root + third), midiToFrequency(55 + root));
    }
  }
  anchorSynth.triggerAttackRelease(frequencies, stepSeconds * 6, time, 0.7);
}


/*играет*/

let step = 0;
let tickCount = 0;
let currentColumn = -1;
let previousColumn = -1;
let isPlaying = false;
const lastPlayed = { column: -1, rows: [], shapes: [], time: 0 };

function instrumentForHue(hue) {
  if (hue < 70 || hue >= 330) return PLUCKS;
  if (hue < 170) return KEYS;
  if (hue < 260) return PADS;
  return BELLS;
}

function columnForStep(stepNumber, columnCount) {
  if (settings.direction === 'rtl') {
    return columnCount - 1 - stepNumber % columnCount;
  }
  if (settings.direction === 'pingpong') {
    const position = stepNumber % (2 * columnCount - 2);
    return position < columnCount ? position : 2 * columnCount - 2 - position;
  }
  return stepNumber % columnCount;
}

function cellChanged(cell, previousCell) {
  if (!previousCell || !previousCell.on) return true;
  const hueGap = Math.abs(cell.hue - previousCell.hue);
  const hueDistance = Math.min(hueGap, 360 - hueGap);
  return hueDistance > 20
    || Math.abs(cell.brightness - previousCell.brightness) > 0.18
    || Math.abs(cell.saturation - previousCell.saturation) > 0.25;
}

function buildImageNotes(column, previousColumnIndex) {
  const previousCells = previousColumnIndex < 0 ? null : imageCells[previousColumnIndex];
  const onlyChanges = settings.trigger === 'changes';

  const candidates = imageCells[column].filter(cell =>
    cell.on && (!onlyChanges || cellChanged(cell, previousCells && previousCells[cell.row])));

  candidates.sort((a, b) => b.saturation * b.brightness - a.saturation * a.brightness);

  const chosen = [];
  for (const cell of candidates) {
    if (chosen.length >= settings.maxNotes) break;
    if (chosen.every(other => Math.abs(other.row - cell.row) >= 2)) chosen.push(cell);
  }

  return chosen.map(cell => ({
    row: cell.row,
    instrument: settings.instrument === 'hue' ? instrumentForHue(cell.hue) : Number(settings.instrument),
    bus: 'neutral',
    velocity: 0.25 + cell.brightness * 0.6,
    lengthFactor: 1 + cell.saturation,
  }));
}

function buildShapeNotes(column) {
  const notes = [];
  for (const shape of shapes) {
    const leadingColumn = settings.direction === 'rtl' ? shape.col + shape.size - 1 : shape.col;
    if (leadingColumn !== column) continue;

    notes.push({
      row: shapeCenterRow(shape),
      instrument: shape.type,
      bus: shape.color,
      velocity: 0.7 + 0.1 * (shape.size - 1),
      lengthFactor: 1.5 * shape.size,          
      shape,
    });
  }
  return thinOutEvenly(notes, MAX_NOTES_PER_STEP);
}

function thinOutEvenly(items, limit) {
  if (items.length <= limit) return items;
  const kept = [];
  for (let i = 0; i < limit; i++) kept.push(items[Math.floor(i * items.length / limit)]);
  return kept;
}

function tick(time) {
  const columnCount = mode === 'img' ? IMAGE_COLS : shapeGrid.cols;
  const rowCount = mode === 'img' ? IMAGE_ROWS : shapeGrid.rows;
  const ticksPerColumn = (mode === 'shp' && columnCount === 8) ? 2 : 1;
  if (tickCount++ % ticksPerColumn !== 0) return;

  const stepSeconds = 60 / Tone.Transport.bpm.value / 4;
  const column = columnForStep(step, columnCount);
  const before = previousColumn;
  previousColumn = column;
  
  const loopIndex = Math.floor(step/columnCount);
  const isLoopStart = step % columnCount === 0;

  if (isLoopStart && loopIndex > 0 && loopIndex % 7 === 0){
    console.log('l')
  }

  if (step++ % columnCount === 0) playTonicChord(time, stepSeconds);   

  const notes = mode === 'img' ? buildImageNotes(column, before) : buildShapeNotes(column);

  const gain = notes.length > 2 ? Math.sqrt(2 / notes.length) : 1;
  const frequencies = pitchTable[rowCount];
  for (const note of notes) {
    playNote(frequencies[note.row], note.instrument, note.bus, time,
             note.velocity * gain, note.lengthFactor, stepSeconds);
  }

  Tone.Draw.schedule(() => {
    currentColumn = column;
    lastPlayed.column = column;
    lastPlayed.rows = notes.map(note => note.row);
    lastPlayed.shapes = notes.map(note => note.shape).filter(Boolean);
    lastPlayed.time = performance.now();
  }, time);
}

function resetAll() {
  audioReady = null;
  needsRepaint = true;

  step = 0;
  tickCount = 0;
  currentColumn = -1;
  previousColumn = -1;
  lastPlayed.column = -1;
  lastPlayed.rows = [];
  lastPlayed.shapes = [];
  lastPlayed.time = 0;

}

async function togglePlayback() {
  await ensureAudio();
  const audioContext = Tone.getContext();
  if (audioContext.state !== 'running') await audioContext.resume();

  isPlaying = !isPlaying;

  if (isPlaying) {
    step = 0;
    tickCount = 0;
    previousColumn = -1;
    Tone.Transport.start();
  } else {
    Tone.Transport.stop();
    for (const key in synths) synths[key].releaseAll();
    anchorSynth.releaseAll();
    currentColumn = -1;
    needsRepaint = true;
  }
  ui.playButton.textContent = isPlaying ? 'Stop' : 'Play';
}

ui.playButton.onclick = togglePlayback;

// Spacebar = play / stop (unless you are typing or pressing a control).
addEventListener('keydown', event => {
  if (event.code === 'Space' && !/INPUT|SELECT|BUTTON/.test(event.target.tagName)) {
    event.preventDefault();
    togglePlayback();
  }
});

// Stop in background tabs: avoids glitches and saves battery.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isPlaying) togglePlayback();
});



function rgbToHsv(red, green, blue) {
  red /= 255;
  green /= 255;
  blue /= 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const range = max - min;

  let hue = 0;
  if (range) {
    if (max === red) hue = ((green - blue) / range) % 6;
    else if (max === green) hue = (blue - red) / range + 2;
    else hue = (red - green) / range + 4;
    hue = (hue * 60 + 360) % 360;
  }
  return [hue, max ? range / max : 0, max];
}

function measureTemperature(pixels) {
  let weightedSum = 0;
  let totalWeight = 0;

  for (let i = 0; i < pixels.length; i += 16) {
    const [hue, saturation, brightness] = rgbToHsv(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (saturation > 0.12 && brightness > 0.15) {
      const weight = saturation * brightness;
      weightedSum += weight * Math.cos((hue - 30) * Math.PI / 180);
      totalWeight += weight;
    }
  }
  return totalWeight ? weightedSum / totalWeight : 0;
}

function analyzeCell(pixels, column, row) {
  const cellWidth = CANVAS_WIDTH / IMAGE_COLS;
  const cellHeight = CANVAS_HEIGHT / IMAGE_ROWS;
  let red = 0, green = 0, blue = 0, samples = 0;

  for (let y = row * cellHeight; y < (row + 1) * cellHeight; y += 5) {
    for (let x = column * cellWidth; x < (column + 1) * cellWidth; x += 5) {
      const index = ((y | 0) * CANVAS_WIDTH + (x | 0)) * 4;
      red += pixels[index];
      green += pixels[index + 1];
      blue += pixels[index + 2];
      samples++;
    }
  }

  const [hue, saturation, brightness] = rgbToHsv(red / samples, green / samples, blue / samples);
  return {
    row,
    hue,
    saturation,
    brightness,
    on: saturation > MIN_SATURATION && brightness > MIN_BRIGHTNESS,
  };
}

function analyzeImage() {
  const pixels = pictureCtx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;

  imageCells = [];
  for (let column = 0; column < IMAGE_COLS; column++) {
    imageCells[column] = [];
    for (let row = 0; row < IMAGE_ROWS; row++) {
      imageCells[column][row] = analyzeCell(pixels, column, row);
    }
  }

  imageTemperature = measureTemperature(pixels);
  const isWarm = imageTemperature >= 0;
  ui.temperatureMarker.style.setProperty('--pos', (imageTemperature + 1) / 2 * 100 + '%');

  rebuildPitchTable();
  needsRepaint = true;
}

function loadSample(kind) {
  const image = new Image();
  image.onload = () => {
    const scale = Math.max(CANVAS_WIDTH / image.width, CANVAS_HEIGHT / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    pictureCtx.fillStyle = '#ffffff';
    pictureCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    pictureCtx.drawImage(image, (CANVAS_WIDTH - width) / 2, (CANVAS_HEIGHT - height) / 2, width, height);
    analyzeImage();
    URL.revokeObjectURL(image.src);
  };
  image.src = `img/${kind}`;
}

ui.sampleSunset.onclick = () => loadSample('sunset.jpg');
ui.sampleOcean.onclick = () => loadSample('ocean.jpg');

ui.fileInput.onchange = event => {
  const file = event.target.files[0];
  if (!file) return;

  const image = new Image();
  image.onload = () => {
    const scale = Math.max(CANVAS_WIDTH / image.width, CANVAS_HEIGHT / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    pictureCtx.fillStyle = '#ffffff';
    pictureCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    pictureCtx.drawImage(image, (CANVAS_WIDTH - width) / 2, (CANVAS_HEIGHT - height) / 2, width, height);
    analyzeImage();
    URL.revokeObjectURL(image.src);
  };
  image.src = URL.createObjectURL(file);
};


SHAPE_TYPES.forEach((shapeType, index) => {
  const button = document.createElement('button');
  button.className = 'shape-button';
  button.dataset.index = index;
  button.innerHTML = '<b>' + shapeType.symbol + '</b><span>' + shapeType.name + '</span>';
  button.onclick = () => {
    currentShapeType = index;
    applyChoice({ type: index });
  };
  ui.shapeButtons.appendChild(button);
});

SIZE_NAMES.forEach((sizeName, index) => {
  const size = index + 1;
  const button = document.createElement('button');
  button.className = 'size-button';
  button.dataset.size = size;
  button.innerHTML = '<b>' + size + '&times;' + size + '</b><span>' + '</span>';
  button.onclick = () => {
    currentSize = size;
    applyChoice({ size });
  };
  ui.sizeButtons.appendChild(button);
});

for (const name in COLORS) {
  const button = document.createElement('button');
  button.className = 'swatch';
  button.dataset.color = name;
  button.style.setProperty('--swatch', COLORS[name].hex);
  button.title = COLORS[name].description;
  button.setAttribute('aria-label', name + ': ' + COLORS[name].description);
  button.onclick = () => {
    currentColor = name;
    applyChoice({ color: name });
  };
  ui.colorButtons.appendChild(button);
}

function applyChoice(change) {
  if (currentTool === 'erase') currentTool = 'place';

  if (currentTool === 'select' && selectedShape) {
    Object.assign(selectedShape, change);
    fitShapeInGrid(selectedShape);
    needsRepaint = true;
    previewShape(selectedShape);
  }
  syncToolButtons();
}

function syncToolButtons() {
  const editingSelected = currentTool === 'select' && selectedShape;
  const shown = editingSelected ? selectedShape : { type: currentShapeType, color: currentColor, size: currentSize };
  const showChoices = currentTool !== 'erase';

  document.querySelectorAll('.shape-button').forEach(button =>
    button.classList.toggle('is-active', showChoices && Number(button.dataset.index) === shown.type));
  document.querySelectorAll('.size-button').forEach(button =>
    button.classList.toggle('is-active', showChoices && Number(button.dataset.size) === shown.size));
  document.querySelectorAll('.swatch').forEach(button =>
    button.classList.toggle('is-active', showChoices && button.dataset.color === shown.color));
  ui.toolButtons.querySelectorAll('button').forEach(button =>
    button.classList.toggle('is-active', button.dataset.tool === currentTool));
  ui.colorDescription.textContent = COLORS[shown.color].description + '.';
}

ui.toolButtons.querySelectorAll('button').forEach(button => {
  button.onclick = () => {
    currentTool = button.dataset.tool;
    if (currentTool !== 'select') selectedShape = null;
    needsRepaint = true;
    syncToolButtons();
  };
});

function shapeCenterRow(shape) {
  return shape.row + Math.floor((shape.size - 1) / 2);
}

function shapeAtCell(column, row) {
  return shapes.find(shape =>
    column >= shape.col && column < shape.col + shape.size &&
    row >= shape.row && row < shape.row + shape.size);
}

function shapesOverlapping(candidate, ignore) {
  return shapes.filter(other =>
    other !== ignore &&
    candidate.col < other.col + other.size && other.col < candidate.col + candidate.size &&
    candidate.row < other.row + other.size && other.row < candidate.row + candidate.size);
}

function fitShapeInGrid(shape) {
  shape.size = Math.min(shape.size, shapeGrid.cols, shapeGrid.rows);
  shape.col = Math.min(Math.max(0, shape.col), shapeGrid.cols - shape.size);
  shape.row = Math.min(Math.max(0, shape.row), shapeGrid.rows - shape.size);
}

function removeShape(shape) {
  const index = shapes.indexOf(shape);
  if (index >= 0) shapes.splice(index, 1);
  if (shape === selectedShape) selectedShape = null;
}

function placeShapeAt(column, row) {
  const size = Math.min(currentSize, shapeGrid.cols, shapeGrid.rows);
  const shape = {
    size,
    type: currentShapeType,
    color: currentColor,
    col: column - Math.floor((size - 1) / 2),
    row: row - Math.floor((size - 1) / 2),
  };
  fitShapeInGrid(shape);
  for (const other of shapesOverlapping(shape)) removeShape(other);
  shapes.push(shape);
  previewShape(shape);
}

let lastPreviewTime = 0;
function previewShape(shape) {
  const now = performance.now();
  if (now - lastPreviewTime < 90) return;
  lastPreviewTime = now;

  ensureAudio().then(() => {
    const stepSeconds = 60 / Tone.Transport.bpm.value / 4;
    playNote(pitchTable[shapeGrid.rows][shapeCenterRow(shape)], shape.type, shape.color,
             Tone.now() + 0.03, 0.8, 1.5 * shape.size, stepSeconds);
  });
}

ui.clearButton.onclick = () => {
  shapes = [];
  selectedShape = null;
  needsRepaint = true;
};

ui.scatterButton.onclick = () => {
  shapes = [];
  selectedShape = null;
  const colorNames = Object.keys(COLORS);
  const attempts = shapeGrid.cols * shapeGrid.rows / 8;

  for (let i = 0; i < attempts && shapes.length < shapeGrid.cols * shapeGrid.rows / 6; i++) {
    const size = Math.min(Math.random() < 0.25 ? 2 : 1, shapeGrid.cols, shapeGrid.rows);
    const shape = {
      size,
      type: Math.random() * SHAPE_TYPES.length | 0,
      color: colorNames[Math.random() * colorNames.length | 0],
      col: Math.random() * (shapeGrid.cols - size + 1) | 0,
      row: Math.random() * (shapeGrid.rows - size + 1) | 0,
    };
    if (shapesOverlapping(shape).length === 0) shapes.push(shape);
  }
  needsRepaint = true;
  if (audioReady) audioReady.then(warmUpShapeSynths);
};

ui.gridSize.onchange = event => {
  const [newCols, newRows] = event.target.value.split('x').map(Number);

  for (const shape of shapes) {
    shape.col = shape.col * newCols / shapeGrid.cols | 0;
    shape.row = shape.row * newRows / shapeGrid.rows | 0;
    shape.size = Math.min(shape.size, newCols, newRows);
  }
  shapeGrid = { cols: newCols, rows: newRows };
  shapes.forEach(fitShapeInGrid);
  currentColumn = -1;
  needsRepaint = true;
};

let dragMode = null;
let draggedShape = null;
let grabOffset = { col: 0, row: 0 };
let lastCellKey = '';
let canvasRect = null;
function cellUnderPointer(event) {
  const column = ((event.clientX - canvasRect.left) / canvasRect.width * shapeGrid.cols) | 0;
  const row = ((event.clientY - canvasRect.top) / canvasRect.height * shapeGrid.rows) | 0;
  return [
    Math.min(shapeGrid.cols - 1, Math.max(0, column)),
    Math.min(shapeGrid.rows - 1, Math.max(0, row)),
  ];
}

function onPointerDown(event) {
  if (mode !== 'shp') return;
  canvasRect = ui.canvas.getBoundingClientRect();
  ui.canvas.setPointerCapture(event.pointerId);
  lastCellKey = '';

  const [column, row] = cellUnderPointer(event);
  const under = shapeAtCell(column, row);

  if (currentTool === 'select') {
    selectedShape = under || null;
    draggedShape = selectedShape;
    dragMode = selectedShape ? 'move' : null;
    if (under) grabOffset = { col: column - under.col, row: row - under.row };
    needsRepaint = true;
    syncToolButtons();
    return;
  }

  const sameAsCurrent = under && under.type === currentShapeType
    && under.color === currentColor && under.size === currentSize;
  dragMode = (currentTool === 'erase' || sameAsCurrent) ? 'erase' : 'place';
  onPointerMove(event);
}

function onPointerMove(event) {
  if (!dragMode || mode !== 'shp') return;

  const [column, row] = cellUnderPointer(event);
  const key = column + ',' + row;
  if (key === lastCellKey) return;
  lastCellKey = key;
  needsRepaint = true;

  if (dragMode === 'place') {
    placeShapeAt(column, row);
  } else if (dragMode === 'erase') {
    const under = shapeAtCell(column, row);
    if (under) removeShape(under);
  } else if (dragMode === 'move') {
    const moved = { ...draggedShape, col: column - grabOffset.col, row: row - grabOffset.row };
    fitShapeInGrid(moved);
    const unchanged = moved.col === draggedShape.col && moved.row === draggedShape.row;
    if (unchanged || shapesOverlapping(moved, draggedShape).length > 0) return;
    draggedShape.col = moved.col;
    draggedShape.row = moved.row;
    previewShape(draggedShape);
  }
}

function onPointerUp() {
  dragMode = null;
  draggedShape = null;
}

function attachPointerHandlers() {
  ui.canvas.onpointerdown = onPointerDown;
  ui.canvas.onpointermove = onPointerMove;
  ui.canvas.onpointerup = ui.canvas.onpointercancel = onPointerUp;
}

addEventListener('keydown', event => {
  if (mode !== 'shp' || !selectedShape) return;
  if (event.key !== 'Delete' && event.key !== 'Backspace') return;
  if (/INPUT|SELECT/.test(event.target.tagName)) return;
  event.preventDefault();
  removeShape(selectedShape);
  needsRepaint = true;
  syncToolButtons();
});

function syncMajorMinorButtons() {
  const noScale = settings.scale === 'none';
  ui.majorMinor.querySelectorAll('button').forEach(button => {
    button.classList.toggle('is-active', !noScale && button.dataset.value === majorMinor[mode]);
    button.disabled = noScale;
  });
  ui.majorMinorNote.textContent = noScale
    ? 'Major and minor are off because no scale is used: every semitone can sound.'
    : '';
}

ui.majorMinor.querySelectorAll('button').forEach(button => {
  button.onclick = () => {
    majorMinor[mode] = button.dataset.value;
    refreshSettings();
    syncMajorMinorButtons();
  };
});

for (const eventName of ['input', 'change']) {
  document.addEventListener(eventName, () => {
    refreshSettings();
    syncMajorMinorButtons();
  });
}

function switchMode(newMode) {
  if (mode === newMode) return;
  if (isPlaying) togglePlayback();

  mode = newMode;

  document.body.dataset.mode = mode;
  ui.modeTabs.querySelectorAll('button').forEach(tab =>
    tab.classList.toggle('is-active', tab.dataset.mode === mode));

  currentColumn = -1;
  needsRepaint = true;
  refreshSettings();
  syncMajorMinorButtons();
  if (mode === 'shp' && audioReady) audioReady.then(warmUpShapeSynths);
}

ui.modeTabs.querySelectorAll('button').forEach(tab => {
  tab.onclick = () => switchMode(tab.dataset.mode);
});


function drawShape(context, type, x, y, radius, color, highlight) {
  context.fillStyle = color;
  context.strokeStyle = highlight ? '#1f1b3a' : 'rgba(31, 27, 58, 0.55)';
  context.lineWidth = highlight ? 4 : 1.5;
  context.beginPath();

  if (type === 0) {
    context.arc(x, y, radius, 0, 7);
  } else if (type === 1) {
    context.rect(x - radius * 0.85, y - radius * 0.85, radius * 1.7, radius * 1.7);
  } else if (type === 2) {
    context.moveTo(x, y - radius);
    context.lineTo(x + radius, y + radius * 0.8);
    context.lineTo(x - radius, y + radius * 0.8);
    context.closePath();
  } else {
    context.moveTo(x, y - radius * 1.1);
    context.lineTo(x + radius * 0.85, y);
    context.lineTo(x, y + radius * 1.1);
    context.lineTo(x - radius * 0.85, y);
    context.closePath();
  }
  context.fill();
  context.stroke();
}

function drawShapeObject(context, shape, options = {}) {
  const cellWidth = CANVAS_WIDTH / shapeGrid.cols;
  const cellHeight = CANVAS_HEIGHT / shapeGrid.rows;
  const scale = options.scale || 1;
  drawShape(context, shape.type,
            (shape.col + shape.size / 2) * cellWidth,
            (shape.row + shape.size / 2) * cellHeight,
            Math.min(cellWidth, cellHeight) * 0.4 * shape.size * scale,
            COLORS[shape.color].hex, options.highlight);
}

function paintCollage(context) {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  shapes.forEach(shape => drawShapeObject(context, shape));
}

function paintStaticLayer() {
  if (mode === 'img') {
    staticCtx.fillStyle = '#ffffff';
    staticCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    staticCtx.drawImage(pictureCanvas, 0, 0);
    return;
  }

  paintCollage(staticCtx);
  const cellWidth = CANVAS_WIDTH / shapeGrid.cols;
  const cellHeight = CANVAS_HEIGHT / shapeGrid.rows;

  staticCtx.strokeStyle = 'rgba(31, 27, 58, 0.14)';
  staticCtx.lineWidth = 1;
  staticCtx.beginPath();
  for (let c = 1; c < shapeGrid.cols; c++) {
    staticCtx.moveTo(c * cellWidth, 0);
    staticCtx.lineTo(c * cellWidth, CANVAS_HEIGHT);
  }
  for (let r = 1; r < shapeGrid.rows; r++) {
    staticCtx.moveTo(0, r * cellHeight);
    staticCtx.lineTo(CANVAS_WIDTH, r * cellHeight);
  }
  staticCtx.stroke();

  if (selectedShape) {
    staticCtx.setLineDash([6, 4]);
    staticCtx.strokeStyle = '#5b3df5';
    staticCtx.lineWidth = 3;
    staticCtx.strokeRect(selectedShape.col * cellWidth + 2, selectedShape.row * cellHeight + 2,
                         selectedShape.size * cellWidth - 4, selectedShape.size * cellHeight - 4);
    staticCtx.setLineDash([]);
  }
}

let smoothedColumn = 0;

function drawFrame() {
  const flashAge = (performance.now() - lastPlayed.time) / 450;
  const isFlashing = flashAge < 1;
  if (!(isPlaying || needsRepaint || isFlashing)) return;
  if (needsRepaint) {
    paintStaticLayer();
    needsRepaint = false;
  }
  ctx.drawImage(staticLayer, 0, 0);

  const columnCount = mode === 'img' ? IMAGE_COLS : shapeGrid.cols;
  const rowCount = mode === 'img' ? IMAGE_ROWS : shapeGrid.rows;
  const cellWidth = CANVAS_WIDTH / columnCount;
  const cellHeight = CANVAS_HEIGHT / rowCount;

  if (mode === 'shp') {
    if (currentColumn >= 0) {
      for (const shape of shapes) {
        if (currentColumn >= shape.col && currentColumn < shape.col + shape.size) {
          drawShapeObject(ctx, shape, { highlight: true });
        }
      }
    }
    if (isFlashing) {
      for (const shape of lastPlayed.shapes) {
        drawShapeObject(ctx, shape, { scale: 1 + 0.4 * (1 - flashAge) });
      }
    }
  }

  if (currentColumn < 0) return;

  const jumpedFar = Math.abs(currentColumn - smoothedColumn) > 3;
  smoothedColumn = jumpedFar ? currentColumn : smoothedColumn + (currentColumn - smoothedColumn) * 0.4;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(smoothedColumn * cellWidth, 0, cellWidth, CANVAS_HEIGHT);
  ctx.fillStyle = '#1f1b3a';
  ctx.fillRect(smoothedColumn * cellWidth + cellWidth / 2 - 1.5, 0, 3, CANVAS_HEIGHT);

  if (mode === 'img' && isFlashing) {
    for (const row of lastPlayed.rows) {
      const x = lastPlayed.column * cellWidth + cellWidth / 2;
      const y = row * cellHeight + cellHeight / 2;
      const radius = Math.min(cellWidth, cellHeight) * (0.5 + flashAge * 0.9);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(31, 27, 58, ' + (1 - flashAge) + ')';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 7);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (1 - flashAge) + ')';
      ctx.stroke();
    }
  }
}



refreshSettings();
loadSample('sunset');
syncMajorMinorButtons();
syncToolButtons();

new p5(sketch => {
  sketch.setup = () => {
    sketch.pixelDensity(1);                         
    const canvas = sketch.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
    canvas.parent(ui.canvasFrame);
    canvas.style('width', '100%');                    
    canvas.style('height', '100%');
    ui.canvas = canvas.elt;
    ctx = sketch.drawingContext;
    attachPointerHandlers();
    needsRepaint = true;
  };
  sketch.draw = drawFrame;
});
