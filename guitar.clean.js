window.playGuitarClean = function(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter) {
    playUnifiedSoundClean(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
};

function playUnifiedSoundClean(freqStart, freqEnd = null, vibratoHz = null, gainBoost = 1.0, extraFilter = null) {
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
        osc.frequency.value = freq * (1 + (Math.random() * 0.0004 - 0.0002));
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
        osc.frequency.value = freq * (1 + (Math.random() * 0.0004 - 0.0002));
        return osc;
    }

    function createCleanMidOsc(freq) {
        const real = new Float32Array([
            0,
            1.00, 0.40, 0.22, 0.14, 0.09, 0.05, 0.028, 0.016, 0.010,
            0.0060, 0.0045, 0.0035, 0.0028, 0.0022, 0.0018, 0.0014,
            0.0011, 0.0009, 0.0007, 0.00055, 0.00045, 0.00035,
            0.00028, 0.00022, 0.00018, 0.00014, 0.00011, 0.00008,
            0.00006, 0.00004
        ]);

        const imag = new Float32Array(real.length);
        const wave = audioCtx.createPeriodicWave(real, imag, { disableNormalization: false });

        const osc = audioCtx.createOscillator();
        osc.setPeriodicWave(wave);
        osc.frequency.value = freq * (1 + (Math.random() * 0.0004 - 0.0002));
        return osc;
    }

    // --- HARMONIC STACK ---
    const osc1 = createUltraCleanOsc(freqStart);
    const osc2 = createUltraCleanOsc(freqStart * 2);
    const osc3 = createUltraCleanOsc(freqStart * 3);
    const osc4 = createUltraCleanOsc(freqStart * 4);

    const oscMid = createCleanMidOsc(freqStart * 1.5);

    // Harmonic volumes
    const g1 = audioCtx.createGain(); g1.gain.value = 1.0;
    const g2 = audioCtx.createGain(); g2.gain.value = 0.45;
    const g3 = audioCtx.createGain(); g3.gain.value = 0.25;
    const g4 = audioCtx.createGain(); g4.gain.value = 0.15;

    const gMid = audioCtx.createGain(); gMid.gain.value = 0.35;

    // --- STRING SNAP NOISE ---
    const snapNoise = audioCtx.createBufferSource();
    const noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.02, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.04;
    }

    snapNoise.buffer = noiseBuffer;

    const snapGain = audioCtx.createGain();
    snapGain.gain.setValueAtTime(0, now);
    snapGain.gain.linearRampToValueAtTime(0.12, now + 0.003);
    snapGain.gain.linearRampToValueAtTime(0.0, now + 0.030);

    snapNoise.connect(snapGain);

    // --- BODY RESONANCE ---
    const body = audioCtx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 220;
    body.Q.value = 1.2;
    body.gain.value = 5;

    snapGain.connect(body);

    // --- REMOVE BASS MUD ---
    const noBass = audioCtx.createBiquadFilter();
    noBass.type = "highpass";
    noBass.frequency.value = 300;

    // --- REDUCED TREBLE ---
    const clarity = audioCtx.createBiquadFilter();
    clarity.type = "highshelf";
    clarity.frequency.value = 2400;
    clarity.gain.value = 1.4;

    // --- MID CLEANER ---
    const midClean = audioCtx.createBiquadFilter();
    midClean.type = "peaking";
    midClean.frequency.value = 850;
    midClean.Q.value = 1.0;
    midClean.gain.value = -3.5;

    // --- MID-LOW CLEANER ---
    const midLowClean = audioCtx.createBiquadFilter();
    midLowClean.type = "peaking";
    midLowClean.frequency.value = 480;
    midLowClean.Q.value = 1.1;
    midLowClean.gain.value = -2.0;

    // --- HIGH-BAND COMPRESSOR ---
    const shimmerComp = audioCtx.createDynamicsCompressor();
    shimmerComp.threshold.value = -32;
    shimmerComp.knee.value = 18;
    shimmerComp.ratio.value = 2.5;
    shimmerComp.attack.value = 0.008;
    shimmerComp.release.value = 0.120;

    // --- PLUCK ENVELOPE ---
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.75 * gainBoost, now + 0.015);
    gainNode.gain.linearRampToValueAtTime(0.60 * gainBoost, now + 0.15);
    gainNode.gain.linearRampToValueAtTime(0, now + 1.2);

    // --- CONNECT HARMONICS ---
    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    osc4.connect(g4);
    oscMid.connect(gMid);

    g1.connect(body);
    g2.connect(body);
    g3.connect(body);
    g4.connect(body);
    gMid.connect(body);

    // --- EQ + COMPRESSOR CHAIN ---
    body.connect(noBass);
    noBass.connect(clarity);
    clarity.connect(midClean);
    midClean.connect(midLowClean);
    midLowClean.connect(shimmerComp);

    shimmerComp.connect(gainNode);
    gainNode.connect(masterGain);

    // --- START ---
    snapNoise.start(now);
    snapNoise.stop(now + 0.04);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc4.start(now);
    oscMid.start(now);

    const stopTime = now + 1.3;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
    osc4.stop(stopTime);
    oscMid.stop(stopTime);
}

