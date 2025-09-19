import cv2
import numpy as np
from ultralytics import YOLO
import time

class CrowdDetector:
    def __init__(self, model_name='yolov8n.pt'):
        print("🤖 Loading YOLO model...")
        self.model = YOLO(model_name)
        self.frame_area = None

    def detect_people(self, frame):
        """Detect people in frame and return count, density, and alert level"""
        if frame is None:
            return None

        results = self.model(frame, classes=[0], verbose=False)

        people_count = 0
        detections = []

        for result in results:
            if result.boxes is not None:
                for box in result.boxes:
                    confidence = box.conf[0].item()
                    if confidence > 0.5:
                        people_count += 1
                        x1, y1, x2, y2 = box.xyxy[0].tolist()
                        detections.append({
                            'bbox': [x1, y1, x2, y2],
                            'confidence': confidence
                        })

        density = self.calculate_density(frame, people_count)
        alert_level = self.get_alert_level(people_count, density)
        queue_time = self.estimate_queue_time(people_count, density)

        return {
            'people_count': people_count,
            'density': density,
            'alert_level': alert_level,
            'queue_time': queue_time,
            'detections': detections,
            'frame_shape': frame.shape
        }

    def calculate_density(self, frame, people_count):
        """Calculate people density per square meter (approximated)"""
        if self.frame_area is None:
            height, width = frame.shape[:2]
            self.frame_area = (height * width) / 10000

        if self.frame_area > 0:
            return people_count / self.frame_area
        return 0

    def get_alert_level(self, people_count, density):
        """Determine alert level based on count and density"""
        if people_count > 30 or density > 1.0:
            return 'danger'
        elif people_count > 15 or density > 0.5:
            return 'warning'
        else:
            return 'safe'

    def estimate_queue_time(self, people_count, density):
        """Estimate queue waiting time in minutes"""
        base_time_per_person = 2.5
        density_multiplier = 1 + (density * 0.5)
        return int(people_count * base_time_per_person * density_multiplier)

    def draw_detections(self, frame, detections):
        """Draw bounding boxes on frame for visualization"""
        annotated_frame = frame.copy()

        for detection in detections:
            x1, y1, x2, y2 = detection['bbox']
            confidence = detection['confidence']

            cv2.rectangle(annotated_frame,
                         (int(x1), int(y1)), (int(x2), int(y2)),
                         (0, 255, 0), 2)

            label = f'Person: {confidence:.2f}'
            cv2.putText(annotated_frame, label,
                       (int(x1), int(y1) - 10),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)

        return annotated_frame