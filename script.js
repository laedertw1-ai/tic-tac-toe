/**
 * 極光霓虹井字棋 (Neon Tic-Tac-Toe) - 遊戲控制邏輯
 */

/* === WINNING COMBINATIONS === */
const WINNING_COMBINATIONS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // 橫向
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // 縱向
    [0, 4, 8], [2, 4, 6]             // 對角線
];

/* === WEB AUDIO SOUND SYSTEM === */
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }
    
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }
    
    playTone(freq, type, duration, delay = 0) {
        if (this.muted) return;
        this.init();
        
        try {
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
            
            gainNode.gain.setValueAtTime(0.08, this.ctx.currentTime + delay);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + delay + duration);
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.start(this.ctx.currentTime + delay);
            osc.stop(this.ctx.currentTime + delay + duration);
        } catch (e) {
            console.error("Web Audio API Error:", e);
        }
    }
    
    playTap() {
        this.playTone(587.33, 'sine', 0.12); // D5
    }
    
    playAI() {
        this.playTone(440, 'sine', 0.15); // A4
    }
    
    playWin() {
        // C Major Arpeggio (C5 -> E5 -> G5 -> C6)
        this.playTone(523.25, 'triangle', 0.2, 0);     // C5
        this.playTone(659.25, 'triangle', 0.2, 0.08);  // E5
        this.playTone(783.99, 'triangle', 0.2, 0.16);  // G5
        this.playTone(1046.50, 'triangle', 0.5, 0.24); // C6
    }
    
    playTie() {
        // Descending chiptune buzz
        this.playTone(349.23, 'sawtooth', 0.15, 0);    // F4
        this.playTone(293.66, 'sawtooth', 0.3, 0.08);  // D4
    }
    
    playReset() {
        this.playTone(659.25, 'sine', 0.08); // E5
        this.playTone(880.00, 'sine', 0.15, 0.05); // A5
    }
}

/* === CANVAS CONFETTI PARTICLE SYSTEM === */
class ConfettiSystem {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.active = false;
        
        window.addEventListener('resize', () => {
            if (this.active) this.resizeCanvas();
        });
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    start() {
        this.resizeCanvas();
        this.canvas.style.display = 'block';
        this.active = true;
        this.particles = [];
        
        const colors = [
            '#00f2fe', // Neon Cyan
            '#ff007f', // Neon Pink
            '#39ff14', // Neon Green
            '#ffff00', // Neon Yellow
            '#bd00ff', // Violet
            '#ff8a00'  // Orange
        ];
        
        // Generate 120 particles
        for (let i = 0; i < 120; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * -this.canvas.height - 20,
                size: Math.random() * 8 + 6,
                color: colors[Math.floor(Math.random() * colors.length)],
                speedX: Math.random() * 4 - 2,
                speedY: Math.random() * 4 + 4,
                rotation: Math.random() * 360,
                rotationSpeed: Math.random() * 8 - 4
            });
        }
        
        this.animate();
    }
    
    stop() {
        this.active = false;
        this.canvas.style.display = 'none';
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    animate() {
        if (!this.active) return;
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        let allOut = true;
        
        this.particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX + Math.sin(p.y / 40) * 0.4;
            p.rotation += p.rotationSpeed;
            
            if (p.y < this.canvas.height + 20) {
                allOut = false;
            }
            
            this.ctx.save();
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate(p.rotation * Math.PI / 180);
            this.ctx.fillStyle = p.color;
            this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            this.ctx.restore();
        });
        
        if (allOut) {
            this.stop();
        } else {
            requestAnimationFrame(() => this.animate());
        }
    }
}

/* === GAME MANAGEMENT CLASS === */
class TicTacToeGame {
    constructor() {
        // Instantiations
        this.sound = new SoundEngine();
        this.confetti = new ConfettiSystem('confetti-canvas');
        
        // Game Settings
        this.gameMode = 'pvp'; // 'pvp' or 'ai'
        this.aiDifficulty = 'easy'; // 'easy', 'medium', 'impossible'
        this.playerSymbol = 'X'; // Human symbol in AI mode (X plays first, O plays second)
        
        // Match States
        this.boardState = Array(9).fill("");
        this.currentPlayer = 'X'; // X starts the game
        this.gameActive = true;
        this.scores = { X: 0, O: 0, ties: 0 };
        this.isProcessingAI = false;
        
        // Cache DOM elements
        this.initDOMElements();
        // Bind UI Events
        this.bindEvents();
    }
    
