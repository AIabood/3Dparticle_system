import * as THREE from 'three';

export class ParticleSystem {
    constructor(scene) {
        this.particleCount = 5000;
        this.particles = new THREE.BufferGeometry();
        this.scene = scene;

        // Arrays
        this.positions = new Float32Array(this.particleCount * 3);
        this.colors = new Float32Array(this.particleCount * 3);
        this.targetPositions = new Float32Array(this.particleCount * 3);
        this.velocities = new Float32Array(this.particleCount * 3); // For explosion effects

        // Initialization
        const color = new THREE.Color();
        for (let i = 0; i < this.particleCount; i++) {
            // Start random
            this.positions[i * 3] = (Math.random() - 0.5) * 10;
            this.positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
            this.positions[i * 3 + 2] = (Math.random() - 0.5) * 10;

            this.targetPositions[i * 3] = this.positions[i * 3];
            this.targetPositions[i * 3 + 1] = this.positions[i * 3 + 1];
            this.targetPositions[i * 3 + 2] = this.positions[i * 3 + 2];

            // Colors
            color.setHSL(Math.random(), 1.0, 0.5);
            this.colors[i * 3] = color.r;
            this.colors[i * 3 + 1] = color.g;
            this.colors[i * 3 + 2] = color.b;
        }

        this.particles.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.particles.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

        // Material
        const sprite = new THREE.TextureLoader().load('https://threejs.org/examples/textures/sprites/disc.png');
        this.material = new THREE.PointsMaterial({
            size: 0.15,
            map: sprite,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            transparent: true,
            opacity: 0.8
        });

        this.points = new THREE.Points(this.particles, this.material);
        this.scene.add(this.points);

        // Logic
        this.currentShape = 'SPHERE';
        this.lerpSpeed = 0.05;
        this.time = 0;
        this.colorHue = 0;

        // Initial Shape
        this.setShape('SPHERE');
    }

    setShape(type) {
        if (this.currentShape === type) return;
        this.currentShape = type;
        console.log(`Switching to shape: ${type}`);

        const range = 4; // Base scale

        for (let i = 0; i < this.particleCount; i++) {
            let x, y, z;
            const i3 = i * 3;

            // Math Templates
            if (type === 'HEART') {
                // Heart Parametric
                // x = 16sin^3(t)
                // y = 13cos(t) - 5cos(2t) - 2cos(3t) - cos(4t)
                // z = varied (thickness)
                const t = Math.random() * Math.PI * 2;
                const r = range * 0.2; // Scale down fit
                x = r * 16 * Math.pow(Math.sin(t), 3);
                y = r * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                z = (Math.random() - 0.5) * range;
            } else if (type === 'FLOWER') {
                // Rose Curve (k=4)
                const theta = Math.random() * Math.PI * 2;
                const phi = (Math.random() - 0.5) * Math.PI; // spread
                const k = 4;
                const r = range * Math.cos(k * theta);
                x = r * Math.cos(theta);
                y = r * Math.sin(theta);
                z = (Math.random() - 0.5) * 1.5;
            } else if (type === 'SATURN') {
                // Planet + Ring
                const isRing = Math.random() > 0.4;
                if (isRing) {
                    const theta = Math.random() * Math.PI * 2;
                    const r = range * (1.5 + Math.random() * 0.8);
                    x = r * Math.cos(theta);
                    z = r * Math.sin(theta);
                    y = (Math.random() - 0.5) * 0.2; // Flat ring
                } else {
                    const u = Math.random();
                    const v = Math.random();
                    const theta = 2 * Math.PI * u;
                    const phi = Math.acos(2 * v - 1);
                    const r = range * 0.8;
                    x = r * Math.sin(phi) * Math.cos(theta);
                    y = r * Math.sin(phi) * Math.sin(theta);
                    z = r * Math.cos(phi);
                }
            } else if (type === 'FIREWORK') {
                // Explosion
                const u = Math.random();
                const v = Math.random();
                const theta = 2 * Math.PI * u;
                const phi = Math.acos(2 * v - 1);
                // Random radius for explosion volume
                const r = range * 2.5 * Math.random();
                x = r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
            } else {
                // SPHERE or default
                const u = Math.random();
                const v = Math.random();
                const theta = 2 * Math.PI * u;
                const phi = Math.acos(2 * v - 1);
                const r = range * 1.5;
                x = r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
            }

            this.targetPositions[i3] = x;
            this.targetPositions[i3 + 1] = y;
            this.targetPositions[i3 + 2] = z;
        }
    }

    update(dt, handData) {
        this.time += dt;

        // Cycle Color
        this.colorHue += 0.001;
        if (this.colorHue > 1) this.colorHue = 0;

        // Handle Interactions
        let centerX = 0;
        let centerY = 0;
        let expansion = 1.0;

        if (handData && handData.detected) {
            // Map -1..1 to Scene Coordinates (Approx width 16 for Z=10 camera?)
            centerX = handData.position.x * 8;
            centerY = handData.position.y * 5;

            // Pinch Expansion: default 1.0, max 2.5
            if (handData.pinch > 0.1) {
                expansion = 1.0 + (handData.pinch * 2);
            }

            // Gesture Switching
            // To prevent flickering, we can add a simple debouncer in Main, but for now direct is ok
            // logic in Main is better for switching to avoid spamming setShape
        }

        const positions = this.particles.attributes.position.array;

        for (let i = 0; i < this.particleCount; i++) {
            const i3 = i * 3;

            // 1. Get Base Target
            let tx = this.targetPositions[i3];
            let ty = this.targetPositions[i3 + 1];
            let tz = this.targetPositions[i3 + 2];

            // 2. Apply Expansion (Scale interaction)
            tx *= expansion;
            ty *= expansion;
            tz *= expansion;

            // 3. Move Center to Hand
            // Lerp the center offset? Or just add it mechanically?
            // Lerping the particle individually creates a cool 'swarm' effect.
            tx += centerX;
            ty += centerY;

            // 4. Update Position (Lerp)
            positions[i3] += (tx - positions[i3]) * this.lerpSpeed;
            positions[i3 + 1] += (ty - positions[i3 + 1]) * this.lerpSpeed;
            positions[i3 + 2] += (tz - positions[i3 + 2]) * this.lerpSpeed;

            // 5. Add some 'life' (noise/rotation)
            // Rotate entire cloud slightly?
            // Let's modify based on Time for wiggling
            positions[i3] += Math.sin(this.time * 2 + positions[i3 + 1]) * 0.02;
        }

        // Update Color mode if FIST
        if (handData && handData.gesture === 'FIST') {
            // Rapid rainbow
            this.material.color.setHSL((this.time * 0.5) % 1, 1, 0.5);
        } else {
            // Slow pulse
            this.material.color.setHSL(0, 0, 1); // White global tint, rely on vertex colors
        }

        this.particles.attributes.position.needsUpdate = true;
    }
}
