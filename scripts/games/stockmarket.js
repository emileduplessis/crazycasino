// Stock Market Graph Variables
let stockData = [];
let canvas, ctx;
let updateInterval = 200;
let currentRiskLevel = 'normal'; // 'low', 'normal', 'high'
let animationId;
let currentValue = 0;
let time = 0;
let timeFilter = 3600; // Default to 1h on first open
let resizeTimeout; // Debounce timer for resize events

const MIN_UPDATE_INTERVAL = 50;
const MAX_UPDATE_INTERVAL = 1000;
const MAX_STOCK_VALUE = 1500;

// History limits, in in-game seconds: full detail for the last hour,
// one point in ten up to a day, nothing older.
const FULL_DETAIL_SECONDS = 3600;
const MAX_HISTORY_SECONDS = 86400;
const THINNED_STEP_SECONDS = 10;
const COMPACT_EVERY_TICKS = 300;
const SAVE_INTERVAL_MS = 10000;

function compactHistory() {
  const detailStart = time - FULL_DETAIL_SECONDS;
  const historyStart = time - MAX_HISTORY_SECONDS;

  stockData = stockData.filter(point =>
    point.time >= detailStart
    || (point.time >= historyStart && point.time % THINNED_STEP_SECONDS === 0));
}

function clampUpdateInterval(interval) {
  const parsed = parseInt(interval, 10);
  if (!Number.isFinite(parsed)) return 200;
  return Math.max(MIN_UPDATE_INTERVAL, Math.min(MAX_UPDATE_INTERVAL, parsed));
}

function sanitizePrice(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 50;
  return Math.max(0.000001, Math.min(MAX_STOCK_VALUE, numeric));
}

function sanitizeStockData(data) {
  if (!Array.isArray(data)) return [];
  return data
    .filter(point => point && Number.isFinite(Number(point.value)) && Number.isFinite(Number(point.time)))
    .map(point => ({
      time: Number(point.time),
      value: sanitizePrice(point.value)
    }));
}

// Portfolio tracking
let portfolio = {
  sharesOwned: 0,
  buyPrice: 0,
  buyMarkers: [] // Array of {price, time} for buy markers
};

let sellMarkers = []; // Array of {price, time} for sell markers

