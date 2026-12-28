const symbols = ["cherry", "bell", "melon", "diamond", "seven"];
// Lower payout symbols are more common; higher payout symbols are rarer.
const symbolWeights = {
    'cherry': 29,
    'melon': 29,
    'bell': 17,
    'diamond': 17,
    'seven': 8
};
// Payout of a 3-symbol line, as a multiple of the bet.
// Check the overall return with "node tools/check-odds.js" after changing these.
const symbolBaseMultiplier = { 'cherry': 0.6, 'melon': 0.6, 'bell': 1.3, 'diamond': 1.3, 'seven': 5.5 };
const totalSymbolWeight = symbols.reduce((sum, sym) => sum + (symbolWeights[sym] || 0), 0);
const ROWS = 3;
const COLS = 5;
const MAX_STACK_PATTERNS = 20;
let isSpinning = false;
let isPatternTestModeEnabled = false;

function setPatternTestButtonsVisible(visible) {
    const testButtons = document.querySelectorAll('.pattern-test-btn');
    testButtons.forEach((btn) => {
        btn.classList.toggle('is-visible', visible);
    });
}

function getWeightedRandomSymbol() {
    const roll = Math.random() * totalSymbolWeight;
    let cumulative = 0;

    for (const sym of symbols) {
        cumulative += symbolWeights[sym] || 0;
        if (roll < cumulative) return sym;
    }

    // Fallback for edge cases caused by floating point precision.
    return symbols[symbols.length - 1];
}

// ---------- Reels ----------
// Each reel is a strip one cell taller than the window. When it has moved down
// by a cell, the bottom cell goes back on top with the next symbol. Symbols only
// ever change up there, out of sight.
const SPIN_SPEED = 24;    // cells per second
const SPIN_UP = 120;      // how fast the reels get there
let reels = [];
let lastFrame = 0;
let shownGrid = null;     // the symbols of a grid that is standing still

function createCell(symbol) {
    const cell = document.createElement('div');
    cell.className = 'slot-cell';
    cell.innerHTML = iconSVG(symbol);
    return cell;
}

function buildReels() {
    const grid = document.getElementById('slotGrid');
    grid.innerHTML = '';

    reels = Array.from({ length: COLS }, (_, c) => {
        const column = document.createElement('div');
        column.className = 'reel-column';
        const strip = document.createElement('div');
        strip.className = 'reel-strip';

        strip.append(createCell(getWeightedRandomSymbol()));
        for (let r = 0; r < ROWS; r++) {
            strip.append(createCell(shownGrid[r][c]));
        }

        column.append(strip);
        grid.append(column);
        return { strip, offset: 0, speed: 1, next: [], stop: null };
    });
}

function moveReel(reel, distance) {
    reel.offset += distance;
    while (reel.offset >= 1) {
        reel.offset -= 1;
        const cell = reel.strip.lastElementChild;
        cell.innerHTML = iconSVG(reel.next.shift() || getWeightedRandomSymbol());
        reel.strip.prepend(cell);
    }
    reel.strip.style.transform = `translateY(calc(${reel.offset - 1} * var(--cell)))`;
}

function runReels(now) {
    if (reels.length === 0) return;
    const seconds = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    for (const reel of reels) {
        if (reel.stop) {
            // Slow down evenly and end exactly on the result
            const { distance, duration } = reel.stop;
            reel.stop.time = Math.min(duration, reel.stop.time + seconds);
            const left = 1 - reel.stop.time / duration;
            const travelled = distance * (1 - left * left);
            const ended = left === 0;
            moveReel(reel, ended ? distance - reel.stop.travelled + 1e-9 : travelled - reel.stop.travelled);
            reel.stop.travelled = travelled;
            if (ended) {
                const { done } = reel.stop;
                reel.stop = null;
                reel.speed = 0;
                reel.offset = 0;
                moveReel(reel, 0);
                done();
            }
        } else if (reel.speed) {
            reel.speed = Math.min(SPIN_SPEED, reel.speed + SPIN_UP * seconds);
            moveReel(reel, reel.speed * seconds);
        }
    }

    requestAnimationFrame(runReels);
}

function startReels() {
    buildReels();
    lastFrame = performance.now();
    requestAnimationFrame(runReels);
}

function stopReel(reel, column, done) {
    // The result comes in from the top, bottom row first, then one spare cell
    reel.next = [column[2], column[1], column[0]];
    const distance = ROWS + 1 - reel.offset;
    reel.stop = { distance, duration: (2 * distance) / reel.speed, time: 0, travelled: 0, done };
}

