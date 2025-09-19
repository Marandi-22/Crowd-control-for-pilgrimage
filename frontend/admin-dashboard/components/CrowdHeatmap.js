class CrowdDensityHeatmap {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.width = 400;
        this.height = 300;
        this.heatmapData = [];
        this.mode = 'density';
        this.animationFrame = null;

        this.init();
    }

    init() {
        this.canvas = document.getElementById('heatmapCanvas');
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext('2d');
        this.setupCanvas();
        this.setupControls();
        this.startAnimation();

        // Listen for crowd updates
        if (window.crowdControlWS) {
            window.crowdControlWS.on('crowdUpdate', (data) => {
                this.updateHeatmapData(data);
            });
        }

        // Initialize with demo data
        this.generateDemoHeatmapData();
    }

    setupCanvas() {
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.canvas.style.background = 'var(--primary-bg)';
    }

    setupControls() {
        const heatmapMode = document.getElementById('heatmapMode');
        if (heatmapMode) {
            heatmapMode.addEventListener('change', (e) => {
                this.mode = e.target.value;
                this.redraw();
            });
        }
    }

    updateHeatmapData(crowdData) {
        if (!crowdData.cameras) return;

        // Clear previous data
        this.heatmapData = [];

        // Convert camera data to heatmap points
        crowdData.cameras.forEach((camera, index) => {
            if (camera.people_count > 0) {
                // Distribute people across the area for this camera
                const baseX = (index % 2) * (this.width / 2) + this.width / 4;
                const baseY = Math.floor(index / 2) * (this.height / 2) + this.height / 4;

                for (let i = 0; i < camera.people_count; i++) {
                    this.heatmapData.push({
                        x: baseX + (Math.random() - 0.5) * 100,
                        y: baseY + (Math.random() - 0.5) * 80,
                        intensity: 0.7 + Math.random() * 0.3,
                        timestamp: Date.now(),
                        cameraId: camera.camera_id
                    });
                }
            }
        });

        // Add overall crowd density
        if (crowdData.people_count > 0) {
            this.addCrowdClusters(crowdData.people_count, crowdData.density);
        }
    }

    addCrowdClusters(peopleCount, density) {
        const clusters = Math.min(3, Math.ceil(peopleCount / 10));

        for (let cluster = 0; cluster < clusters; cluster++) {
            const centerX = Math.random() * this.width;
            const centerY = Math.random() * this.height;
            const clusterSize = Math.floor(peopleCount / clusters);

            for (let i = 0; i < clusterSize; i++) {
                const angle = Math.random() * Math.PI * 2;
                const radius = Math.random() * 50;

                this.heatmapData.push({
                    x: centerX + Math.cos(angle) * radius,
                    y: centerY + Math.sin(angle) * radius,
                    intensity: density,
                    timestamp: Date.now(),
                    cluster: cluster
                });
            }
        }
    }

    generateDemoHeatmapData() {
        // Generate realistic demo data
        this.heatmapData = [];

        // Main entrance cluster
        this.addCluster(this.width * 0.2, this.height * 0.8, 15, 0.8);

        // Secondary entrance
        this.addCluster(this.width * 0.8, this.height * 0.7, 8, 0.6);

        // Queue area
        this.addQueue(this.width * 0.5, this.height * 0.4, 20, 0.9);

        // Scattered individuals
        for (let i = 0; i < 10; i++) {
            this.heatmapData.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                intensity: 0.3 + Math.random() * 0.3,
                timestamp: Date.now(),
                type: 'individual'
            });
        }
    }

    addCluster(centerX, centerY, count, baseIntensity) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * 40;

            this.heatmapData.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius,
                intensity: baseIntensity + (Math.random() - 0.5) * 0.3,
                timestamp: Date.now(),
                type: 'cluster'
            });
        }
    }

    addQueue(startX, startY, count, intensity) {
        for (let i = 0; i < count; i++) {
            this.heatmapData.push({
                x: startX + (i % 5) * 15 + Math.random() * 10,
                y: startY + Math.floor(i / 5) * 20 + Math.random() * 10,
                intensity: intensity,
                timestamp: Date.now(),
                type: 'queue'
            });
        }
    }

    startAnimation() {
        const animate = () => {
            this.update();
            this.draw();
            this.animationFrame = requestAnimationFrame(animate);
        };
        animate();
    }

    update() {
        const now = Date.now();

        // Update demo data with movement
        this.heatmapData.forEach(point => {
            if (point.type === 'individual') {
                // Random walk for individuals
                point.x += (Math.random() - 0.5) * 2;
                point.y += (Math.random() - 0.5) * 2;

                // Keep within bounds
                point.x = Math.max(0, Math.min(this.width, point.x));
                point.y = Math.max(0, Math.min(this.height, point.y));
            }

            // Fade old points
            const age = now - point.timestamp;
            if (age > 30000) { // 30 seconds
                point.intensity *= 0.99;
            }
        });

        // Remove very old/faded points
        this.heatmapData = this.heatmapData.filter(point => point.intensity > 0.1);

        // Occasionally add new demo points
        if (Math.random() < 0.05) {
            this.addRandomPoint();
        }
    }

    addRandomPoint() {
        // Add points near entrances more often
        const entranceAreas = [
            { x: this.width * 0.2, y: this.height * 0.8 },
            { x: this.width * 0.8, y: this.height * 0.7 },
            { x: this.width * 0.5, y: this.height * 0.1 }
        ];

        const entrance = entranceAreas[Math.floor(Math.random() * entranceAreas.length)];

        this.heatmapData.push({
            x: entrance.x + (Math.random() - 0.5) * 60,
            y: entrance.y + (Math.random() - 0.5) * 40,
            intensity: 0.5 + Math.random() * 0.4,
            timestamp: Date.now(),
            type: 'individual'
        });
    }

    draw() {
        if (!this.ctx) return;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Draw background grid
        this.drawGrid();

        // Draw heatmap based on mode
        switch (this.mode) {
            case 'density':
                this.drawDensityHeatmap();
                break;
            case 'movement':
                this.drawMovementTracking();
                break;
            case 'hotspots':
                this.drawCongestionHotspots();
                break;
        }

        // Draw overlay elements
        this.drawZoneLabels();
    }

    drawGrid() {
        this.ctx.strokeStyle = 'rgba(0, 212, 255, 0.1)';
        this.ctx.lineWidth = 1;

        // Draw grid lines
        for (let x = 0; x <= this.width; x += 40) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }

        for (let y = 0; y <= this.height; y += 30) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }
    }

    drawDensityHeatmap() {
        // Create heatmap using radial gradients
        this.heatmapData.forEach(point => {
            const radius = 30;
            const gradient = this.ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);

            const color = this.getHeatmapColor(point.intensity);
            gradient.addColorStop(0, color.replace(')', ', 0.8)').replace('rgb', 'rgba'));
            gradient.addColorStop(1, color.replace(')', ', 0)').replace('rgb', 'rgba'));

            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    drawMovementTracking() {
        // Draw points with trails
        this.heatmapData.forEach((point, index) => {
            // Draw trail
            if (point.prevX !== undefined) {
                this.ctx.strokeStyle = this.getHeatmapColor(point.intensity * 0.5);
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(point.prevX, point.prevY);
                this.ctx.lineTo(point.x, point.y);
                this.ctx.stroke();
            }

            // Draw current position
            this.ctx.fillStyle = this.getHeatmapColor(point.intensity);
            this.ctx.beginPath();
            this.ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
            this.ctx.fill();

            // Store current position for next frame
            point.prevX = point.x;
            point.prevY = point.y;
        });
    }

    drawCongestionHotspots() {
        // Calculate density clusters
        const clusters = this.calculateClusters();

        clusters.forEach(cluster => {
            const intensity = cluster.density;
            const radius = Math.sqrt(cluster.count) * 10;

            // Draw hotspot circle
            this.ctx.fillStyle = this.getHeatmapColor(intensity).replace(')', ', 0.3)').replace('rgb', 'rgba');
            this.ctx.strokeStyle = this.getHeatmapColor(intensity);
            this.ctx.lineWidth = 3;

            this.ctx.beginPath();
            this.ctx.arc(cluster.x, cluster.y, radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();

            // Draw count label
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 14px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(cluster.count.toString(), cluster.x, cluster.y + 5);
        });
    }

    calculateClusters() {
        const clusterRadius = 50;
        const clusters = [];

        this.heatmapData.forEach(point => {
            let addedToCluster = false;

            clusters.forEach(cluster => {
                const distance = Math.sqrt(
                    Math.pow(point.x - cluster.x, 2) + Math.pow(point.y - cluster.y, 2)
                );

                if (distance < clusterRadius) {
                    cluster.count++;
                    cluster.density = Math.max(cluster.density, point.intensity);
                    addedToCluster = true;
                }
            });

            if (!addedToCluster) {
                clusters.push({
                    x: point.x,
                    y: point.y,
                    count: 1,
                    density: point.intensity
                });
            }
        });

        return clusters.filter(cluster => cluster.count > 3);
    }

    getHeatmapColor(intensity) {
        if (intensity < 0.3) {
            return 'rgb(0, 255, 65)'; // Green - safe
        } else if (intensity < 0.7) {
            return 'rgb(255, 136, 0)'; // Orange - warning
        } else {
            return 'rgb(255, 0, 68)'; // Red - danger
        }
    }

    drawZoneLabels() {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.font = '12px monospace';
        this.ctx.textAlign = 'left';

        // Label key areas
        this.ctx.fillText('ENTRANCE A', 10, 20);
        this.ctx.fillText('ENTRANCE B', this.width - 80, 20);
        this.ctx.fillText('QUEUE AREA', this.width / 2 - 40, this.height / 2);
        this.ctx.fillText('EXIT', this.width / 2 - 15, this.height - 10);
    }

    redraw() {
        this.draw();
    }

    setMode(mode) {
        this.mode = mode;
        this.redraw();
    }

    destroy() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.crowdHeatmap = new CrowdDensityHeatmap();
});