import * as THREE from 'three';

export class Items {
    constructor(game) {
        this.game = game;
        this.scene = game.scene;
        this.player = game.player;
        this.course = game.course;

        this.itemGroup = new THREE.Group();
        this.scene.add(this.itemGroup);

        this.itemBoxes = [];
        this.activeItem = null;

        this.itemTypes = [
            { id: 'MUSHROOM', color: 0xff4400, name: 'BOOST' },
            { id: 'STAR', color: 0xffff00, name: 'STAR' },
            { id: 'SUPER_SPEED', color: 0x00ffff, name: 'SONIC' }
        ];
    }

    reset() {
        this.itemGroup.clear();
        this.itemBoxes = [];
        this.activeItem = null;
        this.initItems();
    }

    initItems() {
        if (!this.game.course || !this.game.course.curve) return;

        // Place rows of items
        const itemLocations = [0.15, 0.4, 0.65, 0.9];
        itemLocations.forEach(t => {
            this.spawnItemRow(t);
        });
    }

    spawnItemRow(t) {
        const centerPoint = this.game.course.curve.getPointAt(t);
        const tangent = this.game.course.curve.getTangentAt(t).normalize();
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

        const count = 5;
        const spacing = 4;
        const start = -(count - 1) * spacing / 2;

        for (let i = 0; i < count; i++) {
            const pos = centerPoint.clone().add(normal.clone().multiplyScalar(start + i * spacing));
            pos.y += 1.5;
            this.createItemBox(pos);
        }
    }

    createItemBox(position) {
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        const material = new THREE.MeshPhongMaterial({
            color: 0xffaa00,
            transparent: true,
            opacity: 0.8,
            emissive: 0x552200
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);

        const light = new THREE.PointLight(0xffaa00, 2, 8);
        mesh.add(light);

        this.itemGroup.add(mesh);

        this.itemBoxes.push({
            mesh: mesh,
            active: true,
            respawnTimer: 0
        });
    }

    update(delta) {
        const time = Date.now() * 0.003;
        this.itemBoxes.forEach(box => {
            if (box.active) {
                box.mesh.rotation.y = time;
                box.mesh.rotation.x = time * 0.5;
                box.mesh.position.y = 1.5 + Math.sin(time) * 0.5;

                const dist = box.mesh.position.distanceTo(this.game.player.mesh.position);
                if (dist < 3) {
                    this.collectItem(box);
                }
            } else {
                box.respawnTimer += delta;
                if (box.respawnTimer > 10.0) {
                    box.active = true;
                    box.mesh.visible = true;
                    box.respawnTimer = 0;
                }
            }
        });
    }

    collectItem(box) {
        box.active = false;
        box.mesh.visible = false;

        const randomItem = this.itemTypes[Math.floor(Math.random() * this.itemTypes.length)];
        this.activeItem = randomItem;

        if (this.game.ui) this.game.ui.showItem(randomItem);
        if (this.game.effects) this.game.effects.playItemPickup(box.mesh.position);
    }

    useItem() {
        if (!this.activeItem) return;

        const type = this.activeItem.id;
        if (type === 'MUSHROOM') {
            this.game.player.applyBoost(1.5, 2.0);
        } else if (type === 'STAR') {
            this.game.player.applyBoost(1.8, 4.0);
            if (this.game.effects) this.game.effects.playStar(this.game.player.mesh);
        } else if (type === 'SUPER_SPEED') {
            this.game.player.applyBoost(2.5, 1.0);
        }

        this.activeItem = null;
        if (this.game.ui) this.game.ui.hideItem();
    }
}
