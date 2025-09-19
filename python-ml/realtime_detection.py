import asyncio
import cv2
import time
import json
from crowd_detector import CrowdDetector
from websocket_sender import CrowdDataSender

class RealtimeDetection:
    def __init__(self, video_path=None, model_name='yolov8n.pt'):
        """
        Initialize real-time detection
        video_path: Path to video file (if None, uses webcam)
        """
        self.detector = CrowdDetector(model_name)
        self.video_path = video_path
        self.cap = None
        self.running = False
        self.frame_count = 0
        self.last_detection_time = 0

        # Store current detection data
        self.current_data = {
            'people_count': 0,
            'density': 0.0,
            'alert_level': 'safe',
            'queue_time': 0,
            'cameras': [],
            'timestamp': time.time()
        }

    def initialize_video(self):
        """Initialize video capture"""
        try:
            if self.video_path:
                print(f"🎥 Loading video: {self.video_path}")
                self.cap = cv2.VideoCapture(self.video_path)
            else:
                print("📹 Initializing webcam...")
                self.cap = cv2.VideoCapture(0)

            if not self.cap.isOpened():
                raise Exception("Failed to open video source")

            # Get video properties
            fps = self.cap.get(cv2.CAP_PROP_FPS)
            width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

            print(f"📊 Video properties: {width}x{height} @ {fps:.1f} FPS")
            return True

        except Exception as e:
            print(f"❌ Error initializing video: {e}")
            return False

    def process_frame(self):
        """Process a single frame and return detection results"""
        ret, frame = self.cap.read()
        if not ret:
            # If video ended, restart from beginning
            if self.video_path:
                self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ret, frame = self.cap.read()
                if not ret:
                    return None
            else:
                return None

        self.frame_count += 1

        # Run detection every frame for real-time feel
        detection_result = self.detector.detect_people(frame)

        if detection_result:
            # Update current data
            self.current_data = {
                'people_count': detection_result['people_count'],
                'density': round(detection_result['density'], 2),
                'alert_level': detection_result['alert_level'],
                'queue_time': detection_result['queue_time'],
                'cameras': [{
                    'camera_id': 'CCTV-001',
                    'camera_name': 'Main Entrance Camera',
                    'people_count': detection_result['people_count'],
                    'density': round(detection_result['density'], 2),
                    'alert_level': detection_result['alert_level'],
                    'detections': detection_result['detections'],
                    'status': 'online'
                }],
                'timestamp': time.time()
            }

            self.last_detection_time = time.time()

        return detection_result

    def get_combined_results(self):
        """Get current detection data (called by WebSocket sender)"""
        return self.current_data.copy()

    async def run_detection_loop(self):
        """Main detection loop"""
        print("🚀 Starting real-time detection loop...")

        if not self.initialize_video():
            return False

        self.running = True
        frame_time = 1.0 / 30  # Target 30 FPS processing

        try:
            while self.running:
                start_time = time.time()

                # Process frame
                detection_result = self.process_frame()

                if detection_result is None:
                    print("⚠️ No frame received, stopping...")
                    break

                # Print periodic status
                if self.frame_count % 100 == 0:
                    print(f"🔄 Processed {self.frame_count} frames | "
                          f"Current count: {self.current_data['people_count']} people | "
                          f"Alert level: {self.current_data['alert_level']}")

                # Control frame rate
                elapsed = time.time() - start_time
                sleep_time = max(0, frame_time - elapsed)
                if sleep_time > 0:
                    await asyncio.sleep(sleep_time)

        except KeyboardInterrupt:
            print("\n🛑 Detection interrupted by user")
        except Exception as e:
            print(f"❌ Error in detection loop: {e}")
        finally:
            self.cleanup()

    def cleanup(self):
        """Clean up resources"""
        self.running = False
        if self.cap:
            self.cap.release()
        print("✅ Detection cleanup completed")

async def main():
    """Main function to run real-time detection with WebSocket sender"""
    print("🤖 CrowdWatch Pro - Real-time YOLOv8 Detection Engine")
    print("=" * 60)

    # Initialize detection with the existing video
    video_path = "../assets/processed/cctv_web_compatible.mp4"
    detector = RealtimeDetection(video_path=video_path)

    # Initialize WebSocket sender
    sender = CrowdDataSender("ws://localhost:8080")

    print("🔌 Connecting to dashboard backend...")

    try:
        # Run both detection and data sending concurrently
        await asyncio.gather(
            detector.run_detection_loop(),
            sender.start(detector)
        )
    except KeyboardInterrupt:
        print("\n🛑 Shutting down real-time detection...")
    except Exception as e:
        print(f"❌ Error in main loop: {e}")
    finally:
        await sender.stop()
        print("✅ Real-time detection stopped")

if __name__ == "__main__":
    print("Starting Real-time YOLOv8 Detection...")
    asyncio.run(main())