function updateSymbolValues() {
    const betInput = parseFloat(document.getElementById('bet').value);
    const betAmount = Number.isFinite(betInput) ? betInput : 0;
    const symbols_list = ['cherry', 'melon', 'bell', 'diamond', 'seven'];
    
    const spans = document.querySelectorAll('#symbolValues .symbol-credit');
    spans.forEach((span, idx) => {
        // Display value for one symbol; payout patterns still apply their own multipliers.
        const credit = betAmount * (symbolBaseMultiplier[symbols_list[idx]] / 3);
        span.textContent = credit.toFixed(2);
    });
}

function updateSpawnChances() {
    const symbolsList = ['cherry', 'melon', 'bell', 'diamond', 'seven'];
    const spans = document.querySelectorAll('#chanceValues .symbol-chance');

    spans.forEach((span, idx) => {
        const sym = symbolsList[idx];
        const chance = ((symbolWeights[sym] || 0) / totalSymbolWeight) * 100;
        span.textContent = `${chance.toFixed(1)}%`;
    });
}

function renderGrid(gridData) {
    const grid = document.getElementById('slotGrid');
    grid.innerHTML = '';
    reels = [];
    shownGrid = gridData;

    for (let c = 0; c < COLS; c++) {
        const column = document.createElement('div');
        column.className = 'reel-column still';
        for (let r = 0; r < ROWS; r++) column.appendChild(createCell(gridData[r][c]));
        grid.appendChild(column);
    }
}

// ---------- Win animation ----------
// The winning tiles glow and jump. Each pattern in the same spin glows stronger
// and in a new color; slot.css has the look of every level.
const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const GLOW_LEVELS = [
    { from: 1, name: '', color: '#38bdf8' },
    { from: 2, name: 'level2', color: '#38bdf8' },
    { from: 3, name: 'level3', color: '#3b82f6' },
    { from: 4, name: 'level4', color: '#a78bfa' },
    { from: 5, name: 'level5plus', color: '#f472b6' },
    { from: 9, name: 'level9plus', color: '#facc15' },
    { from: 14, name: 'level14plus', color: '#fb923c' },
    { from: 19, name: 'level19plus', color: '#f43f5e' },
    { from: 20, name: 'level20plus', color: '#ffffff' }
];

const glowAt = (level) => GLOW_LEVELS.findLast((glow) => level >= glow.from);

function showPattern(line, index) {
    const grid = document.getElementById('slotGrid');
    const level = Math.min(index + 1, MAX_STACK_PATTERNS);
    const glow = glowAt(level);

    line.cells.forEach((p) => {
        const cell = grid.children[p.col].children[p.row];
        cell.className = `slot-cell win ${glow.name}`;
        cell.style.setProperty('--win-level', level);
        cell.style.setProperty('--flash-power', Math.min(4.8, 1.11 ** (level - 1)));
        void cell.offsetWidth;   // start the jump again on tiles that already won
        cell.classList.add('flash', `flash-level${glow.from}`);
    });
}

