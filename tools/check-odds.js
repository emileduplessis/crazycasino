// Measures how much Slot, Crash and Treasure Map pay back on average.
// Loads the real game scripts, so it always reflects the live numbers.
//
// Usage: node tools/check-odds.js
// Exits with an error if a game falls outside the target range.

const fs = require('fs');
const path = require('path');

const TARGET_MIN = 0.95;
const TARGET_MAX = 0.97;

// Run a game script with a stand-in page and hand back the functions we need.
function loadGame(file, names) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'games', file), 'utf8');
  const element = new Proxy(function () {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => '' : element),
    set: () => true,
    apply: () => element,
  });
  const page = { getElementById: () => element, querySelectorAll: () => [], addEventListener() {} };
  return new Function('document', 'window', 'iconImage', `${source}\nreturn { ${names.join(', ')} };`)(page, { addEventListener() {} }, () => element);
}

let failed = false;

function report(name, value) {
  const ok = value >= TARGET_MIN && value <= TARGET_MAX;
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(36)} ${(value * 100).toFixed(1)}%`);
}

function checkSlot(spins = 3000000) {
  const slot = loadGame('slot.js', ['calculateWinningLines', 'getWeightedRandomSymbol']);
  let paid = 0;
  for (let spin = 0; spin < spins; spin += 1) {
    const grid = [0, 1, 2].map(() => [0, 1, 2, 3, 4].map(() => slot.getWeightedRandomSymbol()));
    paid += slot.calculateWinningLines(grid).multiplier;
  }
  report('Slot', paid / spins);
}

function checkCrash(rounds = 1000000) {
  const crash = loadGame('crash.js', ['hashToCrashMultiplier']);
  const results = Array.from({ length: rounds }, () => crash.hashToCrashMultiplier(
    Math.floor(Math.random() * 2 ** 52).toString(16).padStart(13, '0')));

  [1.01, 1.5, 2, 5, 10].forEach((target) => {
    const wins = results.filter(result => result >= target).length;
    report(`Crash, cash out at ${target}x`, (wins * target) / rounds);
  });
}

// Exact: walks every combination of tiles that can be revealed.
function checkTreasureMap() {
  const map = loadGame('treasuremap.js', [
    'getRevealGrowth', 'getBoardCounts', 'HOUSE_RETURN', 'mapSizeSettings', 'difficultySettings',
    'choose: (size, level) => { mapSize = size; difficulty = level; }',
  ]);

  function averageAfter(reveals, hidden) {
    if (reveals === 0) return 1;
    const total = hidden.trap + hidden.treasure + hidden.safe;
    return ['treasure', 'safe'].reduce((sum, type) => {
      if (hidden[type] === 0) return sum;
      const next = { ...hidden, [type]: hidden[type] - 1 };
      return sum + (hidden[type] / total) * map.getRevealGrowth(type, hidden) * averageAfter(reveals - 1, next);
    }, 0);
  }

  Object.keys(map.mapSizeSettings).forEach((size) => {
    Object.keys(map.difficultySettings).forEach((level) => {
      map.choose(size, level);
      const counts = map.getBoardCounts();
      const hidden = { trap: counts.traps, treasure: counts.treasures, safe: counts.safe };
      [1, 5].forEach((reveals) => {
        report(`Treasure Map ${size} ${level}, ${reveals} tile${reveals > 1 ? 's' : ''}`,
          map.HOUSE_RETURN * averageAfter(reveals, hidden));
      });
      const lowest = map.HOUSE_RETURN * map.getRevealGrowth('safe', hidden);
      if (lowest <= 1) {
        failed = true;
        console.log(`FAIL Treasure Map ${size} ${level}: first safe tile pays only ${lowest.toFixed(2)}x`);
      }
    });
  });
}

checkSlot();
checkCrash();
checkTreasureMap();
process.exitCode = failed ? 1 : 0;
