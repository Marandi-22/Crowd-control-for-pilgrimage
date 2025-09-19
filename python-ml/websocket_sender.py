import asyncio
import websockets
import json
import time

class WebSocketSender:
    def __init__(self, uri="ws://localhost:8080"):
        self.uri = uri
        self.websocket = None
        self.connected = False

    async def connect(self):
        """Connect to Node.js WebSocket server"""
        try:
            self.websocket = await websockets.connect(self.uri)
            self.connected = True
            print(f"Connected to WebSocket server at {self.uri}")
            return True
        except Exception as e:
            print(f"❌ Failed to connect to WebSocket server: {e}")
            self.connected = False
            return False

    async def send_crowd_data(self, crowd_data):
        """Send crowd analysis data to Node.js backend"""
        if not self.connected or not self.websocket:
            print("⚠️ WebSocket not connected")
            return False

        try:
            message = json.dumps(crowd_data)
            await self.websocket.send(message)
            print(f"📤 Sent crowd data: {crowd_data['people_count']} people, {crowd_data['alert_level']} level")
            return True
        except Exception as e:
            print(f"❌ Error sending data: {e}")
            self.connected = False
            return False

    async def disconnect(self):
        """Disconnect from WebSocket server"""
        if self.websocket:
            await self.websocket.close()
            self.connected = False
            print("🔌 Disconnected from WebSocket server")

    async def send_periodic_data(self, analyzer, interval=1.0):
        """Send crowd data periodically from MultiCameraAnalyzer"""
        while self.connected:
            try:
                crowd_data = analyzer.get_combined_results()

                if crowd_data['people_count'] > 0 or len(crowd_data['cameras']) > 0:
                    success = await self.send_crowd_data(crowd_data)
                    if not success:
                        print("⚠️ Failed to send data, attempting reconnection...")
                        await self.connect()

                await asyncio.sleep(interval)

            except Exception as e:
                print(f"❌ Error in periodic data sending: {e}")
                await asyncio.sleep(interval)

    async def keep_alive(self):
        """Send periodic ping to keep connection alive"""
        while self.connected:
            try:
                if self.websocket:
                    await self.websocket.ping()
                await asyncio.sleep(30)
            except Exception as e:
                print(f"⚠️ Keep-alive failed: {e}")
                self.connected = False

class CrowdDataSender:
    """Higher level interface for sending crowd data"""

    def __init__(self, backend_url="ws://localhost:8080"):
        self.sender = WebSocketSender(backend_url)
        self.running = False

    async def start(self, analyzer):
        """Start sending data from analyzer to backend"""
        print("🚀 Starting crowd data sender...")

        connected = await self.sender.connect()
        if not connected:
            print("❌ Failed to start: Could not connect to backend")
            return False

        self.running = True

        try:
            tasks = [
                self.sender.send_periodic_data(analyzer, interval=1.0),
                self.sender.keep_alive()
            ]

            await asyncio.gather(*tasks)

        except KeyboardInterrupt:
            print("\n🛑 Stopping crowd data sender...")
        except Exception as e:
            print(f"❌ Error in data sender: {e}")
        finally:
            await self.stop()

    async def stop(self):
        """Stop sending data and disconnect"""
        self.running = False
        await self.sender.disconnect()
        print("✅ Crowd data sender stopped")

async def test_connection():
    """Test WebSocket connection to backend"""
    sender = WebSocketSender()

    connected = await sender.connect()
    if connected:
        test_data = {
            'people_count': 5,
            'density': 0.3,
            'alert_level': 'safe',
            'queue_time': 12,
            'cameras': [
                {'camera_id': 'test_camera', 'people_count': 5, 'density': 0.3, 'alert_level': 'safe'}
            ],
            'timestamp': time.time()
        }

        await sender.send_crowd_data(test_data)
        await asyncio.sleep(2)
        await sender.disconnect()
        print("✅ WebSocket test completed successfully")
    else:
        print("❌ WebSocket test failed - could not connect")

if __name__ == "__main__":
    print("Testing WebSocket connection...")
    asyncio.run(test_connection())