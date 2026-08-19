window.playGuitarPluck = function(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter) {
    playUnifiedSoundPluck(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
};

function playUnifiedSoundPluck(freqStart, freqEnd = null, vibratoHz = null, gainBoost = 1.0, extraFilter = null) {
    const now = audioCtx.currentTime;

   function createUltraCleanOsc(freq) {
        const real = new Float32Array([
            0,
            1.00, 0.32, 0.18, 0.10, 0.06, 0.03, 0.015, 0.008, 0.004,
            0.002, 0.0015, 0.0012, 0.0010, 0.0008, 0.0006, 0.0005,
            0.0004, 0.0003, 0.00025, 0.00020, 0.00015, 0.00012,
            0.00010, 0.00008, 0.00006, 0.00005, 0.00004, 0.00003,
            0.00002, 0.00001
        ]);

        const imag = new Float32Array(real.length);
        const wave = audioCtx.createPeriodicWave(real, imag, { disableNormalization: false });

        const osc = audioCtx.createOscillator();
        osc.setPeriodicWave(wave);

        // micro-detune (real guitar string movement)
        osc.frequency.value = freq * (1 + (Math.random() * 0.0009 - 0.00045));

        return osc;
    }

    function createCleanBassOsc(freq) {
        const real = new Float32Array([
            0,
            1.00, 0.25, 0.12, 0.06, 0.03, 0.015, 0.008, 0.004, 0.002,
            0.0015, 0.0012, 0.0010, 0.0008, 0.0006, 0.0005, 0.0004,
            0.0003, 0.00025, 0.00020, 0.00015, 0.00012, 0.00010,
            0.00008, 0.00006, 0.00005, 0.00004, 0.00003, 0.00002,
            0.00001, 0.000005
        ]);

        const imag = new Float32Array(real.length);
        const wave = audioCtx.createPeriodicWave(real, imag, { disableNormalization: false });

        const osc = audioCtx.createOscillator();
        osc.setPeriodicWave(wave);

        // micro-detune for bass string
        osc.frequency.value = freq * (1 + (Math.random() * 0.0007 - 0.00035));

        return osc;
    }

function createUltraCleanPluckOsc(freq) {
    const real = new Float32Array([
        0,
        1.00, 0.38, 0.20, 0.12, 0.07, 0.04, 0.020, 0.012, 0.007,
        0.004, 0.0030, 0.0024, 0.0020, 0.0016, 0.0013, 0.0010,
        0.0008, 0.0006, 0.0005, 0.0004, 0.0003, 0.00025, 0.00020,
        0.00015, 0.00012, 0.00010, 0.00008, 0.00006, 0.00004,
        0.00002
    ]);

    const imag = new Float32Array(real.length);
    const wave = audioCtx.createPeriodicWave(real, imag, { disableNormalization: false });

    const osc = audioCtx.createOscillator();
    osc.setPeriodicWave(wave);

    // micro-detune for pluck realism
    osc.frequency.value = freq * (1 + (Math.random() * 0.0007 - 0.00035));

    return osc;
}

    // --- TREBLE HARMONIC STACK ---
    const osc1 = createUltraCleanOsc(freqStart);
    const osc2 = createUltraCleanOsc(freqStart * 2);
    const osc3 = createUltraCleanOsc(freqStart * 3);
    const osc4 = createUltraCleanOsc(freqStart * 4);

    // --- BASS OSCILLATOR ---
    const bassOsc = createCleanBassOsc(freqStart);
    const bassGain = audioCtx.createGain();
    bassGain.gain.value = 0.55; // nylon-electric bass balance

    // Harmonic volumes
    const g1 = audioCtx.createGain(); g1.gain.value = 1.0;
    const g2 = audioCtx.createGain(); g2.gain.value = 0.45;
    const g3 = audioCtx.createGain(); g3.gain.value = 0.25;
    const g4 = audioCtx.createGain(); g4.gain.value = 0.15;

    // --- BODY RESONANCE ---
    const body = audioCtx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 310;   
    body.Q.value = 1.4;
    body.gain.value = 3.5;

    // --- REMOVE BASS MUD ---
    const noBass = audioCtx.createBiquadFilter();
    noBass.type = "highpass";
    noBass.frequency.value = 300;

    // --- REDUCED TREBLE  ---
    const clarity = audioCtx.createBiquadFilter();
    clarity.type = "highshelf";
    clarity.frequency.value = 2400;
    clarity.gain.value = 1.4;

    // --- BASS SMOOTHING ---
    const bassSmooth = audioCtx.createBiquadFilter();
    bassSmooth.type = "lowpass";
    bassSmooth.frequency.value = 240;
    bassSmooth.Q.value = 0.7;

    // --- BASS EQ ---
    const bassEQ = audioCtx.createBiquadFilter();
    bassEQ.type = "lowshelf";
    bassEQ.frequency.value = 160;
    bassEQ.gain.value = -2.0;

    // --- STRING DECAY ---
    const decay = audioCtx.createGain();
    decay.gain.setValueAtTime(1.0, now);
    decay.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

// --- CLEAN GUITAR PLUCK SNAP ---
const gainNode = audioCtx.createGain();
gainNode.gain.setValueAtTime(0, now);
// lighter snap (same timing)
gainNode.gain.linearRampToValueAtTime(0.78 * gainBoost, now + 0.008);

// lighter settle (same timing)
gainNode.gain.linearRampToValueAtTime(0.58 * gainBoost, now + 0.060);

// same decay
gainNode.gain.linearRampToValueAtTime(0, now + 1.3);

    // --- CONNECT TREBLE HARMONICS ---
    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    osc4.connect(g4);

    g1.connect(body);
    g2.connect(body);
    g3.connect(body);
    g4.connect(body);

    // --- CONNECT BASS ---
    bassOsc.connect(bassGain);
    bassGain.connect(bassSmooth);
    bassSmooth.connect(bassEQ);
    bassEQ.connect(body);

    // --- FINAL CHAIN ---
    body.connect(noBass);
    noBass.connect(clarity);
    clarity.connect(decay);
    decay.connect(gainNode);
    gainNode.connect(masterGain);

    // --- START OSCILLATORS ---
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc4.start(now);
    bassOsc.start(now);

    const stopTime = now + 1.3;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
    osc4.stop(stopTime);
    bassOsc.stop(stopTime);
}