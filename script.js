"use strict";

var TURN_MS = 30000;      // length of one turn
var LOCK_MS = 350;        // short pause to show the selected move
var READY_DELAY_MS = 700; // stops a double tap skipping the handover

var names = ["Player 1", "Player 2"];
var scores = [0, 0];
var draws = 0;
var round = 1;
var current = 0;             // 0 = Player 1, 1 = Player 2
var moves = [null, null];    // null means no move
var phase = "setup";         // setup, turn, locked, pass or result
var target = 0;              // 0 means Endless
var matchOver = false;
var vsComputer = false;      // NEW
var savedName2 = "";         // NEW: keeps the typed Player 2 name

var timerId = null;
var waitId = null;
var deadline = 0;

var choiceButtons = document.querySelectorAll(".choice");
var modeRadios = document.querySelectorAll('[name="mode"]');
var opponentRadios = document.querySelectorAll('[name="opponent"]');
var targetButtons = document.querySelectorAll(".suggestions button");

function get(id) {
  return document.getElementById(id);
}

/* ---------- Rules ---------- */

// Returns 0 or 1 (the winner), "draw", or "none" (both missed)
function evaluateRound(a, b) {
  if (a === null && b === null) { return "none"; }
  if (a === null) { return 1; }
  if (b === null) { return 0; }
  if (a === b) { return "draw"; }
  if ((a === "rock" && b === "scissors") ||
      (a === "paper" && b === "rock") ||
      (a === "scissors" && b === "paper")) {
    return 0;
  }
  return 1;
}

// NEW: random move for the Computer
function computerMove() {
  var options = ["rock", "paper", "scissors"];
  return options[Math.floor(Math.random() * 3)];
}

/* ---------- Screen updates ---------- */

function renderScores() {
  for (var i = 0; i < 2; i++) {
    var n = i + 1;
    get("label-" + n).textContent = names[i];
    get("score-" + n).textContent = scores[i];
    if (phase === "turn" && current === i) {
      get("card-" + n).classList.add("active");
    } else {
      get("card-" + n).classList.remove("active");
    }
  }
  get("round-num").textContent = round;
  get("draw-score").textContent = draws;
}

function show(newPhase, headingId) {
  var screens = ["setup", "turn", "pass", "result"];
  phase = newPhase;
  for (var i = 0; i < screens.length; i++) {
    get("screen-" + screens[i]).hidden = screens[i] !== newPhase;
  }
  renderScores();
  if (headingId) { get(headingId).focus(); }
}

function stopTimers() {
  clearInterval(timerId);
  clearTimeout(waitId);
}

function renderTimer(msLeft) {
  var seconds = Math.ceil(msLeft / 1000);
  get("seconds").textContent = seconds;
  get("timer").style.setProperty("--left", msLeft / TURN_MS);
  if (seconds <= 5) {
    get("timer").classList.add("urgent");
  } else {
    get("timer").classList.remove("urgent");
  }
}

function clearSelection() {
  for (var i = 0; i < choiceButtons.length; i++) {
    choiceButtons[i].disabled = false;
    choiceButtons[i].classList.remove("selected");
  }
}

/* ---------- Turns ---------- */

// Compares with a deadline so a background tab cannot stretch a turn
function tick() {
  if (phase !== "turn" || vsComputer) { return; } // CHANGED
  var msLeft = Math.max(0, deadline - Date.now());
  renderTimer(msLeft);
  if (msLeft === 0) { endTurn(null); }
}

function startTurn(player) {
  stopTimers();
  current = player;
  clearSelection();
  if (vsComputer) {
    get("turn-round").textContent = "Round " + round;
    get("choose-legend").textContent = "Choose your move.";
  } else {
    get("turn-round").textContent = "Round " + round + ", turn " + (player + 1) + " of 2";
    get("choose-legend").textContent = "Choose your move. Keep the screen to yourself.";
  }
  get("turn-title").textContent = names[player] + "’s turn";
  // CHANGED: the timer is only for Player vs. Player
  get("timer").hidden = vsComputer;
  if (!vsComputer) {
    deadline = Date.now() + TURN_MS;
    renderTimer(TURN_MS);
  }
  show("turn", "turn-title");
  if (!vsComputer) {
    timerId = setInterval(tick, 100);
  }
}

function choose(button) {
  if (phase !== "turn") { return; }
  if (!vsComputer && Date.now() >= deadline) { // CHANGED
    endTurn(null);
    return;
  }
  stopTimers();
  phase = "locked"; // no second choice
  for (var i = 0; i < choiceButtons.length; i++) {
    choiceButtons[i].disabled = true;
  }
  button.classList.add("selected");
  var move = button.getAttribute("data-choice");
  waitId = setTimeout(function () { endTurn(move); }, LOCK_MS);
}

function endTurn(move) {
  stopTimers();
  clearSelection(); // leave no trace of the choice
  moves[current] = move;
  if (vsComputer) {
    // NEW: no handover screen, the Computer picks and we reveal
    moves[1] = computerMove();
    reveal();
  } else if (current === 0) {
    showPass();
  } else {
    reveal();
  }
}

function showPass() {
  var ready = get("ready");
  if (moves[0] === null) {
    get("pass-finished").textContent = names[0] + " ran out of time";
    get("pass-note").textContent = "Any move from " + names[1] + " wins the round.";
  } else {
    get("pass-finished").textContent = names[0] + " has finished";
    get("pass-note").textContent = names[0] + "’s move is locked in and hidden.";
  }
  get("pass-title").textContent = "Pass the device to " + names[1];
  ready.textContent = names[1] + " is ready";
  ready.disabled = true;
  show("pass", "pass-title");
  waitId = setTimeout(function () { ready.disabled = false; }, READY_DELAY_MS);
}