// The total jumps with each pattern too
function bumpTotal(level) {
    if (prefersCalm()) return;
    const power = (Math.min(level, MAX_STACK_PATTERNS) - 1) / (MAX_STACK_PATTERNS - 1);
    const { color } = glowAt(level);
    ['win', 'win-credits'].forEach((id) => {
        document.getElementById(id).animate([
            { transform: `scale(${1.12 + power * 0.4})`, color },
            { transform: 'none' }
        ], { duration: 380 + power * 300, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
    });
}

function calculateWinningLines(gridData) {
    const lineResults = [];

    function getPatternMultiplier(length) {
        if (length === 3) return 1;
        if (length === 4) return 2;
        return 3;
    }

    function allSameSymbol(cells) {
        if (cells.length === 0) return null;
        const sym = cells[0].symbol;
        for (let i = 1; i < cells.length; i++) {
            if (cells[i].symbol !== sym) return null;
        }
        return sym;
    }

    function isAllBoardSame() {
        const first = gridData[0][0];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (gridData[r][c] !== first) return null;
            }
        }
        return first;
    }

    function pushSpecialPattern(cells, lineType) {
        const sym = allSameSymbol(cells);
        if (!sym) return;
        const length = cells.length;
        const patternMultiplier = lineType === 'eye-shape'
            ? 8
            : ((lineType === 'v-shape' || lineType === 'x-shape') ? 4 : getPatternMultiplier(length));
        const multiplier = symbolBaseMultiplier[sym] * patternMultiplier;
        lineResults.push({ symbol: sym, length, lineType, cells, multiplier, baseValue: symbolBaseMultiplier[sym], patternMult: patternMultiplier });
    }

    function checkLine(cells, lineType) {
        let runSymbol = cells[0].symbol;
        let runStartIdx = 0;

        function commitRun(runEndIdx) {
            const length = runEndIdx - runStartIdx + 1;
            if (length >= 3) {
                const runCells = cells.slice(runStartIdx, runEndIdx + 1);
                const patternMultiplier = getPatternMultiplier(length);
                const multiplier = symbolBaseMultiplier[runSymbol] * patternMultiplier;
                lineResults.push({ symbol: runSymbol, length, lineType, cells: runCells, multiplier, baseValue: symbolBaseMultiplier[runSymbol], patternMult: patternMultiplier });
            }
        }

        for (let i = 1; i < cells.length; i++) {
            if (cells[i].symbol === runSymbol) {
                continue;
            }
            commitRun(i - 1);
            runSymbol = cells[i].symbol;
            runStartIdx = i;
        }
        commitRun(cells.length - 1);
    }

    // Horizontal lines
    for (let r = 0; r < ROWS; r++) {
        const cells = [];
        for (let c = 0; c < COLS; c++) {
            cells.push({ symbol: gridData[r][c], row: r, col: c });
        }
        checkLine(cells, 'horizontal');
    }

    // Vertical lines
    for (let c = 0; c < COLS; c++) {
        const cells = [];
        for (let r = 0; r < ROWS; r++) {
            cells.push({ symbol: gridData[r][c], row: r, col: c });
        }
        checkLine(cells, 'vertical');
    }

    // Diagonals (down-right)
    const diagStartsDR = [];
    for (let c = 0; c <= COLS - 3; c++) diagStartsDR.push([0, c]);
    for (let r = 1; r <= ROWS - 3; r++) diagStartsDR.push([r, 0]);

    diagStartsDR.forEach(([sr, sc]) => {
        const cells = [];
        let r = sr, c = sc;
        while (r < ROWS && c < COLS) {
            cells.push({ symbol: gridData[r][c], row: r, col: c });
            r += 1; c += 1;
        }
        if (cells.length >= 3) checkLine(cells, 'diagonal');
    });

    // Diagonals (down-left)
    const diagStartsDL = [];
    for (let c = 2; c < COLS; c++) diagStartsDL.push([0, c]);
    for (let r = 1; r <= ROWS - 3; r++) diagStartsDL.push([r, COLS - 1]);

    diagStartsDL.forEach(([sr, sc]) => {
        const cells = [];
        let r = sr, c = sc;
        while (r < ROWS && c >= 0) {
            cells.push({ symbol: gridData[r][c], row: r, col: c });
            r += 1; c -= 1;
        }
        if (cells.length >= 3) checkLine(cells, 'diagonal');
    });

    // Special V patterns (stack on top of base diagonals)
    pushSpecialPattern([
        { symbol: gridData[0][0], row: 0, col: 0 },
        { symbol: gridData[1][1], row: 1, col: 1 },
        { symbol: gridData[2][2], row: 2, col: 2 },
        { symbol: gridData[1][3], row: 1, col: 3 },
        { symbol: gridData[0][4], row: 0, col: 4 }
    ], 'v-shape');

    pushSpecialPattern([
        { symbol: gridData[2][0], row: 2, col: 0 },
        { symbol: gridData[1][1], row: 1, col: 1 },
        { symbol: gridData[0][2], row: 0, col: 2 },
        { symbol: gridData[1][3], row: 1, col: 3 },
        { symbol: gridData[2][4], row: 2, col: 4 }
    ], 'v-shape');

    // X pattern can be anywhere in each 3-column window (stack on top of base diagonals)
    for (let startCol = 0; startCol <= COLS - 3; startCol++) {
        pushSpecialPattern([
            { symbol: gridData[0][startCol], row: 0, col: startCol },
            { symbol: gridData[1][startCol + 1], row: 1, col: startCol + 1 },
            { symbol: gridData[2][startCol + 2], row: 2, col: startCol + 2 },
            { symbol: gridData[0][startCol + 2], row: 0, col: startCol + 2 },
            { symbol: gridData[2][startCol], row: 2, col: startCol }
        ], 'x-shape');
    }

    // Eye pattern: all cells except the 4 corners and the center of the 3rd column.
    pushSpecialPattern([
        { symbol: gridData[0][1], row: 0, col: 1 },
        { symbol: gridData[0][2], row: 0, col: 2 },
        { symbol: gridData[0][3], row: 0, col: 3 },
        { symbol: gridData[1][0], row: 1, col: 0 },
        { symbol: gridData[1][1], row: 1, col: 1 },
        { symbol: gridData[1][3], row: 1, col: 3 },
        { symbol: gridData[1][4], row: 1, col: 4 },
        { symbol: gridData[2][1], row: 2, col: 1 },
        { symbol: gridData[2][2], row: 2, col: 2 },
        { symbol: gridData[2][3], row: 2, col: 3 }
    ], 'eye-shape');

    // Jackpot: every cell on the board is the same symbol.
    const jackpotSymbol = isAllBoardSame();
    if (jackpotSymbol) {
        const jackpotCells = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                jackpotCells.push({ symbol: jackpotSymbol, row: r, col: c });
            }
        }
        const jackpotLength = ROWS * COLS;
        const jackpotPatternMult = 15;
        const jackpotBaseValue = symbolBaseMultiplier[jackpotSymbol];
        lineResults.push({
            symbol: jackpotSymbol,
            length: jackpotLength,
            lineType: 'jackpot',
            cells: jackpotCells,
            multiplier: jackpotBaseValue * jackpotPatternMult,
            baseValue: jackpotBaseValue,
            patternMult: jackpotPatternMult
        });
    }

    const totalReward = lineResults.reduce((sum, line) => sum + line.multiplier, 0);
    return { lines: lineResults, multiplier: totalReward };
}

