class CrowdControlWebSocket {
    constructor() {
        this.socket = null;
        this.connected = false;
        this.reconnectInterval = 5000;
        this.maxReconnectAttempts = 10;
        this.reconnectAttempts = 0;
        this.listeners = new Map();
        this.lastData = null;

        this.connect();
    }

    connect() {
        try {
            // Try Socket.IO first (for real-time updates)
            if (typeof io !== 'undefined') {
                this.socket = io();
                this.setupSocketIOListeners();
            } else {
                // Fallback to polling
                this.startPolling();
            }
        } catch (error) {
            console.error('Connection failed:', error);
            this.scheduleReconnect();
        }
    }

    setupSocketIOListeners() {
        this.socket.on('connect', () => {
            console.log('🔗 Connected to security command center');
            this.connected = true;
            this.reconnectAttempts = 0;
            this.emit('connected');
            this.updateSystemStatus('SYSTEM ONLINE', 'online');
        });

        this.socket.on('disconnect', () => {
            console.log('❌ Disconnected from security command center');
            this.connected = false;
            this.emit('disconnected');
            this.updateSystemStatus('SYSTEM OFFLINE', 'offline');
            this.scheduleReconnect();
        });

        this.socket.on('crowdUpdate', (data) => {
            console.log('📊 Crowd data received:', data);
            this.lastData = data;
            this.emit('crowdUpdate', data);
        });

        this.socket.on('cameraUpdate', (data) => {
            console.log('📹 Camera data received:', data);
            this.emit('cameraUpdate', data);
        });

        this.socket.on('alert', (data) => {
            console.log('🚨 Alert received:', data);
            this.emit('alert', data);
        });

        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
            this.connected = false;
            this.updateSystemStatus('CONNECTION ERROR', 'offline');
            this.scheduleReconnect();
        });
    }

    startPolling() {
        console.log('📡 Starting polling mode for crowd data');
        this.updateSystemStatus('POLLING MODE', 'warning');

        // Poll API endpoints every 2 seconds
        this.pollInterval = setInterval(async () => {
            try {
                const response = await fetch('/api/crowd-data');
                if (response.ok) {
                    const data = await response.json();
                    if (JSON.stringify(data) !== JSON.stringify(this.lastData)) {
                        this.lastData = data;
                        this.emit('crowdUpdate', data);
                    }
                }

                // Check system status
                const statusResponse = await fetch('/api/status');
                if (statusResponse.ok) {
                    const statusData = await statusResponse.json();
                    this.emit('systemStatus', statusData);
                }
            } catch (error) {
                console.error('Polling error:', error);
                this.updateSystemStatus('API ERROR', 'offline');
            }
        }, 2000);
    }

    scheduleReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`🔄 Reconnecting in ${this.reconnectInterval/1000}s (attempt ${this.reconnectAttempts})`);

            setTimeout(() => {
                this.connect();
            }, this.reconnectInterval);
        } else {
            console.error('❌ Max reconnection attempts reached');
            this.updateSystemStatus('CONNECTION FAILED', 'offline');
        }
    }

    updateSystemStatus(text, status) {
        const statusElement = document.getElementById('statusText');
        const indicatorElement = document.getElementById('statusIndicator');

        if (statusElement) {
            statusElement.textContent = text;
        }

        if (indicatorElement) {
            indicatorElement.className = `status-indicator ${status}`;
        }
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in ${event} listener:`, error);
                }
            });
        }
    }

    send(data) {
        if (this.connected && this.socket) {
            this.socket.emit('command', data);
            return true;
        }
        return false;
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
        }
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
        this.connected = false;
    }

    // Emergency functions
    sendEmergencyAlert(type, message) {
        const alertData = {
            type: 'emergency',
            alertType: type,
            message: message,
            timestamp: new Date().toISOString(),
            source: 'admin_dashboard'
        };

        return this.send(alertData);
    }

    sendSystemCommand(command, parameters = {}) {
        const commandData = {
            type: 'command',
            command: command,
            parameters: parameters,
            timestamp: new Date().toISOString(),
            source: 'admin_dashboard'
        };

        return this.send(commandData);
    }

    getLastData() {
        return this.lastData;
    }

    isConnected() {
        return this.connected;
    }
}

// Global instance
let crowdControlWS = null;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    crowdControlWS = new CrowdControlWebSocket();

    // Make it globally available
    window.crowdControlWS = crowdControlWS;

    // Update timestamp every second
    updateTimestamp();
    setInterval(updateTimestamp, 1000);
});

function updateTimestamp() {
    const timestampElement = document.getElementById('timestamp');
    if (timestampElement) {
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
        timestampElement.textContent = timeString;
    }
}