import json
import unittest
from unittest.mock import patch
from services.bridge import ReplayBridge


class FakeSocket:
    def __init__(self, bridge): self.bridge=bridge; self.count=0
    def __enter__(self): return self
    def __exit__(self,*args): pass
    def settimeout(self,*args): pass
    def recv(self,*args):
        self.count+=1
        if self.count==1: return b'bad json\n{"frame": {"drivers": {"VER": '
        if self.count==2: return b'{"position": 1}}}, "track_status": "1"}\n'
        self.bridge._stop.set()
        return b''


class BridgeTests(unittest.TestCase):
    def test_fragmented_json_and_snapshot_isolation(self):
        bridge=ReplayBridge()
        with patch('services.bridge.socket.create_connection',return_value=FakeSocket(bridge)):
            bridge._listen()
        _,_,data=bridge.snapshot()
        self.assertEqual(data['frame']['drivers']['VER']['position'],1)
        self.assertIn('received_at',data)
        data['frame']['drivers']['VER']['position']=99
        self.assertEqual(bridge.snapshot()[2]['frame']['drivers']['VER']['position'],1)
        bridge.stop()

if __name__ == '__main__': unittest.main()
