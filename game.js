import * as THREE from 'three';
import { Player } from './player.js';
import { Course } from './course.js';
import { Items } from './items.js';
import { Effects } from './effects.js';
import { UI } from './ui.js';
import { NPC } from './npc.js';

class Game {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.clock = new THREE.Clock();

        this.npcs = [];
        this.init();
        this.animate();
    }

    init() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 3000);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        this.ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(this.ambientLight);

        this.sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
        this.sunLight.position.set(100, 300, 100);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.scene.add(this.sunLight);

        this.course = new Course(this);
        this.player = new Player(this);
        this.items = new Items(this);
        this.effects = new Effects(this);
        this.ui = new UI(this);

        window.addEventListener('resize', () => this.onWindowResize(), false);
        console.log("Neon Mariner: Rally Edition Loaded");
    }

    loadStage(stageKey) {
        this.course.loadStage(stageKey);

        // Reset Player
        const start = this.course.curve.getPointAt(0);
        this.player.mesh.position.set(start.x, start.y + 0.65, start.z);
        this.player.speed = 0;
        this.player.mesh.lookAt(this.course.curve.getPointAt(0.01));

        // Setup NPCs
        this.npcs.forEach(npc => this.scene.remove(npc.mesh));
        this.npcs = [];

        const npcColors = [0xff0000, 0x00ff00, 0xffff00];
        for (let i = 0; i < 3; i++) {
            const npc = new NPC(this, i, npcColors[i]);
            const npcPos = this.course.curve.getPointAt(0);
            npc.mesh.position.set(npcPos.x + (i - 1) * 5, npcPos.y + 0.65, npcPos.z);
            npc.progress = 0;
            this.npcs.push(npc);
        }

        this.items.reset();
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const dt = Math.min(this.clock.getDelta(), 0.1);

        if (this.ui && this.ui.gameStarted) {
            this.player.update(dt);
            this.npcs.forEach(npc => npc.update(dt, this.ui.settings.difficulty));
        }

        if (this.course) this.course.update(dt);
        if (this.items) this.items.update(dt);
        if (this.effects) this.effects.update(dt);
        if (this.ui) this.ui.update(dt);

        this.renderer.render(this.scene, this.camera);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});
