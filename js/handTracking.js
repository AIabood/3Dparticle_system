export class HandTracker {
    constructor(videoElement, statusElement) {
        this.video = videoElement;
        this.status = statusElement;
        this.hands = null;
        this.camera = null;
        
        // State
        this.isReady = false;
        this.detected = false;
        this.normalizedPosition = { x: 0, y: 0 }; // -1 to 1 range
        this.pinchDistance = 0; // 0 to 1
        this.gesture = 'UNKNOWN';
        this.lastGestureTime = 0;
    }

    async init() {
        if (!window.Hands) {
            console.error("MediaPipe Hands not loaded");
            this.status.innerText = "Error: MediaPipe not loaded";
            return;
        }

        this.hands = new window.Hands({locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }});

        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.hands.onResults(this.onResults.bind(this));

        if (this.video) {
            const cam = new window.Camera(this.video, {
                onFrame: async () => {
                    await this.hands.send({image: this.video});
                },
                width: 640,
                height: 480
            });
            this.status.innerText = "Starting Camera...";
            await cam.start();
            this.status.innerText = "Camera Active. Show Hand.";
            this.isReady = true;
        }
    }

    onResults(results) {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            this.detected = true;
            const landmarks = results.multiHandLandmarks[0];
            this.processLandmarks(landmarks);
        } else {
            this.detected = false;
            this.gesture = 'UNKNOWN';
        }
    }

    processLandmarks(lm) {
        // 1. Position (Center of Palm approx by wrist + middle base)
        // MediaPipe x is 0(left) to 1(right). In 3D we want -1(left) to 1(right).
        // Since we mirrored the video in CSS, the raw x from MP matches visual if we flip.
        // Actually MP gives: x=0 left of image. If we mirrored video visual, we want to map x to screen.
        // Let's just map standard x: 0-1 -> -1 to 1.
        // x is inverted in webcam view usually.
        
        const palmX = lm[9].x; // Middle finger base
        const palmY = lm[9].y;
        
        // Map 0..1 to -1..1
        // We invert X because MP coordinates are from the perspective of the camera (unmirrored data), 
        // but we view it mirrored. So x=0 (left of cam) is right of screen.
        this.normalizedPosition.x = (1.0 - palmX) * 2 - 1; 
        this.normalizedPosition.y = -(palmY * 2 - 1); // Invert Y for 3D (up is positive)

        // 2. Pinch (Thumb tip 4 to Index tip 8)
        const thumbTip = lm[4];
        const indexTip = lm[8];
        const distance = Math.sqrt(
            Math.pow(thumbTip.x - indexTip.x, 2) + 
            Math.pow(thumbTip.y - indexTip.y, 2)
        );
        // Normalize pinch: approx 0.02 is touch, 0.2 is open
        this.pinchDistance = Math.min(Math.max((distance - 0.02) / 0.15, 0), 1);

        // 3. Gesture Classification
        this.classifyGesture(lm);
    }

    classifyGesture(lm) {
        // Simple heuristic based on finger states
        // Fingers: Thumb(4), Index(8), Middle(12), Ring(16), Pinky(20)
        // Tips(4,8,12,16,20) vs PIP (2,6,10,14,18) (lower joint)
        
        const isFingerUp = (tipIdx, pipIdx) => lm[tipIdx].y < lm[pipIdx].y; // y increases downwards
        
        const indexUp = isFingerUp(8, 6);
        const middleUp = isFingerUp(12, 10);
        const ringUp = isFingerUp(16, 14);
        const pinkyUp = isFingerUp(20, 18);
        // Thumb is tricky, check x distance relative to wrist/index joint
        // Simplified: just check if tip is far from palm center?
        // Let's skip detailed thumb check for simple shapes.

        let count = (indexUp?1:0) + (middleUp?1:0) + (ringUp?1:0) + (pinkyUp?1:0);

        if (count === 4) {
            this.gesture = 'OPEN'; // Flower
        } else if (count === 0) {
            this.gesture = 'FIST'; // Color Change
        } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
            this.gesture = 'VICTORY'; // Heart
        } else if (indexUp && !middleUp && !ringUp && pinkyUp) {
            this.gesture = 'ROCK'; // Saturn
        } else if (indexUp && !middleUp && !ringUp && !pinkyUp) {
            this.gesture = 'POINT'; // Firework
        } else {
            this.gesture = 'UNKNOWN';
        }
    }

    getData() {
        return {
            detected: this.detected,
            position: this.normalizedPosition,
            pinch: this.pinchDistance,
            gesture: this.gesture
        };
    }
}
