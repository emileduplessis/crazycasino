// Blackjack Game State
let gameState = {
  deck: [],
  dealerHand: [],
  playerHand: [],
  splitHand: [],
  bets: { player: 0, split: 0 }, // Each hand carries its own stake
  isPlaying: false,
  isSplit: false,
  currentHand: 'player', // 'player' or 'split'
  busy: false // True while a hand is resolving, so extra clicks are ignored
};

// Helper: Get card value
function getCardValue(rank) {
  if (rank === "A") return 11;
  if (["K", "Q", "J"].includes(rank)) return 10;
  return parseInt(rank, 10);
}

// Helper: Calculate hand total
function calculateHandTotal(cards) {
  let total = 0;
  let aces = 0;

  cards.forEach(card => {
    if (card.options && card.options.faceDown) return;
    const value = getCardValue(card.rank);
    total += value;
    if (card.rank === "A") aces += 1;
  });

  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  return total;
}

// Helper: Check if hand is blackjack
function isBlackjack(cards) {
  return cards.length === 2 && calculateHandTotal(cards) === 21;
}

// Helper: Update display
function updateDisplay() {
  const dealerTotal = calculateHandTotal(gameState.dealerHand);
  const playerTotal = calculateHandTotal(gameState.playerHand);
  
  document.getElementById("dealer-total").textContent = dealerTotal;
  document.getElementById("player-total").textContent = playerTotal;
  
  // Update total styling
  updateTotalStyling("player-total", playerTotal);
  
  if (gameState.isSplit) {
    const splitTotal = calculateHandTotal(gameState.splitHand);
    document.getElementById("split-total").textContent = splitTotal;
    updateTotalStyling("split-total", splitTotal);
  }
  
  // Highlight active hand
  const playerContainer = document.getElementById("player-hand-container");
  const splitContainer = document.getElementById("split-hand-container");
  
  if (gameState.isSplit) {
    playerContainer.classList.toggle("active", gameState.currentHand === 'player');
    splitContainer.classList.toggle("active", gameState.currentHand === 'split');
  }
}

function updateTotalStyling(elementId, total) {
  const el = document.getElementById(elementId);
  el.classList.remove("bust", "blackjack");
  if (total > 21) {
    el.classList.add("bust");
  } else if (total === 21) {
    el.classList.add("blackjack");
  }
}

// Helper: Render hands
function renderHands() {
  window.CardDeck.renderHand(document.getElementById("dealer-hand"), gameState.dealerHand);
  window.CardDeck.renderHand(document.getElementById("player-hand"), gameState.playerHand);
  
  if (gameState.isSplit) {
    window.CardDeck.renderHand(document.getElementById("split-hand"), gameState.splitHand);
  }
  
  updateDisplay();
}

// Helper: Show/hide UI elements
function showElement(id, show = true) {
  const el = document.getElementById(id);
  if (el) el.style.display = show ? 'flex' : 'none';
}

function showBlock(id, show = true) {
  const el = document.getElementById(id);
  if (el) el.style.display = show ? 'block' : 'none';
}

// Helper: Enable/disable buttons
function setButtonState(buttonId, enabled) {
  const btn = document.getElementById(buttonId);
  if (btn) btn.disabled = !enabled;
}

function getActiveHand() {
  return gameState.currentHand === 'player' ? gameState.playerHand : gameState.splitHand;
}

function getActiveBet() {
  return gameState.bets[gameState.currentHand];
}

function updateBetDisplay() {
  const total = gameState.bets.player + gameState.bets.split;
  document.getElementById("current-bet").textContent = total.toFixed(2);
}

function canAct() {
  return gameState.isPlaying && !gameState.busy;
}

function canDoubleDown() {
  return getActiveHand().length === 2 && getActiveBet() <= credits;
}

function canSplit() {
  const hand = gameState.playerHand;
  return !gameState.isSplit && hand.length === 2 &&
    hand[0].rank === hand[1].rank && gameState.bets.player <= credits;
}