// Save state to localStorage
function saveState() {
  const state = {
    stockData,
    currentValue,
    time,
    timeFilter,
    updateInterval,
    portfolio,
    sellMarkers,
    buyAmount: document.getElementById('buy-amount')?.value || 1,
    sellAmount: document.getElementById('sell-amount')?.value || 0
  };
  try {
    localStorage.setItem('stockMarketState', JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save stock market state:', error);
  }
}

// Load state from localStorage
function loadState() {
  const saved = localStorage.getItem('stockMarketState');
  if (saved) {
    try {
      const state = JSON.parse(saved);
      stockData = sanitizeStockData(state.stockData || []);
      currentValue = sanitizePrice(state.currentValue || 50);
      time = Number.isFinite(Number(state.time)) ? Number(state.time) : 0;
      timeFilter = state.timeFilter || 3600;
      updateInterval = clampUpdateInterval(state.updateInterval || 200);
      portfolio = state.portfolio || { sharesOwned: 0, buyPrice: 0, buyMarkers: [] };
      sellMarkers = state.sellMarkers || [];

      if (stockData.length > 0) {
        currentValue = sanitizePrice(stockData[stockData.length - 1].value);
        time = Math.max(time, stockData[stockData.length - 1].time + 1);
        compactHistory();
      }
      
      // Restore input values
      if (document.getElementById('buy-amount')) {
        document.getElementById('buy-amount').value = state.buyAmount || 1;
      }
      if (document.getElementById('sell-amount')) {
        document.getElementById('sell-amount').value = state.sellAmount || 0;
      }
      if (document.getElementById('update-interval')) {
        document.getElementById('update-interval').value = updateInterval;
      }
      
      // Update active time filter button
      document.querySelectorAll('.time-filter-btn').forEach((btn, index) => {
        btn.classList.remove('active');
        const filterValues = [10, 60, 600, 3600, 21600, 43200, 86400, 'all'];
        if (filterValues[index] === timeFilter) {
          btn.classList.add('active');
        }
      });
      
      return true;
    } catch (e) {
      console.error('Failed to load saved state:', e);
      return false;
    }
  }
  return false;
}

// Generate random starting price (can be very low or very high)
function getRandomStartPrice() {
  const rand = Math.random();
  if (rand < 0.25) {
    // Very low: $0.001 - $0.05
    return Math.random() * 0.049 + 0.001;
  } else if (rand < 0.5) {
    // Low-mid: $0.05 - $20
    return Math.random() * 19.95 + 0.05;
  } else if (rand < 0.75) {
    // Normal: $20 - $100
    return Math.random() * 80 + 20;
  } else {
    // Very high: $100 - $500
    return Math.random() * 400 + 100;
  }
}

function seedInitialHistory(durationSeconds = 3600, stepSeconds = 10) {
  stockData = [];
  currentValue = getRandomStartPrice();
  stockData.push({ time: 0, value: currentValue });

  const steps = Math.max(2, Math.floor(durationSeconds / stepSeconds));
  const seedInterval = 200;

  for (let index = 1; index <= steps; index++) {
    let momentum = 0;
    if (stockData.length > 1) {
      const previousChange = stockData[stockData.length - 1].value - stockData[stockData.length - 2].value;
      momentum = previousChange * (Math.random() < 0.6 ? 0.7 : -0.3);
    }

    const riskAdjustedMultiplier = getRiskMultiplier();
    const randomComponent = (Math.random() - 0.5) * 2 * riskAdjustedMultiplier;
    const rawChange = (momentum * riskAdjustedMultiplier) + randomComponent;
    const change = limitPriceStep(rawChange, currentValue, seedInterval);

    currentValue = sanitizePrice(currentValue + change);
    stockData.push({ time: index * stepSeconds, value: currentValue });
  }

  time = stockData[stockData.length - 1].time + 1;
}

// Initialize the stock market graph
function initializeStockMarket() {
  canvas = document.getElementById('stockmarket-canvas');
  ctx = canvas.getContext('2d');

  // Set canvas size
  resizeCanvas();
  window.addEventListener('resize', () => {
    // Debounce resize events to prevent excessive redraws
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(resizeCanvas, 150);
  });

  // Initialize risk level from localStorage
  initializeRiskLevel();

  // Try to load saved state
  const loaded = loadState();
  
  if (!loaded || stockData.length === 0) {
    // Seed with 1 hour of existing market history
    seedInitialHistory(3600, 10);
  }
  
  // Update portfolio display
  updatePortfolioDisplay();
  
  // Show/hide sell section based on shares
  if (portfolio.sharesOwned > 0) {
    // Sell section always visible now
  }

  // Start the graph animation immediately
  startGraphUpdate();
  
  // Save now and then, and whenever the page is hidden or closed. Trades save immediately.
  setInterval(saveState, SAVE_INTERVAL_MS);
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });
}

// Resize canvas to fill container
function resizeCanvas() {
  const container = canvas.parentElement;
  if (!container) return;
  
  canvas.width = container.clientWidth;
  canvas.height = container.clientHeight;
  
  // Redraw after resize
  drawGraph();
}

// Update interval instantly
function updateIntervalValue() {
  const updateIntervalEl = document.getElementById('update-interval');
  const timeConversionEl = document.getElementById('time-conversion');
  
  if (updateIntervalEl) {
    const newInterval = clampUpdateInterval(updateIntervalEl.value);
    updateInterval = newInterval;
    updateIntervalEl.value = String(newInterval);
      
    // Calculate in-game time per real second
    const inGamePerSecond = (1000 / newInterval).toFixed(1);
    if (timeConversionEl) {
      timeConversionEl.textContent = `1 real-time second = ${inGamePerSecond} in-game seconds`;
    }

    restartAnimation();
  }
}

// Slow time to 1000ms
function slowTime() {
  const updateIntervalEl = document.getElementById('update-interval');
  if (updateIntervalEl) {
    updateIntervalEl.value = 1000;
    updateIntervalValue();
  }
}

// Restart animation with new interval
function restartAnimation() {
  if (animationId) {
    clearTimeout(animationId);
  }
  startGraphUpdate();
}