function playWinningLinesSequentially(lines, gridData, betAmount) {
    const winEl = document.getElementById('win');
    const credEl = document.getElementById('win-credits');
    const rows = document.getElementById('win-breakdown-rows');
    let shownMultiplier = 0;
    let totalMultiplier = 0;
    let countId = 0;

    function showTotal(multiplier) {
        shownMultiplier = multiplier;
        winEl.textContent = `Total Multiplier: x${multiplier.toFixed(2)}`;
        credEl.textContent = `+${(multiplier * betAmount).toFixed(2)} credits`;
    }

    // Count up from what is on screen; a new pattern takes over from the last one
    function countTo(target, duration) {
        const id = ++countId;
        const from = shownMultiplier;
        const start = performance.now();
        requestAnimationFrame(function step(now) {
            if (id !== countId) return;
            const progress = Math.min(Math.max(now - start, 0) / duration, 1);
            showTotal(from + (target - from) * progress);
            if (progress < 1) requestAnimationFrame(step);
        });
    }

    function addBreakdownRow(line, winnings) {
        const row = document.createElement('div');
        row.className = 'win-breakdown-row';
        const typeLabel = line.lineType.replace(/-/g, ' ');
        const formula = `${line.length} cells × ${line.baseValue} sym × ${line.patternMult} line`;
        row.innerHTML = `<span class="bd-symbol">${iconSVG(line.symbol)}</span><span class="bd-type">${typeLabel}</span><span class="bd-formula">${formula}</span><span class="bd-eq">= x${line.multiplier.toFixed(2)}</span><span class="bd-credits">+${winnings.toFixed(2)}</span>`;
        rows.appendChild(row);
    }

    function applyLine(index) {
        if (index >= lines.length) {
            countId++;
            showTotal(totalMultiplier);
            isSpinning = false;
            return;
        }

        const line = lines[index];
        const winnings = betAmount * line.multiplier;
        const showTime = Math.max(110, Math.round(480 * (0.9 ** index)));
        const pause = Math.max(25, Math.round(280 * (0.82 ** index)));

        totalMultiplier += line.multiplier;
        updateCredits(winnings);
        showPattern(line, index);
        countTo(totalMultiplier, showTime);
        bumpTotal(index + 1);
        addBreakdownRow(line, winnings);

        setTimeout(() => applyLine(index + 1), showTime + pause);
    }

    credEl.className = '';
    rows.innerHTML = '';
    renderGrid(gridData);
    applyLine(0);
}

function updatePatternPanel(text) {
    const el = document.getElementById('patternContent');
    if (el) el.textContent = text;
}

function runSpinWithGrid(betAmount, finalGrid, spinningText = 'Spinning...') {
    isSpinning = true;
    updateCredits(-betAmount);
    document.getElementById('win-status-placeholder').style.display = 'none';
    document.getElementById('win-status-result').style.display = 'block';
    document.getElementById('win').textContent = spinningText;
    document.getElementById('win-credits').textContent = '';
    document.getElementById('win-breakdown-rows').innerHTML = '<p class="bd-empty">Waiting for result...</p>';

    startReels();

    const firstStopDelay = 450;
    const perColDelay = 220;

    reels.forEach((reel, c) => {
        setTimeout(() => {
            stopReel(reel, finalGrid.map((row) => row[c]), () => {
                if (c === COLS - 1) showResult(betAmount, finalGrid);
            });
        }, firstStopDelay + c * perColDelay);
    });
}

