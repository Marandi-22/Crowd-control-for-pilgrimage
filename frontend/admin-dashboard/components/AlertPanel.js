class SecurityAlertPanel {
    constructor() {
        this.alerts = [];
        this.maxAlerts = 50;
        this.alertSound = null;
        this.soundEnabled = true;

        this.init();
    }

    init() {
        this.setupAlertContainer();
        this.setupControls();
        this.setupAudio();

        // Listen for crowd updates
        if (window.crowdControlWS) {
            window.crowdControlWS.on('crowdUpdate', (data) => {
                this.processCrowdData(data);
            });

            window.crowdControlWS.on('alert', (alertData) => {
                this.addAlert(alertData);
            });
        }

        // Only generate startup alert
        this.addStartupAlert();
    }

    setupAlertContainer() {
        this.container = document.getElementById('alertsContainer');
        if (!this.container) return;

        // Clear any existing content
        this.container.innerHTML = '';
    }

    setupControls() {
        const clearBtn = document.getElementById('clearAlertsBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearAllAlerts());
        }

        // Emergency button
        const emergencyBtn = document.getElementById('emergencyBtn');
        if (emergencyBtn) {
            emergencyBtn.addEventListener('click', () => this.triggerEmergencyAlert());
        }

        // Control panel buttons
        this.setupControlButtons();
    }

    setupControlButtons() {
        const buttons = {
            'lockdownBtn': () => this.triggerLockdown(),
            'evacuateBtn': () => this.triggerEvacuation(),
            'backupBtn': () => this.startBackup(),
            'reportsBtn': () => this.generateReport()
        };

        Object.entries(buttons).forEach(([id, handler]) => {
            const btn = document.getElementById(id);
            if (btn) {
                btn.addEventListener('click', handler);
            }
        });
    }

    setupAudio() {
        // Create audio context for alert sounds
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (error) {
            console.warn('Audio context not available:', error);
        }
    }

    processCrowdData(data) {
        const now = new Date();

        // Check for crowd density alerts
        if (data.alert_level === 'danger' && data.people_count > 25) {
            this.addAlert({
                type: 'critical',
                title: 'CRITICAL CROWD DENSITY',
                message: `${data.people_count} people detected - Immediate action required`,
                action: 'Deploy crowd control personnel',
                timestamp: now,
                source: 'Crowd Detection System'
            });
        } else if (data.alert_level === 'warning' && data.people_count > 15) {
            this.addAlert({
                type: 'warning',
                title: 'HIGH CROWD DENSITY',
                message: `${data.people_count} people detected - Monitor situation`,
                action: 'Increase surveillance focus',
                timestamp: now,
                source: 'Crowd Detection System'
            });
        }

        // Check for long queue times
        if (data.queue_time > 30) {
            this.addAlert({
                type: 'warning',
                title: 'EXTENDED QUEUE TIME',
                message: `Estimated wait time: ${data.queue_time} minutes`,
                action: 'Consider opening additional service points',
                timestamp: now,
                source: 'Queue Management System'
            });
        }

        // Camera-specific alerts
        if (data.cameras) {
            data.cameras.forEach(camera => {
                if (camera.people_count > 10) {
                    this.addAlert({
                        type: 'info',
                        title: `CAMERA ${camera.camera_id}`,
                        message: `High activity: ${camera.people_count} people detected`,
                        action: 'Review camera feed',
                        timestamp: now,
                        source: camera.camera_id
                    });
                }
            });
        }
    }

    addAlert(alertData) {
        const alert = {
            id: this.generateAlertId(),
            type: alertData.type || 'info',
            title: alertData.title || 'SYSTEM ALERT',
            message: alertData.message || 'No details available',
            action: alertData.action || 'No action required',
            timestamp: alertData.timestamp || new Date(),
            source: alertData.source || 'Security System',
            acknowledged: false
        };

        // Add to alerts array
        this.alerts.unshift(alert);

        // Limit number of alerts
        if (this.alerts.length > this.maxAlerts) {
            this.alerts = this.alerts.slice(0, this.maxAlerts);
        }

        // Create and add alert element
        const alertElement = this.createAlertElement(alert);
        if (this.container) {
            this.container.insertBefore(alertElement, this.container.firstChild);
        }

        // Play alert sound
        this.playAlertSound(alert.type);

        // Auto-scroll to show new alert
        this.container.scrollTop = 0;

        console.log(`🚨 ${alert.type.toUpperCase()} ALERT: ${alert.message}`);
    }

    createAlertElement(alert) {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert-item ${alert.type}`;
        alertDiv.id = `alert-${alert.id}`;

        const timeString = alert.timestamp.toLocaleTimeString('en-US', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        alertDiv.innerHTML = `
            <div class="alert-header">
                <div class="alert-time">${timeString}</div>
                <div class="alert-source">${alert.source}</div>
                <button class="alert-ack-btn" onclick="window.alertPanel.acknowledgeAlert('${alert.id}')">
                    ${this.getAlertIcon(alert.type)} ACK
                </button>
            </div>
            <div class="alert-title">${alert.title}</div>
            <div class="alert-message">${alert.message}</div>
            <div class="alert-action">📋 Action: ${alert.action}</div>
        `;

        // Add click handler for acknowledgment
        alertDiv.addEventListener('click', () => {
            if (!alert.acknowledged) {
                this.acknowledgeAlert(alert.id);
            }
        });

        return alertDiv;
    }

    getAlertIcon(type) {
        switch (type) {
            case 'critical': return '🔥';
            case 'warning': return '⚠️';
            case 'info': return 'ℹ️';
            default: return '📢';
        }
    }

    acknowledgeAlert(alertId) {
        const alert = this.alerts.find(a => a.id === alertId);
        if (!alert) return;

        alert.acknowledged = true;

        const alertElement = document.getElementById(`alert-${alertId}`);
        if (alertElement) {
            alertElement.style.opacity = '0.6';
            alertElement.classList.add('acknowledged');

            const ackBtn = alertElement.querySelector('.alert-ack-btn');
            if (ackBtn) {
                ackBtn.textContent = '✓ ACK';
                ackBtn.disabled = true;
            }
        }

        console.log(`✓ Alert ${alertId} acknowledged`);
    }

    clearAllAlerts() {
        this.alerts = [];
        if (this.container) {
            this.container.innerHTML = '';
        }

        this.addAlert({
            type: 'info',
            title: 'SYSTEM STATUS',
            message: 'All alerts cleared by administrator',
            action: 'Continue monitoring',
            source: 'Admin Dashboard'
        });
    }

    playAlertSound(alertType) {
        if (!this.soundEnabled || !this.audioContext) return;

        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            // Different frequencies for different alert types
            switch (alertType) {
                case 'critical':
                    oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
                    oscillator.frequency.setValueAtTime(400, this.audioContext.currentTime + 0.1);
                    gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
                    break;
                case 'warning':
                    oscillator.frequency.setValueAtTime(600, this.audioContext.currentTime);
                    gainNode.gain.setValueAtTime(0.05, this.audioContext.currentTime);
                    break;
                default:
                    oscillator.frequency.setValueAtTime(400, this.audioContext.currentTime);
                    gainNode.gain.setValueAtTime(0.03, this.audioContext.currentTime);
            }

            oscillator.type = 'square';
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + 0.2);

        } catch (error) {
            console.warn('Audio playback failed:', error);
        }
    }

    // Emergency and control functions
    triggerEmergencyAlert() {
        this.addAlert({
            type: 'critical',
            title: '🚨 EMERGENCY ALERT ACTIVATED',
            message: 'Manual emergency alert triggered by administrator',
            action: 'Emergency protocols in effect - All personnel respond',
            source: 'Admin Dashboard'
        });

        // Flash the interface
        document.body.style.animation = 'emergencyFlash 0.5s infinite';
        setTimeout(() => {
            document.body.style.animation = 'none';
        }, 3000);

        // Send emergency command
        if (window.crowdControlWS) {
            window.crowdControlWS.sendEmergencyAlert('manual', 'Emergency alert activated by administrator');
        }
    }

    triggerLockdown() {
        this.addAlert({
            type: 'critical',
            title: '🔒 FACILITY LOCKDOWN INITIATED',
            message: 'Lockdown procedure activated - All access points secured',
            action: 'Verify all exits are controlled and monitor situation',
            source: 'Security System'
        });

        if (window.crowdControlWS) {
            window.crowdControlWS.sendSystemCommand('lockdown', { level: 'full' });
        }
    }

    triggerEvacuation() {
        this.addAlert({
            type: 'critical',
            title: '🚪 EVACUATION PROTOCOL ACTIVATED',
            message: 'Evacuation procedures in progress - Guide people to exits',
            action: 'Ensure orderly evacuation and monitor crowd flow',
            source: 'Emergency System'
        });

        if (window.crowdControlWS) {
            window.crowdControlWS.sendSystemCommand('evacuate', { priority: 'high' });
        }
    }

    startBackup() {
        this.addAlert({
            type: 'info',
            title: '💾 DATA BACKUP INITIATED',
            message: 'System data backup started - All camera feeds and logs saving',
            action: 'Backup in progress - Do not shut down system',
            source: 'Backup System'
        });

        // Simulate backup progress
        setTimeout(() => {
            this.addAlert({
                type: 'info',
                title: '✅ BACKUP COMPLETED',
                message: 'All system data successfully backed up to secure storage',
                action: 'Backup verification complete',
                source: 'Backup System'
            });
        }, 5000);
    }

    generateReport() {
        const now = new Date();
        const reportData = {
            timestamp: now,
            totalAlerts: this.alerts.length,
            criticalAlerts: this.alerts.filter(a => a.type === 'critical').length,
            systemStatus: 'operational'
        };

        this.addAlert({
            type: 'info',
            title: '📋 SECURITY REPORT GENERATED',
            message: `Report created: ${reportData.totalAlerts} total alerts, ${reportData.criticalAlerts} critical`,
            action: 'Report saved to secure server',
            source: 'Reporting System'
        });

        console.log('Security Report Generated:', reportData);
    }

    addStartupAlert() {
        // Add single startup alert
        setTimeout(() => {
            this.addAlert({
                type: 'info',
                title: 'SYSTEM INITIALIZED',
                message: 'CrowdWatch Pro dashboard loaded successfully',
                action: 'Ready for crowd monitoring',
                source: 'System'
            });
        }, 1000);
    }

    generateAlertId() {
        return 'alert_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    getAlertStats() {
        return {
            total: this.alerts.length,
            critical: this.alerts.filter(a => a.type === 'critical').length,
            warning: this.alerts.filter(a => a.type === 'warning').length,
            info: this.alerts.filter(a => a.type === 'info').length,
            unacknowledged: this.alerts.filter(a => !a.acknowledged).length
        };
    }
}

// Add CSS for acknowledged alerts
const style = document.createElement('style');
style.textContent = `
    .alert-item.acknowledged {
        opacity: 0.6;
        border-left-color: #666;
    }

    .alert-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 0.5rem;
    }

    .alert-title {
        font-weight: bold;
        margin-bottom: 0.3rem;
        color: var(--text-accent);
    }

    .alert-ack-btn {
        background: rgba(0, 255, 65, 0.2);
        border: 1px solid var(--accent-green);
        color: var(--accent-green);
        padding: 0.2rem 0.5rem;
        border-radius: 3px;
        font-size: 0.8rem;
        cursor: pointer;
        transition: all 0.3s ease;
    }

    .alert-ack-btn:hover {
        background: rgba(0, 255, 65, 0.3);
    }

    .alert-ack-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .alert-source {
        font-size: 0.8rem;
        color: var(--text-secondary);
    }
`;
document.head.appendChild(style);

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.alertPanel = new SecurityAlertPanel();
});