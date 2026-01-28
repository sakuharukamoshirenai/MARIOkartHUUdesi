export class UI {
    constructor(game) {
        this.game = game;
        this.speedEl = document.getElementById('speed-display');
        this.timeEl = document.getElementById('time-display');
        this.lapEl = document.getElementById('lap-display');
        this.itemSlotEl = document.getElementById('current-item');
        this.overlayEl = document.getElementById('overlay-message');
        this.stageSelectorEl = document.getElementById('stage-selector');
        this.messageEl = document.getElementById('message-text');

        // Settings Elements
        this.settingsPanel = document.getElementById('settings-panel');
        this.sensInput = document.getElementById('setting-sensitivity');
        this.resInput = document.getElementById('setting-resolution');
        this.diffInput = document.getElementById('setting-difficulty');

        this.settings = {
            sensitivity: 1.0,
            resolution: 1.0,
            difficulty: 'normal'
        };

        this.startTime = 0;
        this.gameStarted = false;
        this.currentLap = 1;
        this.totalLaps = 3;

        this.initStageButtons();
        this.initSettings();
    }

    initSettings() {
        document.getElementById('settings-toggle-btn').onclick = () => {
            this.settingsPanel.classList.toggle('hidden');
        };
        document.getElementById('settings-close').onclick = () => {
            this.settingsPanel.classList.add('hidden');
        };

        this.sensInput.onchange = (e) => this.settings.sensitivity = parseFloat(e.target.value);
        this.resInput.onchange = (e) => {
            this.settings.resolution = parseFloat(e.target.value);
            this.game.renderer.setPixelRatio(this.settings.resolution);
        };
        this.diffInput.onchange = (e) => this.settings.difficulty = e.target.value;
    }

    initStageButtons() {
        document.querySelectorAll('.stage-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectStage(btn.getAttribute('data-stage'));
            });
        });
    }

    selectStage(stageKey) {
        this.stageSelectorEl.classList.add('hidden');
        this.messageEl.classList.remove('hidden');
        this.game.loadStage(stageKey);

        this.currentLap = 1;
        this.lapEl.innerHTML = `1<span class="total">/3</span>`;

        let count = 3;
        this.messageEl.innerText = count;
        const timer = setInterval(() => {
            count--;
            if (count > 0) {
                this.messageEl.innerText = count;
            } else if (count === 0) {
                this.messageEl.innerText = "GO!";
                this.gameStarted = true;
                this.startTime = Date.now();
            } else {
                clearInterval(timer);
                this.overlayEl.classList.add('hidden');
                this.messageEl.classList.add('hidden');
            }
        }, 1000);
    }

    updateLap() {
        if (this.currentLap >= this.totalLaps) {
            this.finishGame();
        } else {
            this.currentLap++;
            this.lapEl.innerHTML = `${this.currentLap}<span class="total">/3</span>`;
            this.showLargeMessage(`LAP ${this.currentLap}`);

            // Fix: Clear possible fog blur build-up by re-applying stage settings
            if (this.game.course) {
                const stage = this.game.course.stages[this.game.course.currentStage];
                this.game.scene.fog.density = stage.fogDensity;
            }
        }
    }

    showLargeMessage(txt) {
        this.messageEl.innerText = txt;
        this.messageEl.classList.remove('hidden');
        this.overlayEl.classList.remove('hidden');
        setTimeout(() => {
            this.messageEl.classList.add('hidden');
            this.overlayEl.classList.add('hidden');
        }, 2000);
    }

    finishGame() {
        this.gameStarted = false;
        const finalTime = this.timeEl.innerText;
        this.messageEl.innerText = "FINISH!";
        this.messageEl.classList.remove('hidden');
        this.overlayEl.classList.remove('hidden');
        setTimeout(() => {
            alert(`Result: ${finalTime}`);
            location.reload();
        }, 3000);
    }

    update(delta) {
        if (!this.gameStarted) return;
        const elapsed = Date.now() - this.startTime;
        this.timeEl.innerText = this.formatTime(elapsed);

        const pPos = this.game.player.mesh.position;
        const sPos = this.game.course.curve.getPointAt(0);
        const distToStart = Math.sqrt((pPos.x - sPos.x) ** 2 + (pPos.z - sPos.z) ** 2);

        if (distToStart < 25) {
            if (!this.passedStartLine) {
                this.passedStartLine = true;
                if (elapsed > 10000) this.updateLap();
            }
        } else if (distToStart > 60) {
            this.passedStartLine = false;
        }
    }

    formatTime(ms) {
        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        const c = Math.floor((ms % 1000) / 10);
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${c.toString().padStart(2, '0')}`;
    }

    showItem(item) {
        this.itemSlotEl.innerHTML = `<span>${item.name}</span>`;
        this.itemSlotEl.classList.add('active');
        this.itemSlotEl.style.color = '#' + item.color.toString(16).padStart(6, '0');
    }

    hideItem() {
        this.itemSlotEl.innerHTML = `<span>ITEM</span>`;
        this.itemSlotEl.classList.remove('active');
        this.itemSlotEl.style.color = '';
    }
}
