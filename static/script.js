let socket;
let room;
let localStream;
let remoteStream;
let peerConnection;
const configuration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

function joinRoom() {
  const username = document.getElementById('username').value.trim();
  room = document.getElementById('room').value.trim().toUpperCase();
  if (!username || !room) return alert('กรุณากรอกชื่อและรหัสห้อง');

  document.getElementById('setup').style.display = 'none';
  document.getElementById('chat').style.display = 'flex';
  document.getElementById('room-id').innerText = `ห้อง: ${room}`;

  socket = io();
  socket.emit('join', { username, room });

  socket.on('message', (data) => {
    addMessage(data.username, data.text, data.username === username);
  });

  socket.on('system_message', (msg) => {
    addMessage('ระบบ', msg, false);
  });

  // WebRTC Setup
  setupWebRTC();
}

function addMessage(sender, text, isOwn) {
  const messages = document.getElementById('messages');
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${isOwn ? 'own' : ''}`;
  msgDiv.innerHTML = `<b>${sender}:</b> ${text}`;
  messages.appendChild(msgDiv);
  messages.scrollTop = messages.scrollHeight;
}

function sendMessage() {
  const input = document.getElementById('msg-input');
  const text = input.value.trim();
  if (!text) return;
  socket.emit('message', { username: document.getElementById('username').value, text, room });
  input.value = '';
}

async function setupWebRTC() {
  try {
    localStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    document.getElementById('localVideo').srcObject = localStream;

    peerConnection = new RTCPeerConnection(configuration);

    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice_candidate', { candidate: event.candidate, room });
      }
    };

    peerConnection.ontrack = (event) => {
      remoteStream = event.streams[0];
      document.getElementById('remoteVideo').srcObject = remoteStream;
    };

    // Offer
    socket.on('offer', async (data) => {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      socket.emit('answer', { answer: answer, room });
    });

    // Answer
    socket.on('answer', async (data) => {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
    });

    // ICE Candidate
    socket.on('ice_candidate', (data) => {
      peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
    });

    // Create Offer (Host)
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socket.emit('offer', { offer: offer, room });

  } catch (e) {
    console.error('WebRTC Error:', e);
    alert('ไม่สามารถแชร์หน้าจอได้: ' + e.message);
  }
}

function toggleScreenShare() {
  alert('ขณะนี้คุณกำลังแชร์หน้าจออยู่แล้ว!\n(ในเวอร์ชันนี้ รองรับการแชร์แบบ 1:1)');
}