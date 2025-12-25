import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { HandTracker } from './handTracking.js';
import { ParticleSystem } from './particleSystem.js';

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.statusText = document.getElementById('status-text');
        this.videoElement = document.getElementById('video-element');

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.composer = null;

        this.handTracker = null;
        this.particleSystem = null;

        this.clock = new THREE.Clock();

        this.lastGesture = 'UNKNOWN';
        this.gestureDebounce = 0;

        this.init();
    }

    async init() {
        // 1. Setup Three.js
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x050505, 0.02);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.z = 15;

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.container.appendChild(this.renderer.domElement);

        // 2. Post Processing (Bloom)
        const renderScene = new RenderPass(this.scene, this.camera);

        const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
        bloomPass.threshold = 0;
        bloomPass.strength = 1.2; // Glow intensity
        bloomPass.radius = 0.5;

        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(renderScene);
        this.composer.addPass(bloomPass);

        // 3. Components
        this.particleSystem = new ParticleSystem(this.scene);

        this.handTracker = new HandTracker(this.videoElement, this.statusText);
        await this.handTracker.init();

        // 4. Events
        window.addEventListener('resize', this.onWindowResize.bind(this));

        // 5. Start Loop
        this.animate();
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }

    handleGestures(data, dt) {
        if (!data.detected) return;

        // Debounce shape switching prevent flickering
        if (this.gestureDebounce > 0) {
            this.gestureDebounce -= dt;
            return;
        }

        if (data.gesture !== this.lastGesture && data.gesture !== 'UNKNOWN' && data.gesture !== 'FIST') {
            // FIST is used for color, not shape
            // Switch Shape
            switch (data.gesture) {
                case 'VICTORY':
                    this.particleSystem.setShape('HEART');
                    this.statusText.innerText = "Mode: Heart";
                    break;
                case 'OPEN':
                    this.particleSystem.setShape('FLOWER');
                    this.statusText.innerText = "Mode: Flower";
                    break;
                case 'ROCK':
                    this.particleSystem.setShape('SATURN');
                    this.statusText.innerText = "Mode: Saturn";
                    break;
                case 'POINT':
                    this.particleSystem.setShape('FIREWORK');
                    this.statusText.innerText = "Mode: Firework";
                    break;
            }
            this.lastGesture = data.gesture;
            this.gestureDebounce = 1.0; // Wait 1 second before switching again
        }
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));

        const dt = this.clock.getDelta();

        // 1. Get Input
        const handData = this.handTracker.getData();

        // 2. Logic Interaction
        this.handleGestures(handData, dt);
        this.particleSystem.update(dt, handData);

        // 3. Render
        // this.renderer.render(this.scene, this.camera);
        this.composer.render();
    }
}

// Start App
new App();