function showResult(betAmount, finalGrid) {
    renderGrid(finalGrid);

    setTimeout(() => {
        const result = calculateWinningLines(finalGrid);
        if (result.lines.length === 0) {
            document.getElementById('win').textContent = 'No win, try again!';
            const credEl = document.getElementById('win-credits');
            credEl.textContent = '0 credits';
            credEl.className = 'zero';
            document.getElementById('win-breakdown-rows').innerHTML = '<p class="bd-empty">No winning patterns this round.</p>';
            isSpinning = false;
        } else {
            document.getElementById('win').textContent = `Found ${result.lines.length} winning line(s)`;
            playWinningLinesSequentially(result.lines, finalGrid, betAmount);
        }
    }, 250);
}

function getValidatedBetAmount() {
    const betInput = parseFloat(document.getElementById('bet').value);
    const betAmount = Number.isFinite(betInput) ? betInput : 0;
    if (betAmount <= 0 || betAmount > credits) {
        showPopup('Invalid bet amount!');
        return null;
    }
    return betAmount;
}

function createPatternTestGrid(patternType) {
    const forcedSymbol = getWeightedRandomSymbol();
    const baseGrid = [
        ['cherry', 'melon', 'bell', 'diamond', 'seven'],
        ['melon', 'bell', 'diamond', 'seven', 'cherry'],
        ['bell', 'diamond', 'seven', 'cherry', 'melon']
    ];
    const grid = baseGrid.map((row) => row.slice());

    function setCells(cells) {
        cells.forEach(([row, col]) => {
            grid[row][col] = forcedSymbol;
        });
    }

    if (patternType === 'line3') {
        setCells([[0, 0], [0, 1], [0, 2]]);
        return grid;
    }
    if (patternType === 'line4') {
        setCells([[0, 0], [0, 1], [0, 2], [0, 3]]);
        return grid;
    }
    if (patternType === 'line5') {
        setCells([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
        return grid;
    }
    if (patternType === 'vshape') {
        setCells([[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]]);
        return grid;
    }
    if (patternType === 'xshape') {
        setCells([[0, 0], [1, 1], [2, 2], [0, 2], [2, 0]]);
        return grid;
    }
    if (patternType === 'eyeshape') {
        setCells([[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3]]);
        return grid;
    }
    if (patternType === 'jackpot') {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                grid[r][c] = forcedSymbol;
            }
        }
        return grid;
    }

    return null;
}

function startPatternTest(patternType) {
    if (isSpinning) return;
    if (!isPatternTestModeEnabled) return;

    const betAmount = getValidatedBetAmount();
    if (betAmount === null) return;

    const finalGrid = createPatternTestGrid(patternType);
    if (!finalGrid) {
        showPopup('Unknown test pattern.');
        return;
    }

    runSpinWithGrid(betAmount, finalGrid, `Testing ${patternType}...`);
}

function randomGrid() {
    return Array.from(
        { length: ROWS },
        () => Array.from({ length: COLS }, () => getWeightedRandomSymbol())
    );
}

function startSpin() {
    if (isSpinning) return;

    const betAmount = getValidatedBetAmount();
    if (betAmount === null) return;

    runSpinWithGrid(betAmount, randomGrid(), 'Spinning...');
}


// Initialize board on page load
window.addEventListener('DOMContentLoaded', () => {
    renderGrid(randomGrid());
    updateSymbolValues();
    updateSpawnChances();
    setPatternTestButtonsVisible(false);

    const breakdownEl = document.getElementById('win-breakdown-rows');
    if (breakdownEl && breakdownEl.children.length === 0) {
        breakdownEl.innerHTML = '<p class="bd-empty">Spin to see breakdown.</p>';
    }

    const statusPlaceholder = document.getElementById('win-status-placeholder');
    const statusResult = document.getElementById('win-status-result');
    if (statusPlaceholder && statusResult) {
        statusPlaceholder.style.display = 'block';
        statusResult.style.display = 'none';
    }

    const secretToggle = document.getElementById('secretPatternToggle7');
    if (secretToggle) {
        const togglePatternTestMode = () => {
            isPatternTestModeEnabled = !isPatternTestModeEnabled;
            setPatternTestButtonsVisible(isPatternTestModeEnabled);
        };

        secretToggle.addEventListener('click', togglePatternTestMode);
        secretToggle.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                togglePatternTestMode();
            }
        });
    }

    document.getElementById('bet').addEventListener('change', updateSymbolValues);
    document.getElementById('bet').addEventListener('input', updateSymbolValues);
});