// Set risk level and update UI
function setRiskLevel(level) {
  if (!['low', 'normal', 'high'].includes(level)) return;
  
  currentRiskLevel = level;
  localStorage.setItem('stockmarket-risk-level', level);
  
  // Update button highlighting
  document.getElementById('risk-low').classList.remove('active');
  document.getElementById('risk-normal').classList.remove('active');
  document.getElementById('risk-high').classList.remove('active');
  document.getElementById('risk-' + level).classList.add('active');
}

// Get risk multiplier (how much price swings) with exponential scaling for extremes
function getRiskMultiplier() {
  let priceMultiplier;
  
  if (currentValue < 0.01) {
    // Exponential decay for extremely tiny prices (under 1 cent)
    priceMultiplier = Math.pow(currentValue / 0.01, 2.5) * 0.03;
  } else if (currentValue < 20) {
    // Exponential scaling for penny stocks ($0.01 - $20)
    priceMultiplier = Math.pow(currentValue / 20, 1.8) * 0.25;
  } else if (currentValue > 100) {
    // Softer exponential scaling for high-priced stocks (above $100)
    // Keeps high-value shares stable enough to remain above $100
    priceMultiplier = Math.pow(currentValue / 100, 1.15) * 0.55;
  } else {
    // Normal range ($20-$100): reduced volatility to prevent big peaks
    // Softly scale based on distance from $50
    const distance = Math.abs(currentValue - 50) / 50; // 0 at $50, 1 at extremes
    priceMultiplier = 0.4 + distance * 0.2; // 0.4 at $50, up to 0.6 at boundaries
  }
  
  // Apply risk level multiplier
  switch(currentRiskLevel) {
    case 'low':
      return priceMultiplier * 0.3;
    case 'high':
      return priceMultiplier * 2.5;
    case 'normal':
    default:
      return priceMultiplier;
  }
}

// Initialize risk level from localStorage
function initializeRiskLevel() {
  const savedLevel = localStorage.getItem('stockmarket-risk-level') || 'normal';
  setRiskLevel(savedLevel);
}

function limitPriceStep(change, price, intervalOverride) {
  const effectiveInterval = intervalOverride ?? updateInterval;
  const intervalFactor = clampUpdateInterval(effectiveInterval) / 200;
  const maxStepRatio = Math.max(0.01, Math.min(0.1, 0.08 * intervalFactor));

  let minStepFloor = 0.02;
  if (price < 0.01) {
    minStepFloor = 0.00005;
  } else if (price < 1) {
    minStepFloor = 0.0005;
  }

  const maxStep = Math.max(minStepFloor, Math.abs(price) * maxStepRatio);
  if (change > maxStep) return maxStep;
  if (change < -maxStep) return -maxStep;
  return change;
}

// Start updating the graph
function startGraphUpdate() {
  if (animationId) {
    clearTimeout(animationId);
  }
  
  const update = () => {
    // Generate a random change with momentum (trending behavior)
    // Get the previous change to add momentum
    let momentum = 0;
    if (stockData.length > 1) {
      const previousChange = stockData[stockData.length - 1].value - stockData[stockData.length - 2].value;
      // 60% chance to continue in same direction, 40% chance to reverse
      momentum = previousChange * (Math.random() < 0.6 ? 0.7 : -0.3);
    }
    
    // Dynamic interval based on price level and risk level
    // Risk multiplier already accounts for both price level and risk setting
    const riskAdjustedMultiplier = getRiskMultiplier();
    
    // Add random component with momentum bias
    const randomComponent = (Math.random() - 0.5) * 2 * riskAdjustedMultiplier;
    const rawChange = (momentum * riskAdjustedMultiplier) + randomComponent;
    const change = limitPriceStep(rawChange, currentValue);
    currentValue = currentValue + change;
    
    // Keep value positive with a tiny floor (no forced jump spikes)
    if (currentValue < 0.000001) {
      currentValue = 0.000001;
    }
    
    // Hard clamp at very high values to avoid extreme startup spikes
    if (currentValue > MAX_STOCK_VALUE) {
      currentValue = MAX_STOCK_VALUE;
    }
    
    // Update portfolio display in real-time
    updatePortfolioDisplay();

    // Add data point
    stockData.push({
      time: time,
      value: currentValue
    });

    time++;

    if (time % COMPACT_EVERY_TICKS === 0) {
      compactHistory();
    }

    drawGraph();
    animationId = setTimeout(update, updateInterval);
  };

  // Call immediately for the first point
  update();
}

