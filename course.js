import * as THREE from 'three';

export class Course {
    constructor(game) {
        this.game = game;
        this.scene = game.scene;
        this.curve = null;
        this.mesh = null;
        this.trackWidth = 18; // Wider tracks for rally feel
        this.currentStage = 'neon';

        this.stages = {
            neon: {
                points: [
                    new THREE.Vector3(0, 0, 0), new THREE.Vector3(50, 0, 200),
                    new THREE.Vector3(250, 10, 300), new THREE.Vector3(500, 5, 100),
                    new THREE.Vector3(350, 0, -200), new THREE.Vector3(150, 10, -400),
                    new THREE.Vector3(-100, 0, -250)
                ],
                bg: 0x050510, road: 0x111111, poles: [0x00f3ff, 0xbc13fe],
                roughness: 0.1, metalness: 0.9, ambient: 0x222266, fogDensity: 0.0015
            },
            tropical: { // This will be "Forest / Sand"
                points: [
                    new THREE.Vector3(0, 0, 0), new THREE.Vector3(100, 3, 100),
                    new THREE.Vector3(300, 0, 250), new THREE.Vector3(200, 8, 450),
                    new THREE.Vector3(0, 5, 550), new THREE.Vector3(-250, 0, 400),
                    new THREE.Vector3(-150, 10, 100)
                ],
                bg: 0x66ccff, road: 0x3d3d3d, poles: [0x228b22, 0xffff00],
                roughness: 0.8, metalness: 0.0, ambient: 0xffffff, fogDensity: 0.0005
            },
            lava: { // This will be "Scorched Earth / Dirt"
                points: [
                    new THREE.Vector3(0, 0, 0), new THREE.Vector3(80, 20, 120),
                    new THREE.Vector3(250, -5, 150), new THREE.Vector3(350, 0, -50),
                    new THREE.Vector3(200, 10, -300), new THREE.Vector3(-100, 0, -200)
                ],
                bg: 0x110000, road: 0x221100, poles: [0xff4400, 0xff0000],
                roughness: 0.9, metalness: 0.1, ambient: 0xff4400, fogDensity: 0.002
            }
        };

        this.decorations = new THREE.Group();
        this.scene.add(this.decorations);

        // Cache for procedural textures
        this.textures = {};
    }

