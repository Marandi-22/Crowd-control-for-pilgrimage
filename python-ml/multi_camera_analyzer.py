import cv2
import numpy as np
import threading
import time
from crowd_detector import CrowdDetector

class MultiCameraAnalyzer:
    def __init__(self):
        self.cameras = {}
        self.crowd_detector = CrowdDetector()
        self.running = False
        self.analysis_results = {}

    def add_camera(self, camera_id, source):
        """Add camera source (can be webcam index, IP camera URL, or video file)"""
        try:
            if isinstance(source, int):
                cap = cv2.VideoCapture(source)
            else:
                cap = cv2.VideoCapture(source)

            if cap.isOpened():
                self.cameras[camera_id] = {
                    'capture': cap,
                    'source': source,
                    'active': True,
                    'last_frame': None
                }
                print(f"📱 Camera {camera_id} connected: {source}")
                return True
            else:
                print(f"❌ Failed to connect to camera {camera_id}: {source}")
                return False
        except Exception as e:
            print(f"❌ Error adding camera {camera_id}: {e}")
            return False

    def add_ip_webcam(self, camera_id, ip_address, port=8080):
        """Add IP webcam (common for phone cameras using IP Webcam app)"""
        url = f"http://{ip_address}:{port}/video"
        return self.add_camera(camera_id, url)

    def start_analysis(self):
        """Start analyzing all cameras in separate threads"""
        self.running = True
        threads = []

        for camera_id in self.cameras:
            thread = threading.Thread(
                target=self._analyze_camera,
                args=(camera_id,),
                daemon=True
            )
            thread.start()
            threads.append(thread)

        print(f"🎥 Started analysis for {len(self.cameras)} cameras")
        return threads

    def _analyze_camera(self, camera_id):
        """Analyze frames from a specific camera"""
        camera = self.cameras[camera_id]
        cap = camera['capture']

        while self.running and camera['active']:
            ret, frame = cap.read()

            if ret:
                camera['last_frame'] = frame

                results = self.crowd_detector.detect_people(frame)

                if results:
                    self.analysis_results[camera_id] = {
                        **results,
                        'camera_id': camera_id,
                        'timestamp': time.time()
                    }

                    print(f"📊 Camera {camera_id}: {results['people_count']} people, "
                          f"{results['alert_level']} level")

            else:
                print(f"⚠️ Camera {camera_id} frame read failed")
                time.sleep(1)

            time.sleep(0.1)

    def get_combined_results(self):
        """Combine results from all cameras"""
        total_people = 0
        max_density = 0
        alert_levels = []
        camera_data = []

        for camera_id, results in self.analysis_results.items():
            if time.time() - results['timestamp'] < 5:
                total_people += results['people_count']
                max_density = max(max_density, results['density'])
                alert_levels.append(results['alert_level'])

                camera_data.append({
                    'camera_id': camera_id,
                    'people_count': results['people_count'],
                    'density': results['density'],
                    'alert_level': results['alert_level']
                })

        combined_alert = self._determine_combined_alert(alert_levels)
        queue_time = self.crowd_detector.estimate_queue_time(total_people, max_density)

        return {
            'people_count': total_people,
            'density': max_density,
            'alert_level': combined_alert,
            'queue_time': queue_time,
            'cameras': camera_data,
            'timestamp': time.time()
        }

    def _determine_combined_alert(self, alert_levels):
        """Determine overall alert level from multiple cameras"""
        if 'danger' in alert_levels:
            return 'danger'
        elif 'warning' in alert_levels:
            return 'warning'
        else:
            return 'safe'

    def get_camera_frame(self, camera_id):
        """Get latest frame from specific camera"""
        if camera_id in self.cameras:
            return self.cameras[camera_id]['last_frame']
        return None

    def stop_analysis(self):
        """Stop all camera analysis"""
        self.running = False
        for camera in self.cameras.values():
            camera['capture'].release()
        print("🛑 Camera analysis stopped")

    def setup_demo_cameras(self):
        """Setup cameras for hackathon demo"""
        cameras_added = 0

        for i in range(3):
            if self.add_camera(f"camera_{i}", i):
                cameras_added += 1

        ip_cameras = [
            "192.168.1.100",
            "192.168.1.101",
            "192.168.1.102"
        ]

        for i, ip in enumerate(ip_cameras):
            if self.add_ip_webcam(f"phone_{i}", ip):
                cameras_added += 1

        print(f"📱 Demo setup complete: {cameras_added} cameras configured")
        return cameras_added > 0