    initDOMElements() {
        // Screens
        this.menuScreen = document.getElementById('menu-screen');
        this.gameScreen = document.getElementById('game-screen');
        
        // Buttons
        this.startBtn = document.getElementById('start-game-btn');
        this.backBtn = document.getElementById('back-to-menu-btn');
        this.resetBtn = document.getElementById('reset-board-btn');
        this.muteBtn = document.getElementById('global-mute-btn');
        this.playAgainBtn = document.getElementById('play-again-btn');
        this.menuQuitBtn = document.getElementById('menu-quit-btn');
        
        // Mode & Submenus
        this.modeButtons = document.querySelectorAll('.mode-btn');
        this.aiSettings = document.getElementById('ai-settings');
        this.difficultyButtons = document.querySelectorAll('.pill-btn');
        this.symbolButtons = document.querySelectorAll('.symbol-btn');
        
        // Gameplay UI Elements
        this.cells = document.querySelectorAll('.cell');
        this.turnIndicator = document.getElementById('turn-indicator');
        this.turnPlayer = document.getElementById('turn-player');
        this.modeBadge = document.getElementById('mode-badge');
        this.scoreX = document.getElementById('score-x');
        this.scoreO = document.getElementById('score-o');
        this.scoreTies = document.getElementById('score-ties');
        
        // Overlay / Modal
        this.resultOverlay = document.getElementById('result-overlay');
        this.resultTitle = document.getElementById('result-title');
        this.resultSubtitle = document.getElementById('result-subtitle');
        this.resultSymbolBox = document.getElementById('result-symbol-box');
    }
    
