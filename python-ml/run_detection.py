#!/usr/bin/env python3

import asyncio
import time
import sys
import cv2
from multi_camera_analyzer import MultiCameraAnalyzer
from websocket_sender import CrowdDataSender

async def main():
    print("🎯 Starting Crowd Detection System")
    print("=" * 50)

    analyzer = MultiCameraAnalyzer()
    sender = CrowdDataSender()

    print("📹 Setting up video feeds...")

    cameras_connected = False

    # Add video files as camera sources
    video_files = [
        ("CCTV-001", "../assets/cctv .mp4"),
        ("DRONE-001", "../assets/drone1.mp4"),
        ("DRONE-002", "../assets/drone2.mp4")
    ]

    for camera_id, video_path in video_files:
        try:
            if analyzer.add_camera(camera_id, video_path):
                cameras_connected = True
                print(f"✅ {camera_id} video loaded: {video_path}")
        except Exception as e:
            print(f"⚠️ Failed to load {camera_id}: {e}")

    if not cameras_connected:
        print("⚠️ No video files found. Starting demo mode with simulated data...")
        await run_demo_mode(sender)
        return

    print(f"🎥 Starting analysis with {len(analyzer.cameras)} cameras")

    try:
        analysis_threads = analyzer.start_analysis()

        await asyncio.sleep(2)

        print("🔗 Connecting to backend WebSocket...")
        await sender.start(analyzer)

    except KeyboardInterrupt:
        print("\n🛑 Shutting down...")
    except Exception as e:
        print(f"❌ Error: {e}")
    finally:
        analyzer.stop_analysis()
        await sender.stop()
        print("✅ Crowd detection system stopped")

async def run_demo_mode(sender):
    """Run demo mode with simulated crowd data"""
    print("🎬 Running in demo mode with simulated data")

    class DemoAnalyzer:
        def __init__(self):
            self.demo_count = 0

        def get_combined_results(self):
            self.demo_count = (self.demo_count + 1) % 60
            people_count = max(0, int(10 + 8 * (self.demo_count / 60) * 2))

            density = people_count / 20.0
            if people_count > 25:
                alert_level = 'danger'
            elif people_count > 15:
                alert_level = 'warning'
            else:
                alert_level = 'safe'

            return {
                'people_count': people_count,
                'density': round(density, 2),
                'alert_level': alert_level,
                'queue_time': int(people_count * 2.5),
                'cameras': [
                    {
                        'camera_id': 'demo_camera',
                        'people_count': people_count,
                        'density': density,
                        'alert_level': alert_level
                    }
                ],
                'timestamp': time.time()
            }

    demo_analyzer = DemoAnalyzer()

    try:
        await sender.start(demo_analyzer)
    except KeyboardInterrupt:
        print("\n🛑 Demo mode stopped")

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import ultralytics
        import cv2
        import websockets
        import numpy
        print("✅ All dependencies installed")
        return True
    except ImportError as e:
        print(f"❌ Missing dependency: {e}")
        print("Please run: py -m pip install -r requirements.txt")
        return False

if __name__ == "__main__":
    print("🤖 Crowd Detection ML System")
    print("🏗️ Hackathon Version")
    print()

    if not check_dependencies():
        sys.exit(1)

    try:
        if sys.platform == "win32":
            asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n👋 Goodbye!")
    except Exception as e:
        print(f"❌ Fatal error: {e}")
        sys.exit(1)