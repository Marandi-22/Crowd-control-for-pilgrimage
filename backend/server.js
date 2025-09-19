const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

// Serve static files from frontend directory
app.use('/admin', express.static(path.join(__dirname, '../frontend/admin-dashboard')));
app.use('/shared', express.static(path.join(__dirname, '../frontend/shared')));

// Serve video assets
app.use('/assets', express.static(path.join(__dirname, '../assets')));

let crowdData = {
  timestamp: new Date(),
  peopleCount: 0,
  density: 0,
  alertLevel: 'safe',
  queueTime: 0,
  cameras: []
};

const wss = new WebSocket.Server({ port: 8080 });

wss.on('connection', (ws) => {
  console.log('🔌 Python ML client connected to WebSocket');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      crowdData = {
        ...data,
        timestamp: new Date()
      };
      console.log(`📊 Crowd data received: ${crowdData.people_count || crowdData.peopleCount} people, ${crowdData.alert_level || crowdData.alertLevel} level`);

      broadcastToClients(crowdData);
    } catch (error) {
      console.error('❌ Error parsing crowd data:', error);
    }
  });

  ws.on('close', () => {
    console.log('🔌 Python ML client disconnected');
  });
});

const io = require('socket.io')(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

function broadcastToClients(data) {
  io.emit('crowdUpdate', data);
}

io.on('connection', (socket) => {
  console.log('🌐 Frontend client connected');

  socket.emit('crowdUpdate', crowdData);

  socket.on('disconnect', () => {
    console.log('🌐 Frontend client disconnected');
  });
});

app.get('/api/status', (req, res) => {
  res.json({
    status: 'running',
    timestamp: new Date(),
    connectedClients: io.engine.clientsCount,
    pythonConnected: wss.clients.size > 0
  });
});

app.get('/api/crowd-data', (req, res) => {
  res.json(crowdData);
});

app.get('/api/queue-time', (req, res) => {
  const estimatedTime = Math.max(0, Math.floor(crowdData.peopleCount * 2.5));
  res.json({
    estimatedWaitTime: estimatedTime,
    currentQueue: crowdData.peopleCount,
    lastUpdated: crowdData.timestamp
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔌 WebSocket server running on port 8080`);
  console.log(`📡 Ready to receive crowd data from Python ML`);
});