// Lowest and highest price to show, with 5% breathing room
function getValueRange(points) {
  if (points.length === 0) return { minValue: 0, maxValue: 100 };

  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (const point of points) {
    if (point.value < dataMin) dataMin = point.value;
    if (point.value > dataMax) dataMax = point.value;
  }

  const margin = (dataMax - dataMin || 1) * 0.05;
  return { minValue: Math.max(0, dataMin - margin), maxValue: dataMax + margin };
}

function formatAxisTime(seconds) {
  if (seconds < 60) return Math.floor(seconds) + 's';
  if (seconds < 3600) return Number((seconds / 60).toFixed(1)) + 'm';
  return Number((seconds / 3600).toFixed(1)) + 'h';
}

// Draw the graph
function drawGraph() {
  const width = canvas.width;
  const height = canvas.height;
  const padding = 40;
  const paddingLeft = 72;
  const graphWidth = width - paddingLeft - padding;
  const graphHeight = height - padding * 2;
  const filteredData = getFilteredData();
  const range = getValueRange(filteredData);

  // Clear canvas
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);

  // Draw grid lines
  drawGridLines(padding, paddingLeft, graphWidth, graphHeight);

  // Draw axes
  drawAxes(padding, paddingLeft, graphWidth, graphHeight, filteredData, range);

  // Draw data line
  if (stockData.length > 0) {
    drawDataLine(padding, paddingLeft, graphWidth, graphHeight, filteredData, range);
  }
}

// Draw grid lines
function drawGridLines(padding, paddingLeft, graphWidth, graphHeight) {
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 1;

  // Vertical grid lines
  for (let i = 0; i <= 10; i++) {
    const x = paddingLeft + (graphWidth / 10) * i;
    ctx.beginPath();
    ctx.moveTo(x, padding);
    ctx.lineTo(x, padding + graphHeight);
    ctx.stroke();
  }

  // Horizontal grid lines
  for (let i = 0; i <= 10; i++) {
    const y = padding + (graphHeight / 10) * i;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, y);
    ctx.lineTo(paddingLeft + graphWidth, y);
    ctx.stroke();
  }
}