/* ---------- Results ---------- */

function reveal() {
  var result = evaluateRound(moves[0], moves[1]);
  if (result === "draw") {
    draws = draws + 1;
    get("outcome").textContent = "It’s a draw";
  } else if (result === "none") {
    get("outcome").textContent = "No winner this round";
  } else {
    scores[result] = scores[result] + 1;
    get("outcome").textContent = names[result] + " wins the round";
  }

  for (var i = 0; i < 2; i++) {
    var n = i + 1;
    var look = "";
    if (result === "draw") {
      look = "draw";
    } else if (result === i) {
      look = "win";
    } else if (result !== "none") {
      look = "lose";
    }
    get("pick-" + n).className = "pick " + look;
    get("who-" + n).textContent = names[i];
    if (moves[i] === null) {
      get("icon-" + n).setAttribute("href", "#i-missed");
      get("choice-" + n).textContent = "Missed turn";
    } else {
      get("icon-" + n).setAttribute("href", "#i-" + moves[i]);
      get("choice-" + n).textContent = moves[i].charAt(0).toUpperCase() + moves[i].slice(1);
    }
  }

  get("result-round").textContent = "Round " + round + " result";

  // Has the round winner reached the target?
  if ((result === 0 || result === 1) && target > 0 && scores[result] === target) {
    matchOver = true;
    get("match-title").textContent = names[result] + " wins the match";
    get("match-score").textContent = "Final score: " + names[0] + " " + scores[0] + " – " + scores[1] + " " + names[1];
    if (target === 1) {
      get("match-target").textContent = "Winning target: 1 win";
    } else {
      get("match-target").textContent = "Winning target: " + target + " wins";
    }
    get("match").hidden = false;
    get("next").hidden = true;
    show("result", "match-title");
  } else {
    show("result", "outcome");
  }
}

function clearResult() {
  get("match").hidden = true;
  get("next").hidden = false;
  for (var n = 1; n <= 2; n++) {
    get("icon-" + n).removeAttribute("href");
    get("choice-" + n).textContent = "";
    get("pick-" + n).className = "pick";
  }
  get("outcome").textContent = "";
}

/* ---------- Setup ---------- */

// NEW: lock the Player 2 name to "Computer" when needed
function updateOpponent() {
  var input = get("name-2");
  var computerChosen = opponentRadios[1].checked;

  // CHANGED: the setup hint matches the opponent
  if (computerChosen) {
    get("timer-hint").textContent = "Take your time choosing your move against the Computer.";
  } else {
    get("timer-hint").textContent = "Each turn lasts 30 seconds. If one player runs out of time, the other wins the round. If both do, nobody scores.";
  }

  if (computerChosen && !input.disabled) {
    savedName2 = input.value;
    input.value = "Computer";
    input.disabled = true;
  } else if (!computerChosen && input.disabled) {
    input.value = savedName2;
    input.disabled = false;
  }
}

function startGame() {
  if (phase !== "setup") { return; }
  var first = get("name-1").value.trim() || "Player 1";
  var second = get("name-2").value.trim() || "Player 2";
  vsComputer = opponentRadios[1].checked;
  if (first.toLowerCase() === second.toLowerCase()) {
    if (vsComputer) {
      first = first + " (1)";
    } else {
      second = second + " (2)";
    }
  }

  var newTarget = 0;
  get("target-error").hidden = true;
  if (!get("target-settings").disabled) {
    newTarget = Number(get("target").value);
    // must be a whole number, 1 or more
    if (newTarget < 1 || newTarget % 1 !== 0) {
      get("target-error").hidden = false;
      get("target").focus();
      return;
    }
  }

  names = [first, second];
  target = newTarget;
  startTurn(0);
}

function nextRound() {
  if (phase !== "result" || matchOver) { return; }
  round = round + 1;
  moves = [null, null];
  clearResult();
  startTurn(0);
}

function resetGame() {
  stopTimers();
  names = ["Player 1", "Player 2"];
  scores = [0, 0];
  draws = 0;
  round = 1;
  current = 0;
  moves = [null, null];
  matchOver = false;
  clearResult();
  show("setup");
}

/* ---------- Events ---------- */

for (var i = 0; i < choiceButtons.length; i++) {
  choiceButtons[i].addEventListener("click", function (event) {
    if (event.detail > 1) { return; } // ignore a double click
    choose(this);
  });
}

for (var j = 0; j < modeRadios.length; j++) {
  modeRadios[j].addEventListener("change", function () {
    get("target-settings").disabled = this.value !== "target";
    get("target-error").hidden = true;
  });
}

for (var k = 0; k < opponentRadios.length; k++) {
  opponentRadios[k].addEventListener("change", updateOpponent);
}

for (var m = 0; m < targetButtons.length; m++) {
  targetButtons[m].addEventListener("click", function () {
    get("target").value = this.textContent;
    get("target-error").hidden = true;
  });
}

get("start").addEventListener("click", startGame);
get("ready").addEventListener("click", function () {
  if (phase === "pass" && !this.disabled) { startTurn(1); }
});
get("next").addEventListener("click", function (event) {
  if (event.detail <= 1) { nextRound(); }
});
get("reset").addEventListener("click", resetGame);
get("play-again").addEventListener("click", resetGame);
document.addEventListener("visibilitychange", tick);

updateOpponent();
resetGame();
