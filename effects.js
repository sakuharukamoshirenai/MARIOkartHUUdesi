import * as THREE from 'three';

export class Effects {
    constructor(game) {
        this.game = game;
        this.scene = game.scene;

        this.particles = [];
    }

    update(delta) {
        // Update all active particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const result = this.particles[i].update(delta);
            if (!result) {
                // Remove dead particle
                this.scene.remove(this.particles[i].mesh);
                this.particles.splice(i, 1);
            }
        }
    }

    playItemPickup(position) {
        // Burst of particles
        for (let i = 0; i < 20; i++) {
            this.createParticle(position, 0xffff00, 1.5);
        }
    }

    playBoost(targetMesh) {
        // Boost flame effect attached to player (simplified as trailing particles here)
        // In a real implementation we might attach a specific emitter
        for (let i = 0; i < 50; i++) {
            setTimeout(() => {
                this.createParticle(targetMesh.position.clone(), 0x00ffff, 2.0);
            }, i * 20);
        }
    }

    playStar(targetMesh) {
        // Constant sparkle around player
        // For simple demo, just burst once, logic for continuous effect would go in update
        for (let i = 0; i < 30; i++) {
            this.createParticle(targetMesh.position.clone(), 0xffffff, 2.5);
        }
    }

    createParticle(position, color, speedScale) {
        const geo = new THREE.SphereGeometry(0.3, 4, 4);
        const mat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 1
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(position);

        // Random velocity
        const velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 10 * speedScale,
            (Math.random() - 0.5) * 10 * speedScale,
            (Math.random() - 0.5) * 10 * speedScale
        );

        this.scene.add(mesh);

        const particle = {
            mesh: mesh,
            life: 1.0, // seconds
            velocity: velocity,
            update: (dt) => {
                particle.life -= dt;
                particle.mesh.position.add(particle.velocity.clone().multiplyScalar(dt));
                particle.mesh.material.opacity = particle.life;
                particle.mesh.scale.multiplyScalar(0.95);
                return particle.life > 0;
            }
        };

        this.particles.push(particle);
    }
}