    createNoiseTexture(color, noiseScale = 64) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Fill base color
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 512, 512);

        // Add noise
        for (let i = 0; i < 20000; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const alpha = Math.random() * 0.2;
            ctx.fillStyle = `rgba(255,255,255,${alpha})`;
            ctx.fillRect(x, y, 1, 1);

            const dark = Math.random() * 0.2;
            ctx.fillStyle = `rgba(0,0,0,${dark})`;
            ctx.fillRect(x + 1, y, 1, 1);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(100, 4); // Repeat along long road
        return tex;
    }

    loadStage(stageKey) {
        this.currentStage = stageKey;
        const stage = this.stages[stageKey];
        if (!stage) return;

        if (this.mesh) this.scene.remove(this.mesh);
        this.decorations.clear();

        // Environment Fix
        this.scene.background = new THREE.Color(stage.bg);
        this.scene.fog = new THREE.FogExp2(stage.bg, stage.fogDensity);
        this.game.ambientLight.color.setHex(stage.ambient);
        this.game.ambientLight.intensity = (stageKey === 'tropical' ? 0.8 : 0.4);

        this.curve = new THREE.CatmullRomCurve3(stage.points);
        this.curve.closed = true;

        // Road Mesh with realistic procedural textures
        const geometry = new THREE.TubeGeometry(this.curve, 250, this.trackWidth, 16, true);

        if (!this.textures[stageKey]) {
            this.textures[stageKey] = this.createNoiseTexture(this.rgbToHex(stage.road));
        }

        const material = new THREE.MeshStandardMaterial({
            map: this.textures[stageKey],
            roughness: stage.roughness,
            metalness: stage.metalness,
            side: THREE.DoubleSide
        });

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.scale.set(1, 0.015, 1);
        this.mesh.receiveShadow = true;
        this.scene.add(this.mesh);

        this.addDecorations(stage);
    }

    // Helper to convert hex number to CSS-style hex string for Canvas
    rgbToHex(hex) {
        return '#' + hex.toString(16).padStart(6, '0');
    }

    addDecorations(stage) {
        const divs = 300;
        const poleDist = this.trackWidth * 1.1;
        const sceneryDist = this.trackWidth * 2.5;

        for (let i = 0; i < divs; i++) {
            const t = i / divs;
            const p = this.curve.getPointAt(t);
            const tan = this.curve.getTangentAt(t);
            const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

            // Borders
            [1, -1].forEach((side, idx) => {
                const polePos = p.clone().add(norm.clone().multiplyScalar(side * poleDist));
                this.createPole(polePos, stage.poles[idx]);
            });

            // Realistic Scenery
            if (i % 8 === 0) {
                const side = Math.random() > 0.5 ? 1 : -1;
                const d = sceneryDist + Math.random() * 40;
                const pos = p.clone().add(norm.clone().multiplyScalar(side * d));
                this.createScenery(pos, this.currentStage);
            }
        }
    }

    createPole(pos, color) {
        const h = 6;
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.3, h, 8),
            new THREE.MeshStandardMaterial({ color: color, emissive: color, emissiveIntensity: 0.5 })
        );
        mesh.position.copy(pos);
        mesh.position.y += h / 2;
        this.decorations.add(mesh);
    }

    createScenery(pos, type) {
        let obj;
        if (type === 'neon') {
            const h = 40 + Math.random() * 100;
            const w = 15 + Math.random() * 15;
            obj = new THREE.Mesh(
                new THREE.BoxGeometry(w, h, w),
                new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.2 })
            );
            obj.position.y = h / 2;
        } else if (type === 'tropical') {
            // Forest / Realistic Trees
            obj = new THREE.Group();
            const trunkH = 15 + Math.random() * 10;
            const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.8, 1.2, trunkH),
                new THREE.MeshStandardMaterial({ color: 0x3b1e08 })
            );
            trunk.position.y = trunkH / 2;
            obj.add(trunk);

            const foliage = new THREE.Mesh(
                new THREE.ConeGeometry(8, 15, 8),
                new THREE.MeshStandardMaterial({ color: 0x143b14 })
            );
            foliage.position.y = trunkH;
            obj.add(foliage);
        } else {
            // Scorched Earth / Dark Rocks
            const s = 10 + Math.random() * 25;
            obj = new THREE.Mesh(
                new THREE.DodecahedronGeometry(s),
                new THREE.MeshStandardMaterial({ color: 0x1a0f00, roughness: 1 })
            );
            obj.position.y = s * 0.45;
            obj.rotation.set(Math.random(), Math.random(), Math.random());
        }
        obj.position.x = pos.x;
        obj.position.z = pos.z;
        this.decorations.add(obj);
    }

    // Helper to get nearest T for position
    getTFromPosition(pos) {
        let minD = Infinity;
        let bestT = 0;
        const samples = 100;
        for (let i = 0; i <= samples; i++) {
            const t = i / samples;
            const cp = this.curve.getPointAt(t);
            const d = (pos.x - cp.x) ** 2 + (pos.z - cp.z) ** 2;
            if (d < minD) {
                minD = d;
                bestT = t;
            }
        }
        return bestT;
    }

    isOnTrack(pos) {
        if (!this.curve) return true;
        let minD = Infinity;
        const samples = 150;
        for (let i = 0; i <= samples; i++) {
            const cp = this.curve.getPointAt(i / samples);
            const d = Math.sqrt((pos.x - cp.x) ** 2 + (pos.z - cp.z) ** 2);
            if (d < minD) minD = d;
            if (minD < this.trackWidth) return true;
        }
        return minD < this.trackWidth;
    }

    update(delta) { }
}