// Helper: Lock or unlock the action buttons
function setBusy(busy) {
  gameState.busy = busy;
  setButtonState("hit-btn", !busy);
  setButtonState("stand-btn", !busy);
  setButtonState("double-btn", !busy && canDoubleDown());
  setButtonState("split-btn", !busy && canSplit());
}

// Helper: Show message
function showMessage(msg) {
  const msgEl = document.getElementById("blackjack-message");
  if (msgEl) msgEl.textContent = msg;
}

// Set bet amount
function setBet(amount) {
  document.getElementById("bet-amount").value = amount;
}

// Set all-in bet
function setAllIn() {
  if (typeof credits !== 'undefined') {
    document.getElementById("bet-amount").value = Math.floor(credits);
  }
}

// Deal Cards - Start new game
function dealCards() {
  if (gameState.isPlaying) return;

  const betAmount = parseFloat(document.getElementById("bet-amount").value);
  
  if (isNaN(betAmount) || betAmount <= 0) {
    showPopup("Please enter a valid bet amount!");
    return;
  }
  
  if (betAmount > credits) {
    showPopup("Insufficient credits!");
    return;
  }
  
  // Deduct bet from credits
  updateCredits(-betAmount);
  gameState.bets = { player: betAmount, split: 0 };
  
  // Update UI
  updateBetDisplay();
  showElement("betting-section", false);
  showElement("game-info", true);
  showBlock("game-table", true);
  showElement("action-buttons", true);
  
  // Initialize game
  gameState.deck = window.CardDeck.createDeck();
  gameState.isPlaying = true;
  gameState.isSplit = false;
  gameState.currentHand = 'player';
  
  // Deal initial cards
  gameState.playerHand = [
    window.CardDeck.drawCard(gameState.deck),
    window.CardDeck.drawCard(gameState.deck)
  ];
  
  gameState.dealerHand = [
    window.CardDeck.drawCard(gameState.deck),
    { ...window.CardDeck.drawCard(gameState.deck), options: { faceDown: true } }
  ];
  
  gameState.splitHand = [];
  document.getElementById("split-hand-container").style.display = 'none';
  document.querySelector(".player-section").classList.remove("has-split");
  
  renderHands();
  
  // Check for instant blackjack
  if (isBlackjack(gameState.playerHand)) {
    showMessage("Blackjack! Checking dealer...");
    setBusy(true);
    setTimeout(() => revealDealerAndSettle(), 800);
  } else {
    setBusy(false);
    showMessage("Your turn. Hit or Stand?");
  }
}

// Move on from the current hand: to the split hand if it is waiting, otherwise to the dealer
function finishHand() {
  if (gameState.isSplit && gameState.currentHand === 'player') {
    gameState.currentHand = 'split';
    updateDisplay();
    showMessage("Playing split hand now.");
    setBusy(false);
  } else {
    setTimeout(() => revealDealerAndSettle(), 500);
  }
}

// Hit - Take another card
function hit() {
  if (!canAct()) return;

  const hand = getActiveHand();
  hand.push(window.CardDeck.drawCard(gameState.deck));
  renderHands();

  const total = calculateHandTotal(hand);

  if (total > 21) {
    setBusy(true);
    showMessage(`${gameState.currentHand === 'player' ? 'Your hand' : 'Split hand'} busted!`);
    setTimeout(finishHand, 800);
  } else if (total === 21) {
    setBusy(true);
    showMessage("21! Auto-standing.");
    setTimeout(finishHand, 800);
  } else {
    setBusy(false);
  }
}

// Stand - Keep current hand
function stand() {
  if (!canAct()) return;

  setBusy(true);
  finishHand();
}

// Double Down - Double this hand's bet and take one card
function doubleDown() {
  if (!canAct() || getActiveHand().length !== 2) return;

  const bet = getActiveBet();
  if (bet > credits) {
    showPopup("Insufficient credits to double down!");
    return;
  }

  updateCredits(-bet);
  gameState.bets[gameState.currentHand] = bet * 2;
  updateBetDisplay();
  setBusy(true);

  const hand = getActiveHand();
  hand.push(window.CardDeck.drawCard(gameState.deck));
  renderHands();

  if (calculateHandTotal(hand) > 21) {
    showMessage(`${gameState.currentHand === 'player' ? 'Your hand' : 'Split hand'} busted on double down!`);
  }
  setTimeout(finishHand, 800);
}

