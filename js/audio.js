/* ══════════════════════════════════════════
   Toy Sprint — Audio / Music Engine
   (Web Audio API — procedural generation)
   ══════════════════════════════════════════ */

let audioCtx = null;
let musicPlaying = false;
let musicMasterGain = null;
let musicScheduler = null;
let nextNoteTime = 0;
let currentStep = 0;
const STEPS = 32;

// Note frequencies
const NOTE = {
  C3:130.81, D3:146.83, E3:164.81, F3:174.61, G3:196.00, A3:220.00, B3:246.94,
  C4:261.63, D4:293.66, E4:329.63, F4:349.23, G4:392.00, A4:440.00, B4:493.88,
  C5:523.25, D5:587.33, E5:659.26, G5:783.99,
};

// Melody pattern
const MELODY = [
  NOTE.E4, NOTE.G4, NOTE.C5, NOTE.B4,  NOTE.A4, null,   NOTE.G4, NOTE.E4,
  NOTE.F4, NOTE.A4, NOTE.G4, NOTE.E4,  NOTE.D4, NOTE.E4, NOTE.G4, null,
  NOTE.E4, NOTE.G4, NOTE.C5, NOTE.D5,  NOTE.E5, null,   NOTE.D5, NOTE.C5,
  NOTE.A4, NOTE.G4, NOTE.F4, NOTE.E4,  NOTE.D4, null,   NOTE.C4, null,
];

// Bass pattern
const BASS = [
  NOTE.C3, null, null, NOTE.C3,  NOTE.G3, null, null, null,
  NOTE.F3, null, null, NOTE.F3,  NOTE.G3, null, null, null,
  NOTE.C3, null, null, NOTE.C3,  NOTE.E3, null, null, null,
  NOTE.F3, null, NOTE.G3, null,  NOTE.G3, null, NOTE.C3, null,
];

// Arpeggio sparkle layer
const ARPS = [
  null, null, NOTE.C5, null,  null, null, NOTE.E5, null,
  null, null, NOTE.A4, null,  null, null, NOTE.G4, null,
  null, null, NOTE.C5, null,  null, null, NOTE.G5, null,
  null, null, NOTE.A4, null,  null, NOTE.E5, null, null,
];

// Drum hits
const DRUMS = [
  'K','H','H','H', 'S','H','K','H',
  'K','H','H','K', 'S','H','H','H',
  'K','H','H','H', 'S','H','K','H',
  'K','H','K','H', 'S','H','H','S',
];

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  musicMasterGain = audioCtx.createGain();
  musicMasterGain.gain.value = 0.35;
  musicMasterGain.connect(audioCtx.destination);
}

function getBPM() {
  if (typeof game === 'undefined' || !game.running) return 128;
  const bpms = [110, 120, 132, 148, 168];
  return bpms[Math.min(game.level - 1, 4)];
}

function getStepDuration() {
  return 60 / getBPM() / 4;
}

function playNote(freq, time, duration, volume, type, dest) {
  if (!freq || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(volume || 0.12, time + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration * 0.9);
  osc.connect(gain);
  gain.connect(dest || musicMasterGain);
  osc.start(time);
  osc.stop(time + duration);
}

function playBass(freq, time, duration) {
  if (!freq || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(0.18, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration * 0.85);
  osc.connect(gain);
  gain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + duration);
}

function playKick(time) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);
  gain.gain.setValueAtTime(0.35, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
  osc.connect(gain);
  gain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + 0.25);
}

function playSnare(time) {
  if (!audioCtx) return;
  const bufferSize = audioCtx.sampleRate * 0.08;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.18, time);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
  const osc = audioCtx.createOscillator();
  const oscGain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(180, time);
  oscGain.gain.setValueAtTime(0.15, time);
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
  noise.connect(noiseGain); noiseGain.connect(musicMasterGain);
  osc.connect(oscGain); oscGain.connect(musicMasterGain);
  noise.start(time); osc.start(time);
  osc.stop(time + 0.1);
}

function playHihat(time) {
  if (!audioCtx) return;
  const bufferSize = audioCtx.sampleRate * 0.03;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const hp = audioCtx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.06, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
  noise.connect(hp); hp.connect(gain); gain.connect(musicMasterGain);
  noise.start(time);
}

function scheduleMusic() {
  if (!musicPlaying || !audioCtx) return;
  const lookahead = 0.15;
  while (nextNoteTime < audioCtx.currentTime + lookahead) {
    const step = currentStep % STEPS;
    const dur = getStepDuration();
    playNote(MELODY[step], nextNoteTime, dur * 1.8, 0.1, 'square');
    playNote(ARPS[step], nextNoteTime, dur * 0.8, 0.04, 'sine');
    playBass(BASS[step], nextNoteTime, dur * 1.5);
    const d = DRUMS[step];
    if (d === 'K') playKick(nextNoteTime);
    else if (d === 'S') playSnare(nextNoteTime);
    else if (d === 'H') playHihat(nextNoteTime);
    nextNoteTime += dur;
    currentStep++;
  }
  musicScheduler = setTimeout(scheduleMusic, 50);
}

function startMusic() {
  initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  musicPlaying = true;
  nextNoteTime = audioCtx.currentTime + 0.05;
  currentStep = 0;
  scheduleMusic();
  document.getElementById('musicToggle').classList.add('active');
  document.getElementById('mtLabel').textContent = 'Music ON';
}

function stopMusic() {
  musicPlaying = false;
  clearTimeout(musicScheduler);
  document.getElementById('musicToggle').classList.remove('active');
  document.getElementById('mtLabel').textContent = 'Music OFF';
}

function toggleMusic() {
  if (musicPlaying) stopMusic();
  else startMusic();
}

// Sound effects
const sfx = {
  capture() {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    playNote(NOTE.E5, t, 0.15, 0.13, 'sine', audioCtx.destination);
    playNote(NOTE.C5, t, 0.12, 0.08, 'sine', audioCtx.destination);
  },
  golden() {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    playNote(NOTE.C5, t,       0.1, 0.12, 'sine', audioCtx.destination);
    playNote(NOTE.E5, t+0.08,  0.1, 0.12, 'sine', audioCtx.destination);
    playNote(NOTE.G5, t+0.16,  0.2, 0.15, 'sine', audioCtx.destination);
  },
  bomb() {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.3);
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.4);
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.15, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const n = audioCtx.createBufferSource();
    n.buffer = buf;
    const ng = audioCtx.createGain();
    ng.gain.setValueAtTime(0.15, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    n.connect(ng); ng.connect(audioCtx.destination);
    n.start(t);
  },
  miss() {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.25);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.35);
  },
  levelUp() {
    initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const notes = [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5, NOTE.E5];
    notes.forEach((f, i) => {
      playNote(f, t + i * 0.1, 0.2, 0.14, 'square', audioCtx.destination);
      playNote(f, t + i * 0.1, 0.25, 0.08, 'sine', audioCtx.destination);
    });
  },
};
