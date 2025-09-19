const express = require('express');
const router = express.Router();

function createRoutes(crowdData) {
  router.get('/crowd-data', (req, res) => {
    res.json(crowdData);
  });

  router.get('/status', (req, res) => {
    res.json({
      status: 'running',
      timestamp: new Date(),
      lastDataUpdate: crowdData.timestamp
    });
  });

  router.get('/queue-calculations', (req, res) => {
    const queueData = calculateQueueMetrics(crowdData);
    res.json(queueData);
  });

  router.get('/alerts', (req, res) => {
    const alerts = generateAlerts(crowdData);
    res.json(alerts);
  });

  return router;
}

function calculateQueueMetrics(data) {
  const baseWaitTime = 2.5;
  const densityMultiplier = data.density > 0.5 ? 1.5 : 1.0;

  return {
    estimatedWaitTime: Math.floor(data.peopleCount * baseWaitTime * densityMultiplier),
    queueLength: data.peopleCount,
    density: data.density,
    recommendation: getRecommendation(data.alertLevel)
  };
}

function generateAlerts(data) {
  const alerts = [];

  if (data.alertLevel === 'danger') {
    alerts.push({
      type: 'critical',
      message: 'Critical crowd density detected',
      action: 'Immediate crowd control required'
    });
  } else if (data.alertLevel === 'warning') {
    alerts.push({
      type: 'warning',
      message: 'High crowd density detected',
      action: 'Monitor crowd flow closely'
    });
  }

  if (data.peopleCount > 50) {
    alerts.push({
      type: 'info',
      message: `Large crowd detected: ${data.peopleCount} people`,
      action: 'Consider queue management'
    });
  }

  return alerts;
}

function getRecommendation(alertLevel) {
  switch (alertLevel) {
    case 'safe':
      return 'Normal operations';
    case 'warning':
      return 'Monitor crowd flow';
    case 'danger':
      return 'Implement crowd control measures';
    default:
      return 'Unknown status';
  }
}

module.exports = createRoutes;