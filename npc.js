import * as THREE from 'three';

export class NPC {
    constructor(game, id, color) {
        this.game = game;
        this.scene = game.scene;
        this.id = id;
        this.color = color;

        this.speed = 0;
        this.maxSpeed = 70; // Slightly slower than player by default
        this.acceleration = 0.4;
        this.deceleration = 0.98;
        this.turnSpeed = 0.05;

        // AI Pathing
        this.progress = 0; // 0 to 1 along curve
        this.targetLookAhead = 0.02; // How far to look ahead on curve

        this.mesh = this.createCarModel();
        this.scene.add(this.mesh);
    }

    createCarModel() {
        const container = new THREE.Group();

        // Rally Body (Compact & Boxy)
        const bodyGeo = new THREE.BoxGeometry(1.6, 0.7, 3);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: this.color,
            metalness: 0.6,
            roughness: 0.4
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.65;
        container.add(body);

        // Cockpit with roll cage look (simplified)
        const cockGeo = new THREE.BoxGeometry(1.1, 0.6, 1.4);
        const cockMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
        const cockpit = new THREE.Mesh(cockGeo, cockMat);
        cockpit.position.set(0, 1.15, -0.1);
        container.add(cockpit);

        // Large Rally Rear Wing
        const hWing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.8), bodyMat);
        hWing.position.set(0, 1.5, -1.2);
        container.add(hWing);

        const vWingL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), bodyMat);
        vWingL.position.set(-0.85, 1.3, -1.2);
        container.add(vWingL);

        const vWingR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), bodyMat);
        vWingR.position.set(0.85, 1.3, -1.2);
        container.add(vWingR);

        // Mud flaps (Visual only)
        const flapGeo = new THREE.PlaneGeometry(0.5, 0.6);
        const flapMat = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide });
        [[-0.8, -1.5], [0.8, -1.5]].forEach(p => {
            const flap = new THREE.Mesh(flapGeo, flapMat);
            flap.position.set(p[0], 0.3, p[1]);
            container.add(flap);
        });

        // Wheels
        const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const wheelPoss = [[-0.9, 0.45, 1.1], [0.9, 0.45, 1.1], [-0.9, 0.45, -1.1], [0.9, 0.45, -1.1]];
        wheelPoss.forEach(p => {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(p[0], p[1], p[2]);
            container.add(w);
        });

        return container;
    }

    update(delta, difficulty) {
        // Adjust stats based on difficulty
        const diffMultiplier = { easy: 0.7, normal: 0.9, hard: 1.1, expert: 1.3 }[difficulty];
        const currentMax = this.maxSpeed * diffMultiplier;

        if (!this.game.course || !this.game.course.curve) return;

        // Find current position's progress on curve
        // For NPC, we just increment progress based on speed
        this.progress += (this.speed * delta) / this.game.course.curve.getLength();
        if (this.progress > 1) this.progress -= 1;

        // Target point on curve
        const targetPoint = this.game.course.curve.getPointAt((this.progress + this.targetLookAhead) % 1);

        // Turn towards target
        const targetVec = new THREE.Vector3().subVectors(targetPoint, this.mesh.position);
        targetVec.y = 0;

        const angleToTarget = Math.atan2(targetVec.x, targetVec.z);
        let angleDiff = angleToTarget - this.mesh.rotation.y;

        // Normalize angle
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

        // Apply steering
        this.mesh.rotation.y += angleDiff * this.turnSpeed * diffMultiplier;

        // Acceleration
        if (this.speed < currentMax) {
            this.speed += this.acceleration * diffMultiplier;
        }

        // Braking in sharp turns
        if (Math.abs(angleDiff) > 0.5) {
            this.speed *= 0.95;
        }

        // Clip Speed (Handling course out for NPC? Simplified here)
        this.speed = Math.max(0, Math.min(this.speed, currentMax));

        // Move
        const velocity = new THREE.Vector3(0, 0, 1);
        velocity.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.mesh.rotation.y);
        velocity.multiplyScalar(this.speed * delta);
        this.mesh.position.add(velocity);

        // Maintain height
        const actualPos = this.game.course.curve.getPointAt(this.progress % 1);
        this.mesh.position.y = actualPos.y + 0.65;
    }
}
