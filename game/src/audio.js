// Sound, all synthesised with WebAudio: no audio file is loaded, so the game stays
// offline and the dossier lists no assets. The context is created on the first user
// gesture (a browser will not start audio before one) and every call before that is
// a no-op. The fire's crackle is a looping noise buffer whose gain follows the fire.

export function createAudio() {
  let context = null;
  let master = null;
  let crackle = null;
  let crackleGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      startCrackle();
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startCrackle() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    crackleGain = context.createGain();
    crackleGain.gain.value = 0;
    source.connect(filter);
    filter.connect(crackleGain);
    crackleGain.connect(master);
    source.start();
    crackle = source;
  }

  /** The fire's crackle follows its fuel: silent when the fire is out. */
  function setFireLevel(fuel) {
    if (!context || !crackleGain) return;
    crackleGain.gain.setTargetAtTime(fuel > 0 ? 0.05 + (fuel / 100) * 0.08 : 0, context.currentTime, 0.2);
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur);
  }

  function thump(freq, dur, vol) {
    if (!ensure()) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(dur);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() { ensure(); },
    setFireLevel,
    click() { tone(660, 0.06, 'triangle', 0.12); },
    chop() { thump(500, 0.09, 0.5); tone(140, 0.08, 'sine', 0.3, 70); },
    treeFall() { thump(220, 0.35, 0.5); tone(90, 0.3, 'sine', 0.25, 45); },
    pickup() { tone(520, 0.09, 'triangle', 0.2, 780); },
    eat() { thump(300, 0.07, 0.35); tone(220, 0.07, 'square', 0.08, 180); },
    craft() { tone(523, 0.1, 'triangle', 0.2); tone(784, 0.14, 'triangle', 0.2); },
    cook() { tone(392, 0.12, 'sine', 0.2, 523); tone(523, 0.16, 'sine', 0.18, 659); },
    feed() { thump(800, 0.12, 0.2); tone(180, 0.15, 'sine', 0.15, 320); },
    hurt() { tone(160, 0.25, 'sawtooth', 0.3, 60); },
    wolfGrowl() { tone(95, 0.5, 'sawtooth', 0.16, 70); },
    wolfDie() { tone(220, 0.4, 'sawtooth', 0.2, 50); },
    snare() { tone(880, 0.08, 'triangle', 0.15, 660); tone(660, 0.1, 'triangle', 0.12, 440); },
    dawn() { tone(392, 0.18, 'triangle', 0.2); tone(523, 0.18, 'triangle', 0.2); tone(659, 0.3, 'triangle', 0.22); },
    dusk() { tone(330, 0.2, 'triangle', 0.18); tone(262, 0.2, 'triangle', 0.18); tone(196, 0.35, 'triangle', 0.2); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.22), i * 140)); },
    lose() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.2), i * 170)); },
  };
}
