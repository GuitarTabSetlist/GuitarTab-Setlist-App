window.playGuitarDistortion = function(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter) {
    playUnifiedSoundDistortion(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
};

function playUnifiedSoundDistortion(freqStart, freqEnd = null, vibratoHz = null, gainBoost = 1.0, extraFilter = null) {
    const now = audioCtx.currentTime;


    // ------------------------------------------------------------
    // CLEANER HARMONICS
    // ------------------------------------------------------------
    function createUltraCleanOsc(freq) {
        const real = new Float32Array([
            0,
            1.00, 0.22, 0.12, 0.065, 0.035, 0.018, 0.009, 0.0045, 0.0022,
            0.0013, 0.0009, 0.00065, 0.00048, 0.00036, 0.00028, 0.00022,
            0.00017, 0.00013, 0.00010, 0.00008, 0.00006, 0.000045,
            0.000035, 0.000028, 0.000022, 0.000018, 0.000014,
            0.000011, 0.000009, 0.000007
        ]);

        const imag = new Float32Array(real.length);
        const wave = audioCtx.createPeriodicWave(real, imag);

        const osc = audioCtx.createOscillator();
        osc.setPeriodicWave(wave);
        osc.frequency.value = freq;

        return osc;
    }

    function createCleanMidOsc(freq) {
        const real = new Float32Array([
            0,
            1.00, 0.36, 0.19, 0.11, 0.07, 0.040, 0.022, 0.013, 0.008,
            0.0050, 0.0038, 0.0028, 0.0022, 0.0017, 0.0013, 0.0010,
            0.0008, 0.0006, 0.00050, 0.00040, 0.00032, 0.00025,
            0.00020, 0.00016, 0.00012, 0.00009, 0.00007, 0.00005,
            0.00004
        ]);
        const imag = new Float32Array(real.length);
        const wave = audioCtx.createPeriodicWave(real, imag);
        const osc = audioCtx.createOscillator();
        osc.setPeriodicWave(wave);
        osc.frequency.value = freq;
        return osc;
    }

    // ------------------------------------------------------------
    // HARMONIC STACK
    // ------------------------------------------------------------
    const osc1 = createUltraCleanOsc(freqStart);
    const osc2 = createUltraCleanOsc(freqStart * 2);
    const osc3 = createUltraCleanOsc(freqStart * 3);
    const osc4 = createUltraCleanOsc(freqStart * 4);
    const oscMid = createCleanMidOsc(freqStart * 1.5);

    const g1 = audioCtx.createGain(); g1.gain.value = 0.9;
    const g2 = audioCtx.createGain(); g2.gain.value = 0.40;
    const g3 = audioCtx.createGain(); g3.gain.value = 0.22;
    const g4 = audioCtx.createGain(); g4.gain.value = 0.12;
    const gMid = audioCtx.createGain(); gMid.gain.value = 0.30;

    // ------------------------------------------------------------
    // STRING SNAP NOISE
    // ------------------------------------------------------------
    const snapNoise = audioCtx.createBufferSource();
    const noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.02, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.04;
    snapNoise.buffer = noiseBuffer;

    const snapGain = audioCtx.createGain();
    snapGain.gain.setValueAtTime(0, now);
    snapGain.gain.linearRampToValueAtTime(0.10, now + 0.003);
    snapGain.gain.linearRampToValueAtTime(0.0, now + 0.030);

    snapNoise.connect(snapGain);

    // ------------------------------------------------------------
    // BODY RESONANCE
    // ------------------------------------------------------------
    const body = audioCtx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 220;
    body.Q.value = 1.2;
    body.gain.value = 4;

    snapGain.connect(body);

    // ------------------------------------------------------------
    // DISTORTION CHAIN
    // ------------------------------------------------------------
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 105;

    const distortion = audioCtx.createWaveShaper();
    distortion.curve = makeSlipknotCurve(200);
    distortion.oversample = "2x";

    function makeSlipknotCurve(amount) {
        const n = 100;
        const curve = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            const x = (i * 2 / n) - 1;
            const harsh = Math.sign(x) * Math.pow(Math.abs(x), 2.24);
            curve[i] = harsh / (1 + Math.abs(harsh) * (1 / (amount / 100)));
        }
        return curve;
    }

    const pickNoise = audioCtx.createBufferSource();
    const pickBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.01, audioCtx.sampleRate);
    const pn = pickBuf.getChannelData(0);
    for (let i = 0; i < pn.length; i++) pn[i] = (Math.random() * 2 - 1) * 0.12;
    pickNoise.buffer = pickBuf;

    const pickGain = audioCtx.createGain();
    pickGain.gain.setValueAtTime(0, now);
    pickGain.gain.linearRampToValueAtTime(0.20, now + 0.002);
    pickGain.gain.linearRampToValueAtTime(0.0, now + 0.020);

    pickNoise.connect(pickGain);

    const chaosBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.03, audioCtx.sampleRate);
    const cd = chaosBuf.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() * 2 - 1) * 0.05;

    const chaosNoise = audioCtx.createBufferSource();
    chaosNoise.buffer = chaosBuf;

    const chaosFilter = audioCtx.createBiquadFilter();
    chaosFilter.type = "bandpass";
    chaosFilter.frequency.value = 5800;
    chaosFilter.Q.value = 3.0;

    chaosNoise.connect(chaosFilter);

    const fizz = audioCtx.createBiquadFilter();
    fizz.type = "highshelf";
    fizz.frequency.value = 4500;
    fizz.gain.value = 8.0;

    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7200;

    const bass = audioCtx.createBiquadFilter();
    bass.type = "lowshelf";
    bass.frequency.value = 110;
    bass.gain.value = 6;

    // ------------------------------------------------------------
    // BOOSTERS
    // ------------------------------------------------------------
    const distBoost = audioCtx.createGain();
    distBoost.gain.value = 1.0;

    const fizzBoost = audioCtx.createGain();
    fizzBoost.gain.value = 1.0;

    const masterBoost = audioCtx.createGain();
    masterBoost.gain.value = 1.0;

    // ------------------------------------------------------------
    // GAIN ENVELOPE
    // ------------------------------------------------------------
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.003, now);
    gainNode.gain.linearRampToValueAtTime(0.85 * gainBoost, now + 0.010);
    gainNode.gain.linearRampToValueAtTime(0.60 * gainBoost, now + 0.12);
    gainNode.gain.linearRampToValueAtTime(0.003, now + 1.2);

    // ------------------------------------------------------------
    // CONNECT CHAIN
    // ------------------------------------------------------------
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

    body.connect(hp);
    hp.connect(distortion);

    pickGain.connect(distortion);
    chaosFilter.connect(distortion);

    distortion.connect(distBoost);
    distBoost.connect(fizz);
    fizz.connect(lp);
    lp.connect(bass);
    bass.connect(fizzBoost);
    fizzBoost.connect(masterBoost);
    masterBoost.connect(gainNode);

    gainNode.connect(masterGain);

    // ------------------------------------------------------------
    // START
    // ------------------------------------------------------------
    snapNoise.start(now);
    snapNoise.stop(now + 0.04);

    pickNoise.start(now);
    pickNoise.stop(now + 0.03);

    chaosNoise.start(now);
    chaosNoise.stop(now + 0.05);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc4.start(now);
    oscMid.start(now);

    const stopTime = now + 1.2;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
    osc4.stop(stopTime);
    oscMid.stop(stopTime);
}