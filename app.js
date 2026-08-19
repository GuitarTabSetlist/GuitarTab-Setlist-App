let loadedGrids = [];

// Playback state
let playLine = {
    block: 0,
    column: 0,
    playing: false,
    flow: 120,
    timer: null
};

// Playline DOM element
const playLineEl = document.getElementById("play-line");

/* ============================================================
   SOUND ENGINE
   ============================================================ */

// Create Audio Context
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// Master Gain
const masterGain = audioCtx.createGain();
masterGain.gain.value = 0.9;
masterGain.connect(audioCtx.destination);

// ============================================================
// GUITAR STRING ORDER
// ============================================================
const tuning = [
    64, // string 1: high E
    59, // string 2: B
    55, // string 3: G
    50, // string 4: D
    45, // string 5: A
    40  // string 6: low E
];

// ============================================================
// Envelope Settings
// ============================================================
const envelope = {
    attack: 0.005,
    decay: 0.08,
    sustain: 0.6,
    release: 0.25
};
// ============================================================
// Sound Types
// ============================================================
let currentSoundType = "electric_clean";

const soundTypes = {
    electric_clean:      { oscType: "sine",     gainBoost: 1.0 },
    electric_distortion: { oscType: "sine",     gainBoost: 1.0 }, // cleaned
    nylon:               { oscType: "triangle", gainBoost: 1.0 },
    piano:               { oscType: "sine",     gainBoost: 0.8 }
};

// ============================================================
// Convert string+fret → frequency
// ============================================================
function getFrequency(stringNum, fret) {
    const midi = tuning[stringNum] + fret;
    return 440 * Math.pow(2, (midi - 69) / 12);
}

/* ============================================================
   WAH FILTER (COCKED-WAH TONE)
   ============================================================ */
function createFixedWahFilter() {
    const wah = audioCtx.createBiquadFilter();
    wah.type = "bandpass";
    wah.frequency.value = 1450;
    wah.Q.value = 3.5;
    return wah;
}

/* ============================================================
   PALM MUTE FILTER
   ============================================================ */
function createPalmMuteFilter() {
    const pm = audioCtx.createBiquadFilter();
    pm.type = "lowpass";
    pm.frequency.value = 900;
    pm.Q.value = 0.7;
    return pm;
}

/* ============================================================
   ELECTRIC PINCH HARMONIC TONE
   ============================================================ */
function applyPinchHarmonicTone(freq) {
    return freq * 2.05;
}

/* ============================================================
   SHRED NOISE GENERATOR
   ============================================================ */
function playShredNoise() {
    const now = audioCtx.currentTime;

    const bufferSize = 2048;
    const noise = audioCtx.createScriptProcessor(bufferSize, 1, 1);

    noise.onaudioprocess = function(e) {
        const out = e.outputBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            out[i] = (Math.random() * 2 - 1) * 0.35;
        }
    };

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    noise.connect(gain);
    gain.connect(masterGain);

    setTimeout(() => noise.disconnect(), 300);
}

/* ============================================================
   INSTANT CHORD ENGINE
   ============================================================ */
function playChordInstant(stringFrets) {
    for (const sf of stringFrets) {
        const freq = getFrequency(sf.string, sf.fret);

        // Route through the guitar-mode engine
        playTechnique(freq, null, null, 1.0);
    }
}

/* ============================================================
   STACKED FRETS
   ============================================================ */
function playStackedFrets(stringNum, frets) {
    if (!Array.isArray(frets) || frets.length === 0) return;

    let delay = 0;
    for (const f of frets) {
        setTimeout(() => {
            playNormal(stringNum, f);
        }, delay);
        delay += 65;
    }
}

/* ============================================================
   PICKUP TONE SHIFT (NECK PICKUP)
   ============================================================ */
function applyNeckPickupTone(filterNode) {
    filterNode.type = "lowshelf";
    filterNode.frequency.value = 300;
    filterNode.gain.value = 4;
}