// Draw axes
function drawAxes(padding, paddingLeft, graphWidth, graphHeight, filteredData, { minValue, maxValue }) {
  ctx.strokeStyle = '#222226';
  ctx.lineWidth = 1;

  // Y axis
  ctx.beginPath();
  ctx.moveTo(paddingLeft, padding);
  ctx.lineTo(paddingLeft, padding + graphHeight);
  ctx.stroke();

  // X axis
  ctx.beginPath();
  ctx.moveTo(paddingLeft, padding + graphHeight);
  ctx.lineTo(paddingLeft + graphWidth, padding + graphHeight);
  ctx.stroke();

  // Draw axis labels
  ctx.fillStyle = '#8a8a94';
  const xTickCount = graphWidth < 300 ? 4 : (graphWidth < 450 ? 6 : 10);
  const xLabelFontSize = graphWidth < 300 ? 8 : (graphWidth < 450 ? 9 : 12);
  const xLabelOffset = graphWidth < 300 ? 9 : (graphWidth < 450 ? 11 : 15);

  ctx.font = `500 ${xLabelFontSize}px 'JetBrains Mono', monospace`;
  ctx.textAlign = 'center';

  // X axis labels (time) for the period on screen
  const startTime = filteredData[0]?.time ?? 0;
  const endTime = filteredData[filteredData.length - 1]?.time ?? 0;
  for (let i = 0; i <= xTickCount; i++) {
    const x = paddingLeft + (graphWidth / xTickCount) * i;
    const label = formatAxisTime(startTime + ((endTime - startTime) / xTickCount) * i);
    ctx.fillText(label, x, padding + graphHeight + xLabelOffset);
  }

  // Y axis labels (value) - adaptive decimals
  ctx.textAlign = 'right';
  
  // Determine decimal places based on the range
  let decimalPlaces = 2;
  if (maxValue < 1) {
    decimalPlaces = 4;
  } else if (maxValue < 10) {
    decimalPlaces = 3;
  }
  
  for (let i = 0; i <= 10; i++) {
    const y = padding + (graphHeight / 10) * i;
    const value = maxValue - ((maxValue - minValue) / 10) * i;
    const label = value < 0.01 ? value.toExponential(1) : value.toFixed(decimalPlaces);
    ctx.fillText(label, paddingLeft - 7, y + 4);
  }

  // Axis titles
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a8a94';
  ctx.font = '500 12px Inter, sans-serif';
  ctx.fillText('Time', paddingLeft + graphWidth / 2, canvas.height - 10);

  ctx.save();
  ctx.translate(20, padding + graphHeight / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Value', 0, 0);
  ctx.restore();
}

// Draw the data line
function drawDataLine(padding, paddingLeft, graphWidth, graphHeight, filteredData, { minValue, maxValue }) {
  if (filteredData.length < 1) return;

  // Points are not evenly spaced in time, so place them by time rather than by index
  const startTime = filteredData[0].time;
  const timeSpan = Math.max(1, filteredData[filteredData.length - 1].time - startTime);
  const valueRange = maxValue - minValue;

  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let lastColor = '#00d18f';
  let lastX = 0;
  let lastY = 0;

  for (let i = 0; i < filteredData.length; i++) {
    const point = filteredData[i];

    const x = paddingLeft + ((point.time - startTime) / timeSpan) * graphWidth;
    const y = padding + graphHeight - ((point.value - minValue) / valueRange) * graphHeight;

    if (i === 0) {
      lastX = x;
      lastY = y;
    } else {
      // Determine color based on direction
      const color = point.value >= filteredData[i - 1].value ? '#00d18f' : '#ff5c7a';

      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(x, y);
      ctx.stroke();

      lastColor = color;
      lastX = x;
      lastY = y;
    }
  }

  // Draw current value indicator
  if (filteredData.length > 0) {
    const lastPoint = filteredData[filteredData.length - 1];
    const x = paddingLeft + ((lastPoint.time - startTime) / timeSpan) * graphWidth;
    const y = padding + graphHeight - ((lastPoint.value - minValue) / valueRange) * graphHeight;

    ctx.fillStyle = lastColor;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Draw value label with adaptive decimals
    ctx.fillStyle = '#fff';
    ctx.font = "600 13px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    
    let decimals = 2;
    if (lastPoint.value < 1) {
      decimals = 4;
    } else if (lastPoint.value < 10) {
      decimals = 3;
    }
    
    const valueLabel = lastPoint.value < 0.01 ? lastPoint.value.toExponential(1) : lastPoint.value.toFixed(decimals);
    
    // Position label above or below based on available space
    const labelOffset = 25;
    const textY = y < padding + 40 ? y + labelOffset : y - labelOffset;
    ctx.fillText(`${valueLabel}¢`, x, textY);
  }

  // Draw buy markers
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#ffffff'; // White for buy
  ctx.setLineDash([5, 5]);
  
  for (let marker of portfolio.buyMarkers) {
    const markerY = padding + graphHeight - ((marker.price - minValue) / valueRange) * graphHeight;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, markerY);
    ctx.lineTo(paddingLeft + graphWidth, markerY);
    ctx.stroke();
    
    // Draw label with adaptive decimals
    let decimals = 2;
    if (marker.price < 1) {
      decimals = 4;
    } else if (marker.price < 10) {
      decimals = 3;
    }
    const priceLabel = marker.price < 0.01 ? marker.price.toExponential(1) : marker.price.toFixed(decimals);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = "600 11px 'JetBrains Mono', monospace";
    ctx.textAlign = 'left';
    ctx.fillText(`BUY: ${priceLabel}¢`, paddingLeft + 5, markerY - 5);
  }

  // Draw sell markers
  ctx.strokeStyle = '#ff5c7a'; // Red for sell
  
  for (let marker of sellMarkers) {
    const markerY = padding + graphHeight - ((marker.price - minValue) / valueRange) * graphHeight;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, markerY);
    ctx.lineTo(paddingLeft + graphWidth, markerY);
    ctx.stroke();
    
    // Draw label with adaptive decimals
    let decimals = 2;
    if (marker.price < 1) {
      decimals = 4;
    } else if (marker.price < 10) {
      decimals = 3;
    }
    const priceLabel = marker.price < 0.01 ? marker.price.toExponential(1) : marker.price.toFixed(decimals);
    
    ctx.fillStyle = '#ff5c7a';
    ctx.font = "600 11px 'JetBrains Mono', monospace";
    ctx.textAlign = 'left';
    ctx.fillText(`SELL: ${priceLabel}¢`, paddingLeft + 5, markerY + 12);
  }

  // Clear line dash
  ctx.setLineDash([]);

}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', initializeStockMarket);

