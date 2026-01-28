import * as THREE from 'three';

export class Player {
    constructor(game) {
        this.game = game;
        this.scene = game.scene;
        this.camera = game.camera;

        // Handling Settings (can be changed by UI)
        this.sensitivity = 1.0;

        // Physics
        this.speed = 0;
        this.baseMaxSpeed = 85;
        this.maxSpeed = 85;
        this.acceleration = 0.55;
        this.deceleration = 0.985;
        this.baseTurnSpeed = 0.045;

        this.isDrifting = false;
        this.driftDirection = 0;
        this.boostTimer = 0;
        this.isOffTrack = false;
        this.steerValue = 0; // Current steering angle smoothed

        this.keys = { forward: false, backward: false, left: false, right: false, drift: false };
        this.mesh = this.createCarModel();
        this.scene.add(this.mesh);

        this.cameraOffset = new THREE.Vector3(0, 6.5, -16);
        this.cameraLookAtOffset = new THREE.Vector3(0, 2, 6);

        this.initInput();
    }

    createCarModel() {
        const container = new THREE.Group();

        // N3 Rally Car Design (e.g. Lancer/Impreza style)
        // Main Body (Boxy and strong)
        const bodyGeo = new THREE.BoxGeometry(1.6, 0.7, 3.2);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x00f3ff,
            metalness: 0.8,
            roughness: 0.2,
            name: 'car-paint'
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.65;
        body.castShadow = true;
        container.add(body);

        // Cockpit / Roof
        const cockGeo = new THREE.BoxGeometry(1.2, 0.6, 1.5);
        const cockMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
        const cockpit = new THREE.Mesh(cockGeo, cockMat);
        cockpit.position.set(0, 1.25, -0.2);
        container.add(cockpit);

        // Large Rear Wing (N3 Rally Trademark)
        const hWing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.9), bodyMat);
        hWing.position.set(0, 1.6, -1.3);
        container.add(hWing);

        const vWingStyles = [[-0.85, 1.4, -1.3], [0.85, 1.4, -1.3]];
        vWingStyles.forEach(p => {
            const v = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.9), bodyMat);
            v.position.set(p[0], p[1], p[2]);
            container.add(v);
        });

        // Mud Flaps (Red for rally accent)
        const flapGeo = new THREE.PlaneGeometry(0.55, 0.7);
        const flapMat = new THREE.MeshBasicMaterial({ color: 0xcc0000, side: THREE.DoubleSide });
        [[-0.8, -1.6], [0.8, -1.6]].forEach(p => {
            const flap = new THREE.Mesh(flapGeo, flapMat);
            flap.position.set(p[0], 0.35, p[1]);
            container.add(flap);
        });

        // Wheels
        const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 32);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
        const wheelPositions = [[-0.95, 0.5, 1.2], [0.95, 0.5, 1.2], [-0.95, 0.5, -1.2], [0.95, 0.5, -1.2]];
        wheelPositions.forEach(p => {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(p[0], p[1], p[2]);
            w.castShadow = true;
            container.add(w);
        });

        return container;
    }

    initInput() {
        window.addEventListener('keydown', (e) => this.onKey(e, true));
        window.addEventListener('keyup', (e) => this.onKey(e, false));
    }

    onKey(e, pressed) {
        switch (e.code) {
            case 'KeyW': this.keys.forward = pressed; break;
            case 'KeyS': this.keys.backward = pressed; break;
            case 'KeyA': this.keys.left = pressed; break;
            case 'KeyD': this.keys.right = pressed; break;
            case 'ShiftLeft': case 'ShiftRight': this.keys.drift = pressed; break;
            case 'Space': if (pressed && this.game.items) this.game.items.useItem(); break;
        }
    }

    applyBoost(multiplier, duration) {
        this.maxSpeed = this.baseMaxSpeed * multiplier;
        this.speed = Math.max(this.speed, this.maxSpeed * 0.6);
        this.boostTimer = duration;
    }

    update(delta) {
        if (this.boostTimer > 0) {
            this.boostTimer -= delta;
            if (this.boostTimer <= 0) this.maxSpeed = this.baseMaxSpeed;
        }

        // Sensitivity from settings
        const currentSensitivity = this.game.ui.settings.sensitivity || 1.0;

        // Track condition
        this.isOffTrack = !this.game.course.isOnTrack(this.mesh.position);
        let targetSpeed = this.maxSpeed;
        let accel = this.acceleration;

        if (this.isOffTrack) {
            targetSpeed = 15;
            accel = 0.1;
            if (this.game.effects && Math.abs(this.speed) > 2) {
                const particleColor = (this.game.course.currentStage === 'lava') ? 0xff4400 : 0x8b4513; // Fire or Dirt
                this.game.effects.createParticle(this.mesh.position.clone(), particleColor, 0.4);
            }
        }

        // Acceleration
        if (this.keys.forward) this.speed += accel;
        else if (this.keys.backward) this.speed -= accel;
        else this.speed *= this.deceleration;

        this.speed = Math.max(Math.min(this.speed, targetSpeed), -20);

        // Steering (Smoothed to avoid "曲がりすぎ")
        if (Math.abs(this.speed) > 1) {
            let turnTarget = (this.keys.left ? 1 : 0) + (this.keys.right ? -1 : 0);

            // Smoothen steering input (lag/rack effect)
            const steerEase = 0.15;
            this.steerValue = THREE.MathUtils.lerp(this.steerValue, turnTarget, steerEase);

            let turnScale = (Math.abs(this.speed) / this.baseMaxSpeed);
            turnScale = Math.min(turnScale, 1.25); // Cap steering at high speed

            let turnSpeed = this.baseTurnSpeed * currentSensitivity;

            // Drift logic
            if (this.keys.drift && Math.abs(this.steerValue) > 0.5 && Math.abs(this.speed) > 35) {
                if (!this.isDrifting) {
                    this.isDrifting = true;
                    this.driftDirection = (this.steerValue > 0 ? 1 : -1);
                }
                // Drift is sharper but more slide-y
                this.mesh.rotation.y += this.steerValue * turnSpeed * 1.8 * turnScale;
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, -this.driftDirection * 0.45, 0.1);
            } else {
                this.isDrifting = false;
                // Normal turn with smoothed steerValue
                this.mesh.rotation.y += this.steerValue * turnSpeed * turnScale;
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, 0.1);
            }
        } else {
            this.steerValue = 0;
        }

        // Movement
        const velocity = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.mesh.rotation.y);
        velocity.multiplyScalar(this.speed * delta);
        this.mesh.position.add(velocity);

        // Ground lock (Simple)
        const curvePos = this.game.course.curve.getPointAt(this.game.course.getTFromPosition(this.mesh.position));
        this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, curvePos.y + 0.65, 0.1);

        this.updateCamera();
    }

    updateCamera() {
        const offset = this.cameraOffset.clone();
        offset.z -= Math.abs(this.speed) * 0.08; // Dynamic distance
        const cameraPos = offset.applyMatrix4(this.mesh.matrixWorld);
        this.camera.position.lerp(cameraPos, 0.1);

        const lookAtPos = this.cameraLookAtOffset.clone().applyMatrix4(this.mesh.matrixWorld);
        this.camera.lookAt(lookAtPos);
    }
}