function playTechnique(freqStart, freqEnd = null, vibratoHz = null, gainBoost = 1.0, extraFilter = null) {
    switch (window.currentGuitarMode) {

        case "clean":
            playGuitarClean(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
            break;

        case "distortion":
            playGuitarDistortion(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
            break;

        case "pluck":
            playGuitarPluck(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
            break;

        default:
            playGuitarPluck(freqStart, freqEnd, vibratoHz, gainBoost, extraFilter);
            break;
    }
}

function playNote(stringNum, fret, gainBoost = 1.0) {
    const freq = getFrequency(stringNum, fret);

    const boost = soundTypes[currentSoundType].gainBoost * gainBoost;

    switch (window.currentGuitarMode) {
        case "clean":
            playGuitarClean(freq, null, null, boost);
            break;

        case "distortion":
            playGuitarDistortion(freq, null, null, boost);
            break;

        case "pluck":
            playGuitarPluck(freq, null, null, boost);
            break;

        default:
            playGuitarPluck(freq, null, null, boost); // default = pluck
            break;
    }
}


/* ============================================================
   Sound Type Switching
   ============================================================ */
function setSoundType(type) {
    if (soundTypes[type]) {
        currentSoundType = type;
        const btn = document.getElementById("sound-type-button");
        if (btn) btn.textContent = type.replace("_", " ");
    }
}

/* ============================================================
   TECHNIQUE ENGINE
   ============================================================ */

// Hammer-on
function playHammerOn(stringNum, fromFret, toFret) {
    if (!Number.isFinite(fromFret) || !Number.isFinite(toFret)) return;

    const freqA = getFrequency(stringNum, fromFret);
    const freqB = getFrequency(stringNum, toFret);

    // First note (soft)
    playTechnique(freqA, null, null, 1.2);

    // Hammer target (stronger)
    setTimeout(() => {
        playTechnique(freqB, null, null, 1.8);
    }, 55);
}

// Pull-off
function playPullOff(stringNum, fromFret, toFret) {
    if (!Number.isFinite(fromFret) || !Number.isFinite(toFret)) return;

    const freqA = getFrequency(stringNum, fromFret);
    const freqB = getFrequency(stringNum, toFret);

    // First note (strong)
    playTechnique(freqA, null, null, 1.8);

    // Pull target (soft)
    setTimeout(() => {
        playTechnique(freqB, null, null, 1.2);
    }, 55);
}

// Hammer/Pull sequence
function playHammerPullSequence(stringNum, sequence) {
    if (!sequence) return;

    // Parse frets out of the chain string: "0h2p0" → [0,2,0]
    const frets = sequence.match(/\d+/g)?.map(n => parseInt(n)) || [];
    if (frets.length < 2) return;

    let delay = 0;
    for (let i = 0; i < frets.length - 1; i++) {
        const from = frets[i];
        const to = frets[i + 1];

        if (!Number.isFinite(from) || !Number.isFinite(to)) continue;

        setTimeout(() => {
            if (to > from) {
                playHammerOn(stringNum, from, to);
            } else {
                playPullOff(stringNum, from, to);
            }
        }, delay);

        delay += 65; // adjust timing if needed
    }
}

// Bend
function playBend(stringNum, fret, semitones = 1) {
    if (!Number.isFinite(fret)) return;

    const base = getFrequency(stringNum, fret);
    const target = base * Math.pow(2, semitones / 12);

    playTechnique(base, target, null, 1.8);
}

// Release bend
function playRelease(stringNum, fret, semitones = 1) {
    if (!Number.isFinite(fret)) return;

    const base = getFrequency(stringNum, fret);
    const start = base * Math.pow(2, semitones / 12);

    playTechnique(start, base, null, 1.8);
}

// Bend + Release
function playBendRelease(stringNum, bendFret, releaseFret) {
    if (!Number.isFinite(bendFret) || !Number.isFinite(releaseFret)) return;

    playBend(stringNum, bendFret, 1);

    setTimeout(() => {
        playRelease(stringNum, releaseFret, 1);
    }, 180);
}

// Slide
function playSlide(stringNum, fromFret, toFret) {
    if (!Number.isFinite(fromFret) || !Number.isFinite(toFret)) return;

    const start = getFrequency(stringNum, fromFret);
    const end   = getFrequency(stringNum, toFret);

    playTechnique(start, end, null, 1.8);
}

// Ghost note
function playGhost(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    playTechnique(getFrequency(stringNum, fret), null, null, 0.6);
}

// Natural harmonic
function playNaturalHarmonic(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    const harmonicFreq = getFrequency(stringNum, fret) * 2;
    playTechnique(harmonicFreq, null, null, 1.4);
}

// Pinch harmonic
function playPinchHarmonic(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    const freq = getFrequency(stringNum, fret);
    const phFreq = applyPinchHarmonicTone(freq);

    playTechnique(phFreq, null, null, 1.5);
}

// Vibrato
function playVibrato(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    playTechnique(getFrequency(stringNum, fret), null, 6, 1.8);
}

// Long vibrato
function playVibratoSustain(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    playTechnique(getFrequency(stringNum, fret), null, 6, 2.0);
}

// HOLD sustain
function playHold(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    playTechnique(getFrequency(stringNum, fret), null, null, 2.0);
}

// Palm mute
function playPalmMute(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    const pm = createPalmMuteFilter();
    playTechnique(getFrequency(stringNum, fret), null, null, 1.0, pm);
}

// Wah
function playWah(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    const wah = createFixedWahFilter();
    playTechnique(getFrequency(stringNum, fret), null, null, 1.0, wah);
}

// Pickup tone
function playPickupTone(stringNum, fret) {
    if (!Number.isFinite(fret)) return;

    const filter = audioCtx.createBiquadFilter();
    applyNeckPickupTone(filter);

    playTechnique(getFrequency(stringNum, fret), null, null, 1.0, filter);
}

// Shred noise
function playShred() {
    playShredNoise();
}

// Stacked frets
function playStacked(stringNum, frets) {
    if (!Array.isArray(frets)) return;

    playStackedFrets(stringNum, frets);
}

// Instant chord
function playChord(stringFrets) {
    if (!Array.isArray(stringFrets)) return;

    playChordInstant(stringFrets);
}

/* ============================================================
   MASTER TECHNIQUE DISPATCHER
   ============================================================ */
function playTechniqueBlock(stringNum, fret, tech, meta) {

    const safeFret =
        Number.isFinite(fret) ? fret :
        Number.isFinite(meta?.fret) ? meta.fret :
        Number.isFinite(meta?.from) ? meta.from :
        Number.isFinite(meta?.to)   ? meta.to :
        null;

    if (
        tech !== "shred" &&
        tech !== "stacked" &&
        tech !== "chord" &&
        tech !== "hammerPullSeq"
    ) {
        if (!Number.isFinite(safeFret)) {
            console.warn("Technique skipped due to invalid fret:", tech, meta);
            return;
        }
    }

    switch (tech) {

        case "hammer":
            playHammerOn(stringNum, meta.from, meta.to);
            break;

        case "pull":
            playPullOff(stringNum, meta.from, meta.to);
            break;

        case "hammerPullSeq":
            // Parse the chain string into frets before playing
            playHammerPullSequence(stringNum, meta.sequence);
            break;

        case "bend":
            playBend(stringNum, safeFret, meta.semitones || 1);
            break;

        case "release":
            playRelease(stringNum, safeFret, meta.semitones || 1);
            break;

        case "bendRelease":
            playBendRelease(
                stringNum,
                meta.bendFret ?? safeFret,
                meta.releaseFret ?? safeFret,
                meta.semitones || 1
            );
            break;

        case "slideUp":
        case "slideDown":
            playSlide(stringNum, meta.from, meta.to);
            break;

        case "ghost":
            playGhost(stringNum, safeFret);
            break;

        case "harmonic":
            playNaturalHarmonic(stringNum, safeFret);
            break;

        case "pinch":
            playPinchHarmonic(stringNum, safeFret);
            break;

        case "vibrato":
            playVibrato(stringNum, safeFret);
            break;

        case "vibratoLong":
            playVibratoSustain(stringNum, safeFret);
            break;

        case "hold":
            playHold(stringNum, safeFret);
            break;

        case "palmMute":
            playPalmMute(stringNum, safeFret);
            break;

        case "wah":
            playWah(stringNum, safeFret);
            break;

        case "pickupTone":
            playPickupTone(stringNum, safeFret);
            break;

        case "shred":
            playShred();
            break;

        case "stacked":
            playStacked(stringNum, meta.frets);
            break;

        case "chord":
            playChord(meta.stringFrets);
            break;

        default:
            // Always play the actual fret if available
            if (Number.isFinite(safeFret)) {
                playNote(stringNum, safeFret);
            }
            break;
    }
}



/* ============================================================
   FIND PREVIOUS FRET IN COLUMN (for slides, hammer, pull)
   ============================================================ */

function findPrevFretBlock(stringNum, column, grid) {
    for (let c = column - 1; c >= 0; c--) {
        const cell = grid[stringNum][c];
        if (cell && cell.fret !== null) return cell.fret;
    }
    return null;
}

/* ============================================================
   DIAGNOSTIC PARSER
   ============================================================ */

function debug(msg) {
    console.log("%c[DEBUG] " + msg, "color:#00e1ff;font-weight:bold;");
}

/* ============================================================
   UNIVERSAL CLEANER
   ============================================================ */
function cleanTabText(raw) {
    return raw
        .replace(/Page\s+\d+\/\d+/gi, "")
        .replace(/gtr\d+/gi, "")
        .replace(/\|\:/g, "|")
        .replace(/\:\|/g, "|")
        .replace(/[ \t]+$/gm, "");
}

/* ============================================================
   UNIVERSAL TAB LINE DETECTOR
   ============================================================ */
function isTabLine(line) {
    const trimmed = line.trim();

    // Matches: eb|, Bb|, Gb|, Db|, Ab|, Eb|
    if (/^[A-Ga-g][b#]?\|/.test(trimmed)) return true;

    // Matches: |----- or |12---- etc.
    if (/^\|[-0-9hpbs~\\/()]+/.test(trimmed)) return true;

    return false;
}

/* ============================================================
   UNIVERSAL TAB PARSER
   ============================================================ */
function parseTab(rawText) {
    const cleaned = cleanTabText(rawText);
    const lines = cleaned.split("\n").map(l => l.trim());

    const blocks = [];
    let current = [];

    for (let line of lines) {

        if (isTabLine(line)) {
            current.push(line);

            if (current.length === 6) {
                blocks.push([...current]);
                current = [];
            }

            continue;
        }

        if (current.length > 0) {
            current = [];
        }
    }

    return blocks;
}

/* ============================================================
   SPLIT FRETS
   ============================================================ */
function splitFrets(numStr) {
    const result = [];
    let i = 0;

    while (i < numStr.length) {
        if (i + 1 < numStr.length) {
            const two = parseInt(numStr.substring(i, i + 2), 10);
            if (!Number.isNaN(two) && two <= 24) {
                result.push(two);
                i += 2;
                continue;
            }
        }

        const one = parseInt(numStr[i], 10);
        if (!Number.isNaN(one)) {
            result.push(one);
        }
        i++;
    }

    return result;
}

/* ============================================================
   MULTI-BLOCK PARSER
   ============================================================ */
function parseMultiBlocks(rawText) {
    const blocks = parseTab(rawText);

    const grids = blocks.map(block => blockToGrid(block));

    return grids;
}

/* ============================================================
   TECHNIQUE DETECTION HELPERS
   ============================================================ */

function detectHammerPullSequence(str) {
    const seq = [];
    let num = "";

    for (let i = 0; i < str.length; i++) {
        const ch = str[i];

        if (/\d/.test(ch)) {
            num += ch;
            continue;
        }

        if (num.length > 0) {
            seq.push(parseInt(num));
            num = "";
        }
    }

    if (num.length > 0) seq.push(parseInt(num));

    return seq.length >= 2 ? seq : null;
}

function detectStackedFrets(str) {
    if (/^\d{3}$/.test(str)) {
        return str.split("").map(n => parseInt(n));
    }
    return null;
}

function detectBendRelease(str) {
    const match = str.match(/b(\d+)b(\d+)/);
    if (!match) return null;
    return {
        bendFret: parseInt(match[1]),
        releaseFret: parseInt(match[2])
    };
}

/* ============================================================
   BLOCK → GRID PARSER 
   ============================================================ */

function splitFrets(numStr) {
    const result = [];
    let i = 0;

    while (i < numStr.length) {
        if (i + 1 < numStr.length) {
            const two = parseInt(numStr.substring(i, i + 2));
            if (two <= 24) {
                result.push(two);
                i += 2;
                continue;
            }
        }
        result.push(parseInt(numStr[i]));
        i++;
    }
    return result;
}

function blockToGrid(blockLines) {

    const tuning = blockLines.map(line => line.trim()[0].toLowerCase());

    const grid = [[], [], [], [], [], []];

    for (let s = 0; s < 6; s++) {

        const asciiLine = blockLines[s];

        const content = asciiLine.substring(
            asciiLine.indexOf("|") + 1,
            asciiLine.lastIndexOf("|")
        );

        let col = 0;

        for (let i = 0; i < content.length; i++) {

            const ch = content[i];

            if (!grid[s][col]) grid[s][col] = [];

            /* ============================================================
               MULTI-DIGIT FRETS
               ============================================================ */
            if (/\d/.test(ch)) {

                let num = ch;
                let j = i + 1;

                while (j < content.length && /\d/.test(content[j])) {
                    num += content[j++];
                }

                const frets = splitFrets(num);

                for (const f of frets) {
                    grid[s][col].push({
                        fret: f,
                        technique: "normal",
                        tuning: tuning[s]
                    });
                }

                i = j - 1;
                col++; // next ASCII column
                continue;
            }

            /* ============================================================
               HAMMER/PULL CHAINS
               ============================================================ */
            if (ch === "h" || ch === "p") {

                let seq = ch;
                let j = i + 1;

                while (
                    j < content.length &&
                    (/\d/.test(content[j]) || content[j] === "h" || content[j] === "p")
                ) {
                    seq += content[j++];
                }

                grid[s][col].push({
                    fret: null,
                    technique: "hammerPullSeq",
                    sequence: seq,
                    tuning: tuning[s]
                });

                i = j - 1;
                col++;
                continue;
            }

            /* ============================================================
               SLIDE
               ============================================================ */

            if (ch === "/" || ch === "\\") {
                const dir = ch === "/" ? "slideUp" : "slideDown";
                grid[s][col].push({
                    fret: null,
                    technique: dir,
                    tuning: tuning[s]
                });
                col++;
                continue;
            }

            /* ============================================================
               BEND
               ============================================================ */

            if (ch === "b") {
                grid[s][col].push({
                    fret: null,
                    technique: "bend",
                    tuning: tuning[s]
                });
                col++;
                continue;
            }

            /* ============================================================
               VIBRATO 
               ============================================================ */

            if (ch === "~") {
                grid[s][col].push({
                    fret: null,
                    technique: "vibrato",
                    tuning: tuning[s]
                });
                col++;
                continue;
            }

            /* ============================================================
               GHOST
               ============================================================ */

            if (ch === "x") {
                grid[s][col].push({
                    fret: null,
                    technique: "ghost",
                    tuning: tuning[s]
                });
                col++;
                continue;
            }

            /*  ============================================================
                HARMONIC
                ============================================================ */

            if (content.slice(i, i + 2) === "NH") {
                grid[s][col].push({
                    fret: null,
                    technique: "harmonic",
                    tuning: tuning[s]
                });
                i++;
                col++;
                continue;
            }

            /* ============================================================
               PINCH
               ============================================================ */

            if (content.slice(i, i + 2) === "PH") {
                grid[s][col].push({
                    fret: null,
                    technique: "pinch",
                    tuning: tuning[s]
                });
                i++;
                col++;
                continue;
            }

            /* ============================================================
               EMPTY CELL (still an array!)
               ============================================================ */
            grid[s][col].push(null);
            col++;
        }
    }

    return grid;
}

/* ============================================================
   MULTI-BLOCK PARSER
   ============================================================ */

function parseMultiBlocks(rawText) {
    return parseTab(rawText).map(block => blockToGrid(block));
}

/* ============================================================
   ASCII RENDERER
   ============================================================ */

function gridToAscii(grid) {
    const lines = [];

    for (let s = 0; s < 6; s++) {
        let line = "";

        for (let c = 0; c < grid[s].length; c++) {

            const cellGroup = grid[s][c];

            // Always treat column as array
            const cells = Array.isArray(cellGroup) ? cellGroup : [cellGroup];

            // Filter out null/undefined
            const realCells = cells.filter(cell => cell !== null && cell !== undefined);

            // ------------------------------------------------------------
            // EMPTY COLUMN
            // ------------------------------------------------------------
            if (realCells.length === 0) {
                line += "-";
                continue;
            }

            // ------------------------------------------------------------
            // STACKED NOTES (multiple frets in same column)
            // Example: 14-12
            // ------------------------------------------------------------
            const fretCells = realCells.filter(c => Number.isFinite(c.fret));

            if (fretCells.length > 1) {
                const stacked = fretCells.map(c => c.fret.toString()).join("-");
                line += stacked;
                continue;
            }

            // ------------------------------------------------------------
            // SINGLE CELL
            // ------------------------------------------------------------
            const cell = realCells[0];

            // Normal fret
            if (Number.isFinite(cell.fret)) {
                line += cell.fret.toString();
                continue;
            }

            // ------------------------------------------------------------
            // TECHNIQUES
            // ------------------------------------------------------------
            switch (cell.technique) {

                case "hammerPullSeq":
                    line += cell.sequence;
                    break;

                case "hammer":
                    line += "h";
                    break;

                case "pull":
                    line += "p";
                    break;

                case "bend":
                case "bendRelease":
                    line += "b";
                    break;

                case "slideUp":
                    line += "/";
                    break;

                case "slideDown":
                    line += "\\";
                    break;

                case "vibrato":
                    line += "~";
                    break;

                case "vibratoLong":
                    line += "~~~";
                    break;

                case "ghost":
                    line += "x";
                    break;

                case "harmonic":
                    line += "NH";
                    break;

                case "pinch":
                    line += "PH";
                    break;

                case "hold":
                    line += "HOLD";
                    break;

                case "palmMute":
                    line += "PM";
                    break;

                case "wah":
                    line += "wah";
                    break;

                case "pickupTone":
                    line += "PT";
                    break;

                case "shred":
                    line += "\\\\\\\\";
                    break;

                case "stacked":
                    line += cell.frets.join("");
                    break;

                default:
                    line += "-";
                    break;
            }
        }

        lines.push(line);
    }

    return lines.join("\n");
}


function renderTab(grids, container) {
    container.innerHTML = "";

    grids.forEach((grid, blockIndex) => {
        const asciiText = gridToAscii(grid);

        const pre = document.createElement("pre");
        pre.className = "ascii-block";
        pre.dataset.block = blockIndex;
        pre.textContent = asciiText;

        container.appendChild(pre);
    });
}

/* ============================================================
   UI + UTILITY INTEGRATION
   ============================================================ */

/* ============================================================
   DOM ELEMENTS
   ============================================================ */

const tabInput = document.getElementById("tab-input");
const loadBtn = document.getElementById("load-btn");
const tabContainer = document.getElementById("tab-container");

const playBtn = document.getElementById("play-btn");
const playIcon = document.getElementById("play-icon");
const pauseIcon = document.getElementById("pause-icon");

const soundTypeBtn = document.getElementById("sound-type-button");
const flowSliderEl = document.getElementById("flow-slider");

/* ============================================================
   SOUND TYPE BUTTON
   ============================================================ */

if (soundTypeBtn) {
    soundTypeBtn.addEventListener("click", () => {
        const types = Object.keys(soundTypes);
        const idx = types.indexOf(currentSoundType);
        const next = types[(idx + 1) % types.length];
        setSoundType(next);
    });
}

/* ============================================================
   LOAD TAB BUTTON
   ============================================================ */

if (loadBtn) {
    loadBtn.addEventListener("click", () => {
        const rawText = tabInput.value.trim();
        if (!rawText) return;

        loadedGrids = parseMultiBlocks(rawText);
        renderTab(loadedGrids, tabContainer);

        playLine.block = 0;
        playLine.column = 0;
        playLineEl.style.display = "none";
    });
}

/* ============================================================
   FLOW SLIDER
   ============================================================ */

if (flowSliderEl) {
    flowSliderEl.value = playLine.flow;

    flowSliderEl.addEventListener("input", () => {
        playLine.flow = parseInt(flowSliderEl.value);

        if (playLine.playing) {
            clearTimeout(playLine.timer);
            const dashTime = (60000 / playLine.flow) / 10;
            playLine.timer = setTimeout(stepPlayLine, dashTime);
        }
    });
}

// Move play line inside ASCII block 
function movePlayLine() {
    const blockEl = document.querySelector(`.ascii-block[data-block="${playLine.block}"]`);
    if (!blockEl) return;

    // Measure actual rendered width up to current column (accurate for digits)
    const span = document.createElement("span");
    span.style.visibility = "hidden";
    span.style.position = "absolute";
    span.style.whiteSpace = "pre";
    span.textContent = blockEl.textContent.split("\n")[0].slice(0, playLine.column);
    blockEl.appendChild(span);
    const x = span.getBoundingClientRect().width;
    blockEl.removeChild(span);

    // SCROLL‑SAFE positioning (offsetLeft/offsetTop NEVER change when scrolling)
    const blockOffsetLeft = blockEl.offsetLeft;
    const blockOffsetTop = blockEl.offsetTop;

    // Final position inside the tab container
    playLineEl.style.position = "absolute";
    playLineEl.style.left = (blockOffsetLeft + x) + "px";
    playLineEl.style.top = blockOffsetTop + "px";
    playLineEl.style.height = blockEl.offsetHeight + "px";
    playLineEl.style.width = "2px";
    playLineEl.style.background = "#ff3b3b";
    playLineEl.style.boxShadow = "0 0 6px #ff3b3b";
    playLineEl.style.display = "block";
}


function playColumn(blockIndex, columnIndex) {
    const block = loadedGrids[blockIndex];
    if (!block) return;

    for (let s = 0; s < 6; s++) {
        const cellGroup = block[s][columnIndex];
        if (!cellGroup) continue;

        const cells = Array.isArray(cellGroup) ? cellGroup : [cellGroup];

        for (const cell of cells) {
            const stringNum = s;
            const tech = cell.technique || "normal";
            const prevFret = findPrevFretBlock(stringNum, columnIndex, block);

            const meta = {};

            if (tech === "normal") {
                if (Number.isFinite(cell.fret)) {
                    playNote(stringNum, cell.fret);
                }
                continue;
            }

            if (tech === "hammer" || tech === "pull" || tech === "slideUp" || tech === "slideDown") {
                meta.from =
                    Number.isFinite(cell.from) ? cell.from :
                    Number.isFinite(prevFret)   ? prevFret :
                    Number.isFinite(cell.fret)  ? cell.fret :
                    0;

                meta.to =
                    Number.isFinite(cell.to)   ? cell.to :
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;
            }

            if (tech === "hammerPullSeq") {
                meta.sequence = cell.sequence;
            }

            if (tech === "bend" || tech === "release") {
                const baseFret =
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(cell.from) ? cell.from :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;

                meta.fret = baseFret;
                meta.semitones = cell.semitones || 1;
            }

            if (tech === "vibrato" || tech === "harmonic" || tech === "ghost" || tech === "pinch") {
                const baseFret =
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;

                meta.fret = baseFret;
            }

            const safeFret =
                Number.isFinite(cell.fret) ? cell.fret :
                Number.isFinite(meta.fret) ? meta.fret :
                Number.isFinite(meta.from) ? meta.from :
                Number.isFinite(meta.to)   ? meta.to :
                Number.isFinite(prevFret)  ? prevFret :
                0;

            playTechniqueBlock(stringNum, safeFret, tech, meta);
        }
    }
}


// Play one column
function stepPlayLine() {
    if (!playLine.playing) return;

    const grid = loadedGrids[playLine.block];

    // End of block → next block
    if (!grid || playLine.column >= grid[0].length) {
        playLine.block++;
        playLine.column = 0;

        if (playLine.block >= loadedGrids.length) {
            stopPlay();
            return;
        }
    }

    const block = loadedGrids[playLine.block];

    movePlayLine();

    const col = playLine.column;

    for (let s = 0; s < 6; s++) {

        const cellGroup = block[s][col];

        const cells = Array.isArray(cellGroup) ? cellGroup : [cellGroup];

        const realCells = cells.filter(c => c !== null && c !== undefined);

        if (realCells.length === 0) {
            continue;
        }

        for (const cell of realCells) {

            const stringNum = s;
            const tech = cell.technique || "normal";

            const prevFret = findPrevFretBlock(stringNum, col, block);

            const meta = {};

            // NORMAL NOTE
            if (tech === "normal") {
                if (Number.isFinite(cell.fret)) {
                    playNote(stringNum, cell.fret);
                }
                continue;
            }

            // HAMMER / PULL / SLIDE
            if (tech === "hammer" || tech === "pull" || tech === "slideUp" || tech === "slideDown") {
                meta.from =
                    Number.isFinite(cell.from) ? cell.from :
                    Number.isFinite(prevFret)   ? prevFret :
                    Number.isFinite(cell.fret)  ? cell.fret :
                    0;

                meta.to =
                    Number.isFinite(cell.to)   ? cell.to :
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;
            }

            // HAMMER/PULL SEQUENCE
            if (tech === "hammerPullSeq") {
                meta.sequence = cell.sequence;
            }

            // BEND / RELEASE
            if (tech === "bend" || tech === "release") {
                const baseFret =
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(cell.from) ? cell.from :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;

                meta.fret = baseFret;
                meta.semitones = cell.semitones || 1;
            }

            // VIBRATO / HARMONIC / GHOST / PINCH
            if (tech === "vibrato" || tech === "harmonic" || tech === "ghost" || tech === "pinch") {
                const baseFret =
                    Number.isFinite(cell.fret) ? cell.fret :
                    Number.isFinite(prevFret)  ? prevFret :
                    0;

                meta.fret = baseFret;
            }

            // SAFE FRET
            const safeFret =
                Number.isFinite(cell.fret) ? cell.fret :
                Number.isFinite(meta.fret) ? meta.fret :
                Number.isFinite(meta.from) ? meta.from :
                Number.isFinite(meta.to)   ? meta.to :
                Number.isFinite(prevFret)  ? prevFret :
                0;

            playTechniqueBlock(stringNum, safeFret, tech, meta);
        }
    }

    playLine.column++;

    const dashTime = (60000 / playLine.flow) / 10;
    playLine.timer = setTimeout(stepPlayLine, dashTime);
}

// ------------------------------------------------------------
// Start Play (resume-safe)
// ------------------------------------------------------------
function startPlay() {
    if (!loadedGrids) return;
    if (playLine.playing) return;

    playLine.playing = true;

    const dashTime = (60000 / playLine.flow) / 10;
    playLine.timer = setTimeout(stepPlayLine, dashTime);

    playIcon.style.display = "none";
    pauseIcon.style.display = "block";
}

// ------------------------------------------------------------
// Pause Play (freeze position)
// ------------------------------------------------------------
function pausePlay() {
    playLine.playing = false;
    clearTimeout(playLine.timer);

    playIcon.style.display = "block";
    pauseIcon.style.display = "none";
}

// ------------------------------------------------------------
// Stop Play (reset everything)
// ------------------------------------------------------------
function stopPlay() {
    playLine.playing = false;
    clearTimeout(playLine.timer);

    playLine.block = 0;
    playLine.column = 0;

    playLineEl.style.display = "none";

    playIcon.style.display = "block";
    pauseIcon.style.display = "none";
}


/* ============================================================
   PLAY BUTTON
   ============================================================ */

if (playBtn) {
    playBtn.addEventListener("click", togglePlay);
}

/* ============================================================
   SPACEBAR HOTKEY
   ============================================================ */

document.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
    }
});

function togglePlay() {
    if (!loadedGrids.length) return;

    if (playLine.playing) {
        pausePlay();
    } else {
        startPlay();
    }
}


/* ============================================================
   CLICK-TO-PLAY
   ============================================================ */

document.addEventListener("click", (e) => {
    let el = e.target;
    while (el && !el.classList?.contains("ascii-block")) {
        el = el.parentNode;
    }
    if (!el) return;

    const blockIndex = parseInt(el.dataset.block);

    const blockText = el.textContent || "";
    const firstLine = blockText.split("\n")[0] || "";

    const rect = el.getBoundingClientRect();
    const clickX = e.clientX - rect.left;

    const span = document.createElement("span");
    span.style.visibility = "hidden";
    span.style.position = "absolute";
    span.style.whiteSpace = "pre";
    el.appendChild(span);

    let colIndex = 0;
    for (let c = 0; c <= firstLine.length; c++) {
        span.textContent = firstLine.slice(0, c);
        const w = span.getBoundingClientRect().width;
        if (w >= clickX) {
    colIndex = Math.max(0, c - 1); // shift back one column
    break;
}
    }

    el.removeChild(span);

    playLine.block = blockIndex;
    playLine.column = colIndex;

    movePlayLine();
    startPlay();
});

/* ============================================================
   AUTO RESUME AUDIO CONTEXT
   ============================================================ */

document.addEventListener("click", () => {
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }
});

/* ============================================================
   SCROLL BEHAVIOR — KEEP PLAYLINE VISIBLE
   ============================================================ */

document.addEventListener("scroll", () => {
    if (playLine.playing) movePlayLine();
});

/* ============================================================
   INITIAL UI STATE
   ============================================================ */

playIcon.style.display = "block";
pauseIcon.style.display = "none";
playLineEl.style.display = "none";