// Buy stock function
function buyStock() {
  const buyAmount = parseFloat(document.getElementById('buy-amount').value);
  const credits = parseFloat(localStorage.getItem('credits')) || 0;
  const costInCredits = buyAmount * currentValue;
  
  if (buyAmount <= 0 || isNaN(buyAmount)) {
    showPopup('Please enter a valid amount');
    return;
  }
  
  if (credits < costInCredits) {
    showPopup('Not enough credits. You need ' + costInCredits.toFixed(4) + ' but only have ' + credits.toFixed(4));
    return;
  }
  
  // Deduct credits
  const newCredits = credits - costInCredits;
  updateCredits(newCredits);
  
  // Update portfolio
  if (portfolio.sharesOwned === 0) {
    // First buy after selling - clear old markers
    portfolio.buyPrice = currentValue;
    portfolio.buyMarkers = [{price: currentValue, time: time}];
    sellMarkers = []; // Clear both buy and sell markers on new buy
  } else {
    // Additional buy - accumulate
    const totalCost = (portfolio.sharesOwned * portfolio.buyPrice) + costInCredits;
    const newShares = portfolio.sharesOwned + buyAmount;
    portfolio.buyPrice = totalCost / newShares;
    portfolio.buyMarkers.push({price: currentValue, time: time});
  }
  
  portfolio.sharesOwned += buyAmount;
  
  // Update UI
  updatePortfolioDisplay();
  document.getElementById('buy-amount').value = 1.00;
  saveState();
}

// Sell all stock function
function sellAllStock() {
  if (portfolio.sharesOwned === 0) {
    showPopup('You don\'t own any shares');
    return;
  }
  
  const saleValue = portfolio.sharesOwned * currentValue;
  const credits = parseFloat(localStorage.getItem('credits')) || 0;
  const newCredits = credits + saleValue;
  updateCredits(newCredits);
  
  // Calculate profit/loss for this trade
  const cost = portfolio.sharesOwned * portfolio.buyPrice;
  const profit = saleValue - cost;
  
  // Add sell marker
  sellMarkers.push({price: currentValue, time: time});
  
  // Reset portfolio but keep markers
  portfolio.sharesOwned = 0;
  portfolio.buyPrice = 0;
  // Keep buy markers until next buy
  
  // Update UI
  updatePortfolioDisplay();
  document.getElementById('sell-group').style.display = 'none';
  saveState();
}

// Sell custom amount
function sellCustomStock() {
  const sellAmount = parseFloat(document.getElementById('sell-amount').value);
  
  if (sellAmount <= 0 || isNaN(sellAmount)) {
    showPopup('Please enter a valid amount');
    return;
  }
  
  if (sellAmount > portfolio.sharesOwned) {
    showPopup('You don\'t have that many shares');
    return;
  }
  
  const saleValue = sellAmount * currentValue;
  const credits = parseFloat(localStorage.getItem('credits')) || 0;
  const newCredits = credits + saleValue;
  updateCredits(newCredits);
  
  // Calculate profit/loss for this partial trade
  const cost = sellAmount * portfolio.buyPrice;
  const profit = saleValue - cost;
  
  // Reduce portfolio
  portfolio.sharesOwned -= sellAmount;
  
  // Add sell marker
  sellMarkers.push({price: currentValue, time: time});
  
  // Hide sell group if all sold, but keep markers
  if (portfolio.sharesOwned < 0.01) { // Account for floating point precision
    portfolio.sharesOwned = 0;
    // Sell section now always visible
  }
  // Keep both buy and sell markers until next buy
  
  // Update UI
  updatePortfolioDisplay();
  document.getElementById('sell-amount').value = 0.00;
  saveState();
}

