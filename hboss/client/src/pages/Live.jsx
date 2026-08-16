import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { getSocket, resetSocket } from '../lib/socket';
import { useAuth } from '../lib/AuthContext.jsx';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

export default function Live() {
  const { code } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [remotePeers, setRemotePeers] = useState([]); // [{socketId, userId, name, role}]
  const [chat, setChat] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [hands, setHands] = useState({}); // userId -> {name, raised}
  const [myHandRaised, setMyHandRaised] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [connected, setConnected] = useState(false);

  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const pcsRef = useRef({}); // socketId -> RTCPeerConnection
  const remoteVideosRef = useRef({}); // socketId -> video element
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);

  const createPeerConnection = useCallback((remoteSocketId) => {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => pc.addTrack(track, localStreamRef.current));
    }
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socketRef.current.emit('live:signal', { to: remoteSocketId, data: { type: 'candidate', candidate: e.candidate } });
      }
    };
    pc.ontrack = (e) => {
      const el = remoteVideosRef.current[remoteSocketId];
      if (el) el.srcObject = e.streams[0];
    };
    pcsRef.current[remoteSocketId] = pc;
    return pc;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const { data } = await api.get(`/live/rooms/${code}`);
        if (cancelled) return;
        setInfo(data);
      } catch (err) {
        setError(err.response?.data?.error || 'Impossible de rejoindre cette session');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        cameraTrackRef.current = stream.getVideoTracks()[0];
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch (err) {
        setError("Impossible d'accéder à la caméra/micro. Vérifie les autorisations du navigateur.");
      }

      const socket = getSocket();
      socketRef.current = socket;
      socket.connect();

      socket.on('connect', () => {
        setConnected(true);
        socket.emit('live:join', { roomCode: code });
      });

      socket.on('live:peers', (peers) => {
        setRemotePeers((prev) => {
          const merged = [...prev];
          peers.forEach((p) => { if (!merged.find((m) => m.socketId === p.socketId)) merged.push(p); });
          return merged;
        });
        peers.forEach(async (peer) => {
          const pc = createPeerConnection(peer.socketId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('live:signal', { to: peer.socketId, data: { type: 'offer', sdp: offer } });
        });
      });

      socket.on('live:peer-joined', (peer) => {
        setRemotePeers((prev) => (prev.find((p) => p.socketId === peer.socketId) ? prev : [...prev, peer]));
      });

      socket.on('live:signal', async ({ from, data, user: remoteUser }) => {
        let pc = pcsRef.current[from];
        if (data.type === 'offer') {
          if (!pc) pc = createPeerConnection(from);
          setRemotePeers((prev) => (prev.find((p) => p.socketId === from) ? prev : [...prev, { socketId: from, ...remoteUser }]));
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('live:signal', { to: from, data: { type: 'answer', sdp: answer } });
        } else if (data.type === 'answer') {
          if (pc) await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        } else if (data.type === 'candidate') {
          if (pc) { try { await pc.addIceCandidate(data.candidate); } catch (e) { /* ignore */ } }
        }
      });

      socket.on('live:peer-left', ({ socketId }) => {
        setRemotePeers((prev) => prev.filter((p) => p.socketId !== socketId));
        if (pcsRef.current[socketId]) { pcsRef.current[socketId].close(); delete pcsRef.current[socketId]; }
        delete remoteVideosRef.current[socketId];
      });

      socket.on('live:chat', (msg) => setChat((c) => [...c, msg]));
      socket.on('live:hand', ({ userId, name, raised }) => {
        setHands((h) => ({ ...h, [userId]: { name, raised } }));
      });
    }

    setup();

    return () => {
      cancelled = true;
      Object.values(pcsRef.current).forEach((pc) => pc.close());
      pcsRef.current = {};
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach((t) => t.stop());
      resetSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat]);

  function sendChat(e) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    socketRef.current.emit('live:chat', { roomCode: code, message: chatInput });
    setChatInput('');
  }

  function toggleHand() {
    const next = !myHandRaised;
    setMyHandRaised(next);
    socketRef.current.emit('live:hand', { roomCode: code, raised: next });
  }

  function toggleMic() {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMicOn(track.enabled); }
  }
  function toggleCam() {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) { track.enabled = !track.enabled; setCamOn(track.enabled); }
  }

  async function toggleScreenShare() {
    if (!screenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        Object.values(pcsRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        });
        if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
        screenTrack.onended = () => stopScreenShare();
        setScreenSharing(true);
      } catch (e) { /* user cancelled */ }
    } else {
      stopScreenShare();
    }
  }

  function stopScreenShare() {
    const camTrack = cameraTrackRef.current;
    Object.values(pcsRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender && camTrack) sender.replaceTrack(camTrack);
    });
    if (localVideoRef.current && localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    setScreenSharing(false);
  }

  async function startSession() {
    await api.post(`/teacher/live-sessions/${info.session.id}/start`);
    setInfo((i) => ({ ...i, session: { ...i.session, status: 'live' } }));
  }
  async function endSession() {
    await api.post(`/teacher/live-sessions/${info.session.id}/end`);
    setInfo((i) => ({ ...i, session: { ...i.session, status: 'ended' } }));
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <p className="text-red-600 font-medium">{error}</p>
        <button onClick={() => navigate(-1)} className="mt-4 text-violet-700 underline">Retour</button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{info?.session?.title || 'Session live'}</h1>
          <div className="text-xs text-slate-500">Code de salle : <span className="font-mono">{code}</span> · {connected ? 'Connecté' : 'Connexion…'}</div>
        </div>
        {user.role === 'teacher' && info?.session && (
          <div className="flex gap-2">
            {info.session.status !== 'live' && <button onClick={startSession} className="text-sm px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700">Démarrer</button>}
            {info.session.status === 'live' && <button onClick={endSession} className="text-sm px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700">Terminer</button>}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video">
              <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-2 left-2 text-xs text-white bg-black/50 px-2 py-0.5 rounded">Moi {screenSharing ? '(partage écran)' : ''}</span>
            </div>
            {remotePeers.map((p) => (
              <div key={p.socketId} className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video">
                <video
                  ref={(el) => { if (el) remoteVideosRef.current[p.socketId] = el; }}
                  autoPlay playsInline className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 left-2 text-xs text-white bg-black/50 px-2 py-0.5 rounded">{p.name}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3 mt-4">
            <ControlButton active={micOn} onClick={toggleMic} onLabel="🎙️" offLabel="🔇" />
            <ControlButton active={camOn} onClick={toggleCam} onLabel="📷" offLabel="🚫" />
            <button onClick={toggleScreenShare} className={`w-11 h-11 rounded-full flex items-center justify-center text-lg ${screenSharing ? 'bg-violet-600 text-white' : 'bg-slate-200 text-slate-700'}`}>🖥️</button>
            <button onClick={toggleHand} className={`w-11 h-11 rounded-full flex items-center justify-center text-lg ${myHandRaised ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-700'}`}>✋</button>
          </div>
        </div>

        <div className="card p-3 flex flex-col h-[520px]">
          <div className="text-sm font-semibold text-slate-700 mb-2">Participants</div>
          <div className="text-xs text-slate-500 space-y-1 mb-3">
            <div>Moi {myHandRaised && '✋'}</div>
            {remotePeers.map((p) => (
              <div key={p.socketId}>{p.name} {hands[p.userId]?.raised && '✋'}</div>
            ))}
          </div>
          <div className="text-sm font-semibold text-slate-700 mb-2 border-t border-slate-100 pt-2">Chat</div>
          <div className="flex-1 overflow-y-auto space-y-2 text-sm pr-1">
            {chat.map((m, i) => (
              <div key={i}>
                <span className="font-semibold text-violet-700">{m.author}</span>
                <span className="text-slate-600"> : {m.message}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={sendChat} className="flex gap-2 mt-2">
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Message…"
              className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm flex-1" />
            <button className="text-sm px-3 py-1.5 rounded-lg bg-violet-600 text-white">Envoyer</button>
          </form>
        </div>
      </div>
    </div>
  );
}

function ControlButton({ active, onClick, onLabel, offLabel }) {
  return (
    <button onClick={onClick} className={`w-11 h-11 rounded-full flex items-center justify-center text-lg ${active ? 'bg-slate-200 text-slate-700' : 'bg-red-100 text-red-600'}`}>
      {active ? onLabel : offLabel}
    </button>
  );
}
