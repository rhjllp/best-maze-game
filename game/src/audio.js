// audio.js — every sound is synthesized with WebAudio: soft footsteps,
// a wall bump you can feel, oil and key chimes, the gate creaking open,
// and a small fanfare when the lantern reaches the exit. No audio files.

let context = null;
let masterGain = null;

export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  masterGain = context.createGain();
  masterGain.gain.value = 0.5;
  masterGain.connect(context.destination);
}

function tone({ freq, endFreq, type = 'sine', seconds = 0.2, volume = 0.2, delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(masterGain);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst({ seconds = 0.08, volume = 0.12, filterFreq = 900, delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(start);
}

export const sounds = {
  footstep(alternate) {
    noiseBurst({ seconds: 0.05, volume: 0.05, filterFreq: alternate ? 650 : 520 });
  },
  bumpWall() {
    tone({ freq: 92, endFreq: 58, type: 'triangle', seconds: 0.14, volume: 0.22 });
    noiseBurst({ seconds: 0.06, volume: 0.08, filterFreq: 420 });
  },
  pickUpOil() {
    tone({ freq: 880, seconds: 0.16, volume: 0.16 });
    tone({ freq: 1318, seconds: 0.24, volume: 0.14, delay: 0.07 });
  },
  pickUpKey() {
    tone({ freq: 1046, type: 'triangle', seconds: 0.14, volume: 0.18 });
    tone({ freq: 1568, type: 'triangle', seconds: 0.2, volume: 0.16, delay: 0.09 });
    tone({ freq: 2093, type: 'triangle', seconds: 0.3, volume: 0.12, delay: 0.18 });
  },
  gateOpens() {
    tone({ freq: 160, endFreq: 420, type: 'sawtooth', seconds: 0.55, volume: 0.06 });
    noiseBurst({ seconds: 0.4, volume: 0.05, filterFreq: 1400 });
    tone({ freq: 784, seconds: 0.3, volume: 0.14, delay: 0.35 });
  },
  gateLocked() {
    tone({ freq: 196, type: 'square', seconds: 0.12, volume: 0.07 });
    tone({ freq: 185, type: 'square', seconds: 0.16, volume: 0.07, delay: 0.13 });
  },
  reachExit() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((freq, i) => {
      tone({ freq, type: 'triangle', seconds: 0.42, volume: 0.18, delay: i * 0.11 });
    });
    noiseBurst({ seconds: 0.5, volume: 0.04, filterFreq: 5200, delay: 0.2 });
  },
  uiClick() {
    tone({ freq: 660, seconds: 0.07, volume: 0.1 });
  },
};