// Set sell amount by percentage
function setSellPercentage(percentage) {
  const amount = (portfolio.sharesOwned * percentage / 100).toFixed(4);
  document.getElementById('sell-amount').value = amount;
}

// Set sell max amount
function setSellMax() {
  const sellAmountEl = document.getElementById('sell-amount');
  if (sellAmountEl) {
    sellAmountEl.value = portfolio.sharesOwned.toFixed(4);
  }
}

// Update portfolio display
function updatePortfolioDisplay() {
  const sharesEl = document.getElementById('shares-owned');
  const buyPriceEl = document.getElementById('buy-price');
  if (sharesEl) sharesEl.textContent = formatShares(portfolio.sharesOwned);
  if (buyPriceEl) buyPriceEl.textContent = '$' + portfolio.buyPrice.toFixed(4);
  
  // Update current price display
  const currentPriceEl = document.getElementById('current-price-value');
  if (currentPriceEl) {
    currentPriceEl.textContent = '$' + currentValue.toFixed(4);
  }
  
  // Calculate profit/loss
  const totalCost = portfolio.sharesOwned * portfolio.buyPrice;
  const totalValue = portfolio.sharesOwned * currentValue;
  const profitLoss = totalValue - totalCost;
  
  // Update profit/loss display
  const profitLossEl = document.getElementById('profit-loss');
  if (profitLossEl) {
    const profitLossText = (profitLoss >= 0 ? '+$' : '-$') + Math.abs(profitLoss).toFixed(4);
    profitLossEl.textContent = profitLossText;
    
    // Color based on profit/loss
    if (profitLoss >= 0) {
      profitLossEl.style.color = '#00d18f';
    } else {
      profitLossEl.style.color = '#ff5c7a';
    }
  }
  
  // Update total value display
  const totalValueEl = document.getElementById('total-value');
  if (totalValueEl) {
    totalValueEl.textContent = '$' + totalValue.toFixed(4);
    
    // Color based on profit/loss
    if (portfolio.sharesOwned > 0) {
      if (profitLoss >= 0) {
        totalValueEl.style.color = '#00d18f';
      } else {
        totalValueEl.style.color = '#ff5c7a';
      }
    } else {
      totalValueEl.style.color = '#00d18f';
    }
  }
  
  // Update buy cost display
  const buyAmountInput = document.getElementById('buy-amount');
  const buyCostDisplay = document.getElementById('buy-cost-display');
  if (buyAmountInput && buyCostDisplay) {
    const buyAmount = parseFloat(buyAmountInput.value) || 0;
    const costInCredits = buyAmount * currentValue;
    buyCostDisplay.textContent = '$' + costInCredits.toFixed(2);
  }
  
  // Update header stats
  updateHeaderStats();
}

// Update header statistics
// Get time filter label for display
function getTimeFilterLabel() {
  if (timeFilter === 'all') return 'All';
  if (timeFilter === 10) return '10s';
  if (timeFilter === 60) return '1m';
  if (timeFilter === 600) return '10m';
  if (timeFilter === 3600) return '1h';
  if (timeFilter === 21600) return '6h';
  if (timeFilter === 43200) return '12h';
  if (timeFilter === 86400) return '1d';
  return '24h';
}