// Split - Split pair into two hands
function split() {
  if (!canAct() || !canSplit()) return;

  // The split hand gets its own bet, equal to the original
  updateCredits(-gameState.bets.player);
  gameState.bets.split = gameState.bets.player;
  updateBetDisplay();

  gameState.isSplit = true;
  gameState.splitHand = [gameState.playerHand.pop()];
  gameState.playerHand.push(window.CardDeck.drawCard(gameState.deck));
  gameState.splitHand.push(window.CardDeck.drawCard(gameState.deck));

  document.getElementById("split-hand-container").style.display = 'block';
  document.querySelector(".player-section").classList.add("has-split");

  renderHands();
  setBusy(false);
  showMessage("Playing first hand. Hit or Stand?");
}

// Reveal dealer cards and settle bets
function revealDealerAndSettle() {
  // Flip dealer's face-down card
  gameState.dealerHand.forEach(card => {
    if (card.options && card.options.faceDown) {
      delete card.options.faceDown;
    }
  });
  
  // Add flip animation
  const dealerCards = document.querySelectorAll("#dealer-hand .card");
  dealerCards.forEach(card => card.classList.add("flip-animation"));
  
  renderHands();
  
  // Dealer draws until 17 or higher
  setTimeout(() => {
    dealerDrawCards();
  }, 600);
}

function dealerDrawCards() {
  let dealerTotal = calculateHandTotal(gameState.dealerHand);
  
  if (dealerTotal < 17) {
    gameState.dealerHand.push(window.CardDeck.drawCard(gameState.deck));
    renderHands();
    setTimeout(() => dealerDrawCards(), 600);
  } else {
    setTimeout(() => settleBets(), 800);
  }
}

// Compare one hand with the dealer and return its outcome and payout (stake included)
function settleHand(cards, bet, dealerTotal, blackjackPays) {
  const total = calculateHandTotal(cards);

  if (total > 21) return { outcome: 'bust', payout: 0 };
  if (dealerTotal <= 21 && total < dealerTotal) return { outcome: 'lose', payout: 0 };
  if (total === dealerTotal) return { outcome: 'push', payout: bet };
  return {
    outcome: dealerTotal > 21 ? 'dealer-bust' : 'win',
    payout: bet * (blackjackPays && isBlackjack(cards) ? 2.5 : 2)
  };
}

function settleBets() {
  const dealerTotal = calculateHandTotal(gameState.dealerHand);

  const playerMessages = {
    bust: "You busted! ",
    lose: "Dealer wins! ",
    push: "Push! ",
    'dealer-bust': "Dealer busted! You win! ",
    win: "You win! "
  };
  const splitMessages = {
    bust: "Split busted!",
    lose: "Split loses!",
    push: "Split pushes!",
    'dealer-bust': "Split wins!",
    win: "Split wins!"
  };

  // 21 on a split hand is an ordinary 21, so it does not get the blackjack payout
  const player = settleHand(gameState.playerHand, gameState.bets.player, dealerTotal, !gameState.isSplit);
  let resultMessage = playerMessages[player.outcome];
  let totalWinnings = player.payout;

  if (gameState.isSplit) {
    const splitResult = settleHand(gameState.splitHand, gameState.bets.split, dealerTotal, false);
    resultMessage += splitMessages[splitResult.outcome];
    totalWinnings += splitResult.payout;
  }
  
  // Award winnings
  if (totalWinnings > 0) {
    updateCredits(totalWinnings);
    resultMessage += ` Won: $${totalWinnings.toFixed(2)}`;
  }
  
  showMessage(resultMessage);
  
  // Show deal button again
  setTimeout(() => resetGame(), 2000);
}

function resetGame() {
  gameState.isPlaying = false;
  showElement("betting-section", true);
  showElement("game-info", false);
  showBlock("game-table", false);
  showElement("action-buttons", false);
  
  setButtonState("deal-btn", true);
}
