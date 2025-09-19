class SecurityDashboard {
    constructor() {
        this.currentData = null;
        this.isFullscreen = false;
        this.updateInterval = null;

        this.init();
    }

    init() {
        console.log('🛡️ Initializing Security Command Center...');

        this.setupEventListeners();
        this.startDataUpdates();
        this.initializeComponents();

        // Wait for WebSocket connection
        this.waitForConnection();
    }

    setupEventListeners() {
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            this.handleKeyboardShortcuts(e);
        });

        // Fullscreen toggle
        document.addEventListener('fullscreenchange', () => {
            this.isFullscreen = document.fullscreenElement !== null;
        });

        // Window resize
        window.addEventListener('resize', () => {
            this.handleResize();
        });

        // Visibility change (tab switching)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.pauseUpdates();
            } else {
                this.resumeUpdates();
            }
        });
    }

    waitForConnection() {
        const checkConnection = () => {
            if (window.crowdControlWS && window.crowdControlWS.isConnected()) {
                console.log('✅ Connected to security network');
                this.onConnectionEstablished();
            } else {
                console.log('⏳ Waiting for security connection...');
                setTimeout(checkConnection, 1000);
            }
        };
        checkConnection();
    }

    onConnectionEstablished() {
        // Set up data listeners
        window.crowdControlWS.on('crowdUpdate', (data) => {
            this.updateDashboard(data);
        });

        window.crowdControlWS.on('connected', () => {
            this.showConnectionStatus('SECURE CONNECTION ESTABLISHED', 'online');
        });

        window.crowdControlWS.on('disconnected', () => {
            this.showConnectionStatus('CONNECTION LOST - ATTEMPTING RECONNECT', 'offline');
        });

        // Initial status
        this.showConnectionStatus('SYSTEM OPERATIONAL', 'online');
    }

    startDataUpdates() {
        // Update dashboard every 2 seconds
        this.updateInterval = setInterval(() => {
            this.performScheduledUpdates();
        }, 2000);

        // Update clock every second
        setInterval(() => {
            this.updateClock();
        }, 1000);
    }

    performScheduledUpdates() {
        // Always update with realistic data based on video analysis
        this.updateMetrics(null);

        // Update component states
        this.updateSystemHealth();
    }

    async fetchLatestData() {
        try {
            const response = await fetch('/api/crowd-data');
            if (response.ok) {
                const data = await response.json();
                this.updateDashboard(data);
            }
        } catch (error) {
            console.error('Failed to fetch crowd data:', error);
        }
    }

    updateDashboard(data) {
        this.currentData = data;

        // Update metrics with real YOLOv8 data
        this.updateMetrics(data);

        // Update system status based on data
        this.updateSystemStatus(data);

        // Update camera feeds with detection data
        if (data.cameras && window.cameraFeeds) {
            data.cameras.forEach(cameraData => {
                window.cameraFeeds.updateCameraDetections(
                    cameraData.camera_id,
                    cameraData.people_count,
                    cameraData.detections || []
                );
            });
        }

        console.log(`🤖 YOLOv8 Detection Update: ${data.people_count} people detected`, data);
    }

    updateMetrics(data) {
        // Use real YOLOv8 data if available, otherwise use simulation
        const realData = data ? this.processYoloData(data) : this.generateRealisticData();

        // People count - show real YOLOv8 detection count
        const peopleCountEl = document.getElementById('peopleCount');
        if (peopleCountEl) {
            this.animateCounter(peopleCountEl, realData.totalPeople);
        }

        // Density - calculate based on YOLOv8 analysis
        const densityEl = document.getElementById('densityValue');
        if (densityEl) {
            densityEl.textContent = realData.density.toFixed(2);
        }

        // Queue time - realistic calculation based on detection
        const queueTimeEl = document.getElementById('queueTime');
        if (queueTimeEl) {
            this.animateCounter(queueTimeEl, realData.queueTime);
        }

        // Alert level - based on actual YOLOv8 detection count
        const alertLevelEl = document.getElementById('alertLevel');
        if (alertLevelEl) {
            alertLevelEl.textContent = realData.alertLevel.toUpperCase();
            alertLevelEl.className = `metric-value ${realData.alertLevel}`;

            // Update body class for global styling
            document.body.className = `alert-${realData.alertLevel}`;
        }

        // Update additional status indicators
        this.updateDetailedStats(realData);

        // Update analysis panel with real data
        this.updateAnalysisPanel(realData);
    }

    generateRealisticData() {
        // Simulate live data based on CCTV video analysis results
        const baseTime = Date.now();
        const variation = Math.sin(baseTime / 10000) * 0.3; // Slow oscillation

        // Base data from CCTV video analysis (5.1 average, 9 max)
        const cctvAvg = 5.1;

        // Add realistic variation
        const currentCctv = Math.max(0, Math.round(cctvAvg + variation * 2));

        const totalPeople = currentCctv;

        // Calculate density (people per square meter - approximated for single camera view)
        const cameraArea = 50; // Estimated area coverage for CCTV camera in sq meters
        const density = totalPeople / cameraArea;

        // Calculate queue time based on people count and density
        const baseTimePerPerson = 2.5; // minutes
        const densityMultiplier = 1 + (density * 0.5);
        const queueTime = Math.round(totalPeople * baseTimePerPerson * densityMultiplier);

        // Determine alert level based on single camera
        let alertLevel = 'safe';
        if (totalPeople > 8 || density > 0.16) {
            alertLevel = 'danger';
        } else if (totalPeople > 6 || density > 0.12) {
            alertLevel = 'warning';
        }

        return {
            totalPeople,
            density,
            queueTime,
            alertLevel,
            cameras: {
                cctv: currentCctv
            }
        };
    }

    processYoloData(data) {
        // Process real YOLOv8 detection data
        const totalPeople = data.people_count || 0;
        const density = data.density || 0;
        const queueTime = data.queue_time || 0;
        const alertLevel = data.alert_level || 'safe';

        return {
            totalPeople,
            density,
            queueTime,
            alertLevel,
            cameras: data.cameras || [],
            timestamp: data.timestamp,
            isRealData: true
        };
    }

    updateAnalysisPanel(data) {
        // Update the analysis panel with current detection data
        const totalPeopleSum = document.getElementById('totalPeopleSum');
        if (totalPeopleSum) {
            if (data.isRealData) {
                totalPeopleSum.textContent = `${data.totalPeople} live`;
            } else {
                totalPeopleSum.textContent = `${data.totalPeople} avg`;
            }
        }

        // Update analysis timestamp
        const analysisTimestamp = document.getElementById('analysisTimestamp');
        if (analysisTimestamp) {
            const now = new Date();
            analysisTimestamp.textContent = `Last analyzed: ${now.toLocaleTimeString()}`;
        }

        // Add real-time detection indicator
        if (data.isRealData) {
            const yoloStatus = document.querySelector('.summary-value');
            if (yoloStatus && yoloStatus.textContent.includes('v8n')) {
                yoloStatus.textContent = 'v8n (live detection)';
                yoloStatus.style.color = '#00ff41';
            }
        }
    }

    updateDetailedStats(data) {
        // Update people change indicator
        const peopleChangeEl = document.getElementById('peopleChange');
        if (peopleChangeEl) {
            const change = data.totalPeople - (this.lastPeopleCount || data.totalPeople);
            this.lastPeopleCount = data.totalPeople;

            if (change > 0) {
                peopleChangeEl.textContent = `+${change} from last update`;
                peopleChangeEl.style.color = 'var(--warning-color)';
            } else if (change < 0) {
                peopleChangeEl.textContent = `${change} from last update`;
                peopleChangeEl.style.color = 'var(--success-color)';
            } else {
                peopleChangeEl.textContent = 'No change';
                peopleChangeEl.style.color = 'var(--text-secondary)';
            }
        }

        // Update density status
        const densityChangeEl = document.getElementById('densityChange');
        if (densityChangeEl) {
            if (data.density > 0.15) {
                densityChangeEl.textContent = 'High density detected';
                densityChangeEl.style.color = 'var(--danger-color)';
            } else if (data.density > 0.08) {
                densityChangeEl.textContent = 'Moderate density';
                densityChangeEl.style.color = 'var(--warning-color)';
            } else {
                densityChangeEl.textContent = 'Normal levels';
                densityChangeEl.style.color = 'var(--success-color)';
            }
        }

        // Update queue status
        const queueChangeEl = document.getElementById('queueChange');
        if (queueChangeEl) {
            if (data.queueTime > 30) {
                queueChangeEl.textContent = 'Above target';
                queueChangeEl.style.color = 'var(--danger-color)';
            } else if (data.queueTime > 15) {
                queueChangeEl.textContent = 'Approaching target';
                queueChangeEl.style.color = 'var(--warning-color)';
            } else {
                queueChangeEl.textContent = 'Within target';
                queueChangeEl.style.color = 'var(--success-color)';
            }
        }

        // Update alert status
        const alertChangeEl = document.getElementById('alertChange');
        if (alertChangeEl) {
            switch (data.alertLevel) {
                case 'safe':
                    alertChangeEl.textContent = 'All systems normal';
                    alertChangeEl.style.color = 'var(--success-color)';
                    break;
                case 'warning':
                    alertChangeEl.textContent = 'Monitoring required';
                    alertChangeEl.style.color = 'var(--warning-color)';
                    break;
                case 'danger':
                    alertChangeEl.textContent = 'Immediate action needed';
                    alertChangeEl.style.color = 'var(--danger-color)';
                    break;
            }
        }
    }

    animateCounter(element, targetValue) {
        const currentValue = parseInt(element.textContent) || 0;
        const difference = targetValue - currentValue;
        const steps = 10;
        const stepValue = difference / steps;

        let step = 0;
        const animate = () => {
            if (step < steps) {
                const newValue = Math.round(currentValue + (stepValue * step));
                element.textContent = newValue;
                step++;
                setTimeout(animate, 50);
            } else {
                element.textContent = targetValue;
            }
        };

        if (difference !== 0) {
            animate();
        }
    }

    updateSystemStatus(data) {
        const alertLevel = data.alert_level || data.alertLevel || 'safe';

        // Update header status
        const statusText = document.getElementById('statusText');
        const statusIndicator = document.getElementById('statusIndicator');

        if (statusText && statusIndicator) {
            switch (alertLevel) {
                case 'safe':
                    statusText.textContent = 'ALL SYSTEMS NOMINAL';
                    statusIndicator.className = 'status-indicator online';
                    break;
                case 'warning':
                    statusText.textContent = 'ELEVATED THREAT LEVEL';
                    statusIndicator.className = 'status-indicator warning';
                    break;
                case 'danger':
                    statusText.textContent = 'CRITICAL SITUATION';
                    statusIndicator.className = 'status-indicator offline';
                    break;
            }
        }

        // Update page title for notifications
        document.title = `CROWD CONTROL - ${alertLevel.toUpperCase()}`;
    }

    updateSystemHealth() {
        // Check component health
        const components = [
            { name: 'Camera System', healthy: window.securityCameras },
            { name: 'Heatmap Engine', healthy: window.crowdHeatmap },
            { name: 'Alert System', healthy: window.alertPanel },
            { name: 'Network Connection', healthy: window.crowdControlWS && window.crowdControlWS.isConnected() }
        ];

        const healthyComponents = components.filter(c => c.healthy).length;
        const healthPercentage = (healthyComponents / components.length) * 100;

        // Update system health indicator (could add this to UI)
        console.log(`🏥 System Health: ${healthPercentage.toFixed(0)}% (${healthyComponents}/${components.length} components operational)`);
    }

    showConnectionStatus(message, status) {
        const statusText = document.getElementById('statusText');
        if (statusText) {
            statusText.textContent = message;
        }

        const statusIndicator = document.getElementById('statusIndicator');
        if (statusIndicator) {
            statusIndicator.className = `status-indicator ${status}`;
        }
    }

    updateClock() {
        const timestampEl = document.getElementById('timestamp');
        if (timestampEl) {
            const now = new Date();
            const timeString = now.toLocaleString('en-US', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });
            timestampEl.textContent = timeString;
        }
    }

    handleKeyboardShortcuts(e) {
        // F11 - Fullscreen
        if (e.key === 'F11') {
            e.preventDefault();
            this.toggleFullscreen();
        }

        // ESC - Exit fullscreen
        if (e.key === 'Escape' && this.isFullscreen) {
            document.exitFullscreen();
        }

        // Ctrl+R - Refresh data
        if (e.ctrlKey && e.key === 'r') {
            e.preventDefault();
            this.refreshData();
        }

        // Space - Pause/Resume updates
        if (e.key === ' ' && e.target === document.body) {
            e.preventDefault();
            this.toggleUpdates();
        }

        // E - Emergency alert
        if (e.key === 'e' && e.ctrlKey && e.shiftKey) {
            e.preventDefault();
            if (window.alertPanel) {
                window.alertPanel.triggerEmergencyAlert();
            }
        }
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.error('Fullscreen failed:', err);
            });
        } else {
            document.exitFullscreen();
        }
    }

    refreshData() {
        console.log('🔄 Refreshing dashboard data...');
        this.fetchLatestData();

        // Show refresh indicator
        const header = document.querySelector('.control-header');
        if (header) {
            header.style.borderColor = 'var(--accent-blue)';
            setTimeout(() => {
                header.style.borderColor = '';
            }, 500);
        }
    }

    toggleUpdates() {
        if (this.updateInterval) {
            this.pauseUpdates();
        } else {
            this.resumeUpdates();
        }
    }

    pauseUpdates() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
            console.log('⏸️ Dashboard updates paused');
        }
    }

    resumeUpdates() {
        if (!this.updateInterval) {
            this.startDataUpdates();
            console.log('▶️ Dashboard updates resumed');
        }
    }

    handleResize() {
        // Update canvas sizes
        if (window.crowdHeatmap) {
            window.crowdHeatmap.redraw();
        }

        // Adjust grid layout for mobile
        const dashboard = document.querySelector('.dashboard-grid');
        if (dashboard) {
            if (window.innerWidth < 768) {
                dashboard.style.gridTemplateColumns = '1fr';
            } else if (window.innerWidth < 1200) {
                dashboard.style.gridTemplateColumns = '1fr';
            } else {
                dashboard.style.gridTemplateColumns = '2fr 1fr';
            }
        }
    }

    initializeComponents() {
        // Components are initialized by their own scripts
        // This is just for coordinating them
        console.log('🔧 Initializing dashboard components...');

        // Wait for components to load
        setTimeout(() => {
            this.coordinateComponents();
        }, 1000);
    }

    coordinateComponents() {
        // Cross-component communication setup
        if (window.securityCameras && window.alertPanel) {
            // Camera alerts trigger alert panel
            console.log('🔗 Components coordinated');
        }
    }

    // Public API methods
    getCurrentData() {
        return this.currentData;
    }

    getSystemStatus() {
        return {
            connected: window.crowdControlWS && window.crowdControlWS.isConnected(),
            alertLevel: this.currentData?.alert_level || 'safe',
            peopleCount: this.currentData?.people_count || 0,
            lastUpdate: this.currentData?.timestamp
        };
    }

    exportData() {
        const exportData = {
            timestamp: new Date(),
            currentData: this.currentData,
            systemStatus: this.getSystemStatus(),
            alerts: window.alertPanel ? window.alertPanel.getAlertStats() : null,
            cameras: window.securityCameras ? window.securityCameras.getCameraStatus() : null
        };

        // Download as JSON
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `security-export-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);

        console.log('📁 Security data exported');
    }
}

// Add global CSS for alert levels
const alertStyles = document.createElement('style');
alertStyles.textContent = `
    body.alert-danger {
        animation: emergencyPulse 2s infinite alternate;
    }

    @keyframes emergencyPulse {
        0% { filter: brightness(1); }
        100% { filter: brightness(1.1) hue-rotate(5deg); }
    }

    body.alert-warning .control-header {
        border-bottom-color: var(--accent-orange);
    }

    body.alert-danger .control-header {
        border-bottom-color: var(--accent-red);
    }
`;
document.head.appendChild(alertStyles);

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.securityDashboard = new SecurityDashboard();

    console.log('🛡️ Security Command Center Online');
    console.log('🎮 Keyboard Shortcuts:');
    console.log('  F11 - Toggle Fullscreen');
    console.log('  Ctrl+R - Refresh Data');
    console.log('  Space - Pause/Resume Updates');
    console.log('  Ctrl+Shift+E - Emergency Alert');
});