// Helper: Format number with commas
function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatShares(value) {
  const numeric = Number(value) || 0;
  return numeric.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function updateHeaderStats() {
  try {
    // Update current stock price in header
    const headerPriceElement = document.getElementById('header-price');
    if (headerPriceElement) {
      const priceStr = currentValue.toFixed(2);
      headerPriceElement.textContent = '$' + formatNumber(priceStr);
    }
    
    // Calculate change based on current time filter
    const headerChangeElement = document.getElementById('header-change');
    if (headerChangeElement) {
      const filteredData = getFilteredData();
      if (filteredData && filteredData.length > 0) {
        const firstValue = filteredData[0].value;
        const changePercent = ((currentValue - firstValue) / firstValue) * 100;
        const changeText = (changePercent >= 0 ? '+' : '') + changePercent.toFixed(4) + '%';
        headerChangeElement.textContent = changeText;
        
        // Update label based on time filter
        const labelElement = headerChangeElement.parentElement.querySelector('.stat-card-label');
        if (labelElement) {
          labelElement.textContent = getTimeFilterLabel() + ' Change';
        }
        
        // Update color based on positive/negative
        if (changePercent >= 0) {
          headerChangeElement.classList.remove('negative');
          headerChangeElement.style.color = '#00d18f';
        } else {
          headerChangeElement.classList.add('negative');
          headerChangeElement.style.color = '#ff5c7a';
        }
      }
    }
    
    // Update portfolio value in header - ALWAYS UPDATE
    const headerPortfolioElement = document.getElementById('header-portfolio');
    if (headerPortfolioElement) {
      const totalValue = portfolio.sharesOwned * currentValue;
      const portfolioStr = totalValue.toFixed(2);
      headerPortfolioElement.textContent = '$' + formatNumber(portfolioStr);
      
      // Color based on profit/loss
      if (portfolio.sharesOwned > 0) {
        const profitLoss = totalValue - (portfolio.sharesOwned * portfolio.buyPrice);
        if (profitLoss >= 0) {
          headerPortfolioElement.style.color = '#00d18f';
        } else {
          headerPortfolioElement.style.color = '#ff5c7a';
        }
      } else {
        headerPortfolioElement.style.color = '#00d18f';
      }
    }
    
    // Update shares owned in header
    const headerSharesElement = document.getElementById('header-shares');
    if (headerSharesElement) {
      headerSharesElement.textContent = formatShares(portfolio.sharesOwned);
    }
  } catch (error) {
    console.error('Error in updateHeaderStats:', error);
  }
}

// Set max buy amount
function setMaxBuy() {
  const credits = parseFloat(localStorage.getItem('credits')) || 0;
  const maxShares = Math.floor((credits / currentValue) * 10000) / 10000; // Round down to 4 decimals
  const buyAmountEl = document.getElementById('buy-amount');
  if (buyAmountEl) {
    buyAmountEl.value = (maxShares > 0 ? maxShares : 0).toFixed(4);
  }
  updateBuyCost();
}

// Update buy cost display
function updateBuyCost() {
  const buyAmountEl = document.getElementById('buy-amount');
  const buyCostEl = document.getElementById('buy-cost-display');
  if (buyAmountEl && buyCostEl) {
    const buyAmount = parseFloat(buyAmountEl.value) || 0;
    const costInCredits = buyAmount * currentValue;
    buyCostEl.textContent = costInCredits.toFixed(4) + '¢';
  }
}

// Set time filter for graph
function setTimeFilter(seconds) {
  timeFilter = seconds;
  
  // Update button active state
  document.querySelectorAll('.time-filter-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  event.target.classList.add('active');
  
  // Redraw graph
  drawGraph();
}

// Get filtered data based on time filter
function getFilteredData() {
  if (timeFilter === 'all') {
    return stockData;
  }
  
  const startTime = time - timeFilter;
  return stockData.filter(d => d.time >= startTime);
}

// Reset graph function
function resetGraph() {
  // Check if user has any shares
  if (portfolio.sharesOwned > 0) {
    showPopup('You cannot reset the graph while you own shares. Please sell all your shares first.');
    return;
  }

  // Stop current animation
  if (animationId) {
    clearTimeout(animationId);
  }
  
  // Reset only graph data and portfolio (keep timeFilter and updateInterval)
  stockData = [];
  time = 0;
  portfolio = { sharesOwned: 0, buyPrice: 0, buyMarkers: [] };
  sellMarkers = [];
  
  // Hide sell section
  // Sell section now always visible
  
  // Reinitialize
  seedInitialHistory(3600, 10);
  
  // Clear localStorage but preserve time filter and update interval settings
  const savedTimeFilter = timeFilter;
  const savedUpdateInterval = updateInterval;
  localStorage.removeItem('stockMarketState');
  timeFilter = savedTimeFilter;
  updateInterval = savedUpdateInterval;
  updateInterval = savedUpdateInterval;
  
  // Update displays
  updatePortfolioDisplay();
  
  // Restart animation
  startGraphUpdate();
}

// Update credits (from main.js)
function updateCredits(amount) {
  const formattedAmount = parseFloat(amount.toFixed(4));
  document.getElementById('credits').textContent = formattedAmount.toLocaleString("en-US", {minimumFractionDigits: 4, maximumFractionDigits: 4});
  localStorage.setItem('credits', formattedAmount.toFixed(4));
}