    bindEvents() {
        // Mode Select
        this.modeButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.sound.playTap();
                this.modeButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                const selectedMode = btn.dataset.mode;
                this.gameMode = selectedMode;
                
                if (selectedMode === 'ai') {
                    this.aiSettings.classList.add('show');
                } else {
                    this.aiSettings.classList.remove('show');
                }
            });
        });
        
        // Difficulty Select
        this.difficultyButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.sound.playTap();
                this.difficultyButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.aiDifficulty = btn.dataset.diff;
            });
        });
        
        // Symbol Select
        this.symbolButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.sound.playTap();
                this.symbolButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.playerSymbol = btn.dataset.symbol;
            });
        });
        
        // Sound Toggle
        this.muteBtn.addEventListener('click', () => {
            this.sound.muted = !this.sound.muted;
            const soundOnIcon = this.muteBtn.querySelector('.icon-sound-on');
            const soundOffIcon = this.muteBtn.querySelector('.icon-sound-off');
            
            if (this.sound.muted) {
                soundOnIcon.classList.add('hide');
                soundOffIcon.classList.remove('hide');
            } else {
                this.sound.init(); // Initialize audio context
                soundOnIcon.classList.remove('hide');
                soundOffIcon.classList.add('hide');
            }
        });
        
        // Start Game
        this.startBtn.addEventListener('click', () => {
            this.sound.playTap();
            this.setupNewMatch(true); // Complete match state reset (including scores)
            this.menuScreen.classList.remove('active');
            this.gameScreen.classList.add('active');
        });
        
        // Return to Menu
        this.backBtn.addEventListener('click', () => {
            this.sound.playTap();
            this.gameScreen.classList.remove('active');
            this.menuScreen.classList.add('active');
            this.confetti.stop();
        });
        
        // Reset Board
        this.resetBtn.addEventListener('click', () => {
            this.sound.playReset();
            this.setupNewMatch(false); // Play again (keep scores)
        });
        
        // Overlay Buttons
        this.playAgainBtn.addEventListener('click', () => {
            this.sound.playReset();
            this.resultOverlay.classList.remove('show');
            this.confetti.stop();
            this.setupNewMatch(false);
        });
        
        this.menuQuitBtn.addEventListener('click', () => {
            this.sound.playTap();
            this.resultOverlay.classList.remove('show');
            this.confetti.stop();
            this.gameScreen.classList.remove('active');
            this.menuScreen.classList.add('active');
        });
        
        // Board Cells
        this.cells.forEach(cell => {
            cell.addEventListener('click', () => this.handleCellClick(cell));
            cell.addEventListener('mouseenter', () => this.handleCellHoverEnter(cell));
            cell.addEventListener('mouseleave', () => this.handleCellHoverLeave(cell));
        });
    }
    
    /* === MATCH SETUP & RUNTIME === */
    setupNewMatch(resetScores = false) {
        this.boardState.fill("");
        this.currentPlayer = 'X';
        this.gameActive = true;
        this.isProcessingAI = false;
        
        if (resetScores) {
            this.scores = { X: 0, O: 0, ties: 0 };
            this.updateScoreboardUI();
        }
        
        // Reset Board UI
        this.cells.forEach(cell => {
            cell.className = 'cell';
            cell.innerHTML = '';
        });
        
        // Update Turn & Mode Badges
        this.updateTurnIndicatorUI();
        this.updateModeBadgeUI();
        
        // AI Turn triggering (if AI plays first as X)
        if (this.gameMode === 'ai' && this.playerSymbol === 'O') {
            this.triggerAIMove();
        }
    }
    
    updateScoreboardUI() {
        this.scoreX.textContent = this.scores.X;
        this.scoreO.textContent = this.scores.O;
        this.scoreTies.textContent = this.scores.ties;
        
        // Micro-animation bounce on scoreboard
        [this.scoreX, this.scoreO, this.scoreTies].forEach(el => {
            el.classList.add('score-pop');
            setTimeout(() => el.classList.remove('score-pop'), 200);
        });
    }
    
    updateTurnIndicatorUI() {
        this.turnPlayer.textContent = this.currentPlayer;
        
        // Visual theme matching active player
        if (this.currentPlayer === 'X') {
            this.turnPlayer.className = 'turn-val player-x-color';
            this.turnIndicator.className = 'turn-indicator neon-shadow-cyan';
        } else {
            this.turnPlayer.className = 'turn-val player-o-color';
            this.turnIndicator.className = 'turn-indicator neon-shadow-pink';
        }
    }
    
    updateModeBadgeUI() {
        if (this.gameMode === 'pvp') {
            this.modeBadge.textContent = '雙人對戰';
        } else {
            let diffText = '簡單';
            if (this.aiDifficulty === 'medium') diffText = '中等';
            if (this.aiDifficulty === 'impossible') diffText = '極限';
            this.modeBadge.textContent = `人機 (${diffText})`;
        }
    }
    
    handleCellHoverEnter(cell) {
        if (!this.gameActive || this.isProcessingAI) return;
        const index = parseInt(cell.dataset.index);
        
        if (this.boardState[index] === "") {
            cell.classList.add(this.currentPlayer === 'X' ? 'hover-x' : 'hover-o');
        }
    }
    
    handleCellHoverLeave(cell) {
        cell.classList.remove('hover-x', 'hover-o');
    }
    
    handleCellClick(cell) {
        if (!this.gameActive || this.isProcessingAI) return;
        const index = parseInt(cell.dataset.index);
        
        if (this.boardState[index] !== "") return;
        
        // Perform Move
        this.makeMove(index, this.currentPlayer);
        this.sound.playTap();
        
        // Check outcome
        if (this.checkWin(this.boardState, this.currentPlayer)) {
            this.endMatch('win');
            return;
        }
        
        if (this.checkTie(this.boardState)) {
            this.endMatch('tie');
            return;
        }
        
        // Next Turn
        this.currentPlayer = this.currentPlayer === 'X' ? 'O' : 'X';
        this.updateTurnIndicatorUI();
        
        // If VS AI mode, queue computer move
        if (this.gameMode === 'ai') {
            this.triggerAIMove();
        }
    }
    
    makeMove(index, player) {
        this.boardState[index] = player;
        const cell = this.cells[index];
        cell.classList.remove('hover-x', 'hover-o');
        cell.classList.add('marked');
        
        // Inject SVG drawing elements dynamically
        if (player === 'X') {
            cell.innerHTML = `
                <svg viewBox="0 0 100 100">
                    <line class="x-line" x1="20" y1="20" x2="80" y2="80" />
                    <line class="x-line x-line-2" x1="80" y1="20" x2="20" y2="80" />
                </svg>
            `;
        } else {
            cell.innerHTML = `
                <svg viewBox="0 0 100 100">
                    <circle class="o-circle" cx="50" cy="50" r="30" />
                </svg>
            `;
        }
    }
    
    /* === GAME OVER MANAGEMENT === */
    endMatch(result) {
        this.gameActive = false;
        
        if (result === 'win') {
            this.scores[this.currentPlayer]++;
            this.updateScoreboardUI();
            
            // Play win audio
            this.sound.playWin();
            
            // Highlight the winning row/column/diagonal cells
            const winningCombo = this.getWinningCombination(this.boardState, this.currentPlayer);
            if (winningCombo) {
                winningCombo.forEach(idx => {
                    this.cells[idx].classList.add('win-cell');
                });
            }
            
            // Set up result overlay
            this.resultTitle.textContent = `玩家 ${this.currentPlayer} 獲勝！`;
            this.resultTitle.className = this.currentPlayer === 'X' ? 'result-title player-x-color' : 'result-title player-o-color';
            this.resultSubtitle.textContent = this.gameMode === 'ai' 
                ? (this.currentPlayer === this.playerSymbol ? '太棒了！您擊敗了電腦！' : '別灰心，再試一次吧！')
                : '一場精彩完美的勝利！';
                
            this.setResultSymbol(this.currentPlayer);
            
            // Confetti effect start
            setTimeout(() => {
                this.confetti.start();
                this.resultOverlay.classList.add('show');
            }, 1000);
            
        } else {
            this.scores.ties++;
            this.updateScoreboardUI();
            this.sound.playTie();
            
            this.resultTitle.textContent = '平手！';
            this.resultTitle.className = 'result-title';
            this.resultSubtitle.textContent = '雙方勢均力敵，難分高下！';
            
            this.setResultSymbol('TIE');
            
            setTimeout(() => {
                this.resultOverlay.classList.add('show');
            }, 800);
        }
    }
    
    setResultSymbol(player) {
        if (player === 'X') {
            this.resultSymbolBox.innerHTML = `
                <svg viewBox="0 0 100 100" class="player-x-color">
                    <line class="x-line" x1="20" y1="20" x2="80" y2="80" />
                    <line class="x-line x-line-2" x1="80" y1="20" x2="20" y2="80" />
                </svg>
            `;
        } else if (player === 'O') {
            this.resultSymbolBox.innerHTML = `
                <svg viewBox="0 0 100 100" class="player-o-color">
                    <circle class="o-circle" cx="50" cy="50" r="30" />
                </svg>
            `;
        } else {
            // Tie illustration (handshake emoji or scale balance symbol using SVG)
            this.resultSymbolBox.innerHTML = `
                <svg viewBox="0 0 100 100" style="color: var(--text-secondary);">
                    <circle cx="35" cy="50" r="15" fill="none" stroke="currentColor" stroke-width="8"/>
                    <circle cx="65" cy="50" r="15" fill="none" stroke="currentColor" stroke-width="8"/>
                    <line x1="10" y1="75" x2="90" y2="75" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
                </svg>
            `;
        }
    }
    
    /* === WIN/TIE DETECTION HELPERS === */
    checkWin(board, symbol) {
        return WINNING_COMBINATIONS.some(combination => {
            return combination.every(index => board[index] === symbol);
        });
    }
    
    checkTie(board) {
        return board.every(cell => cell !== "");
    }
    
    getWinningCombination(board, symbol) {
        return WINNING_COMBINATIONS.find(combination => {
            return combination.every(index => board[index] === symbol);
        }) || null;
    }
    
    /* === AI RUNTIME LOGIC === */
    triggerAIMove() {
        this.isProcessingAI = true;
        
        // Dynamic thinking latency to mimic natural play
        const thinkingTime = Math.random() * 300 + 400; // 400ms - 700ms
        
        setTimeout(() => {
            if (!this.gameActive) {
                this.isProcessingAI = false;
                return;
            }
            
            const aiMoveIndex = this.calculateAIMove();
            this.makeMove(aiMoveIndex, this.currentPlayer);
            this.sound.playAI();
            
            // Check win/tie
            if (this.checkWin(this.boardState, this.currentPlayer)) {
                this.isProcessingAI = false;
                this.endMatch('win');
                return;
            }
            
            if (this.checkTie(this.boardState)) {
                this.isProcessingAI = false;
                this.endMatch('tie');
                return;
            }
            
            // Next Turn
            this.currentPlayer = this.currentPlayer === 'X' ? 'O' : 'X';
            this.updateTurnIndicatorUI();
            this.isProcessingAI = false;
        }, thinkingTime);
    }
    
    calculateAIMove() {
        const aiSymbol = this.playerSymbol === 'X' ? 'O' : 'X';
        const humanSymbol = this.playerSymbol;
        
        // 1. EASY DIFFICULTY: random moves
        if (this.aiDifficulty === 'easy') {
            return this.getRandomMove();
        }
        
        // 2. MEDIUM DIFFICULTY: check win/block, else random/smart mix
        if (this.aiDifficulty === 'medium') {
            // A. Check if AI can win immediately
            const immediateWin = this.findWinningCell(this.boardState, aiSymbol);
            if (immediateWin !== null) return immediateWin;
            
            // B. Block player from winning
            const immediateBlock = this.findWinningCell(this.boardState, humanSymbol);
            if (immediateBlock !== null) return immediateBlock;
            
            // C. 40% probability of impossible minimax move, else random empty cell
            if (Math.random() < 0.4) {
                return this.getMinimaxMove();
            } else {
                return this.getRandomMove();
            }
        }
        
        // 3. IMPOSSIBLE DIFFICULTY: minimax optimal path
        return this.getMinimaxMove();
    }
    
    getRandomMove() {
        const emptyIndices = this.boardState
            .map((val, idx) => val === "" ? idx : null)
            .filter(val => val !== null);
            
        return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }
    
    findWinningCell(board, symbol) {
        for (let i = 0; i < 9; i++) {
            if (board[i] === "") {
                board[i] = symbol;
                const isWin = this.checkWin(board, symbol);
                board[i] = "";
                if (isWin) return i;
            }
        }
        return null;
    }
    
    getMinimaxMove() {
        const aiSymbol = this.playerSymbol === 'X' ? 'O' : 'X';
        
        // Fast start strategy: if board is empty, pick center or corner
        const emptyCount = this.boardState.filter(c => c === "").length;
        if (emptyCount === 9) {
            const firstMoves = [0, 2, 4, 6, 8];
            return firstMoves[Math.floor(Math.random() * firstMoves.length)];
        }
        
        let bestScore = -Infinity;
        let bestMove = null;
        
        for (let i = 0; i < 9; i++) {
            if (this.boardState[i] === "") {
                this.boardState[i] = aiSymbol;
                const score = this.minimax(this.boardState, 0, false);
                this.boardState[i] = "";
                
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = i;
                }
            }
        }
        
        return bestMove;
    }
    
    minimax(tempBoard, depth, isMaximizing) {
        const aiSymbol = this.playerSymbol === 'X' ? 'O' : 'X';
        const humanSymbol = this.playerSymbol;
        
        // Base case returns
        if (this.checkWin(tempBoard, aiSymbol)) {
            return 10 - depth;
        }
        if (this.checkWin(tempBoard, humanSymbol)) {
            return depth - 10;
        }
        if (this.checkTie(tempBoard)) {
            return 0;
        }
        
        if (isMaximizing) {
            let bestScore = -Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === "") {
                    tempBoard[i] = aiSymbol;
                    const score = this.minimax(tempBoard, depth + 1, false);
                    tempBoard[i] = "";
                    bestScore = Math.max(score, bestScore);
                }
            }
            return bestScore;
        } else {
            let bestScore = Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === "") {
                    tempBoard[i] = humanSymbol;
                    const score = this.minimax(tempBoard, depth + 1, true);
                    tempBoard[i] = "";
                    bestScore = Math.min(score, bestScore);
                }
            }
            return bestScore;
        }
    }
}

/* === INITIALIZE GAME === */
document.addEventListener('DOMContentLoaded', () => {
    window.ticTacToe = new TicTacToeGame();
});
