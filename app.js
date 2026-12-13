import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  onValue,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// DEINEN KOPIERTEN BLOCK AUS DER FIREBASE CONSOLE EINFÜGEN:
const firebaseConfig = {
 apiKey: "AIzaSyCoJ5guqUQhv7X5qJqJbmQbzO7K0lOg4ZI",
  authDomain: "werwolf-und-botc-online.firebaseapp.com",
databaseURL:"https://werwolf-und-botc-online-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "werwolf-und-botc-online",
  storageBucket: "werwolf-und-botc-online.firebasestorage.app",
  messagingSenderId: "976937496145",
  appId: "1:976937496145:web:c67ae11bc88a07b84c1270",
  measurementId: "G-FCRS3YL3GG"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// DOM-Elemente holen
const startView = document.getElementById("start-view");
const lobbyView = document.getElementById("lobby-view");
const gameView = document.getElementById("game-view");

const hostNameInput = document.getElementById("host-name-input");
const createRoomBtn = document.getElementById("create-room-btn");
const startError = document.getElementById("start-error");

const lobbyGameBadge = document.getElementById("lobby-game-badge");
const lobbyRoomCode = document.getElementById("lobby-room-code");
const copyLinkBtn = document.getElementById("copy-link-btn");
const copyFeedback = document.getElementById("copy-feedback");

const joinBox = document.getElementById("join-box");
const guestNameInput = document.getElementById("guest-name-input");
const joinRoomBtn = document.getElementById("join-room-btn");
const joinError = document.getElementById("join-error");

const playerCountEl = document.getElementById("player-count");
const playerListEl = document.getElementById("player-list");
const hostControlsEl = document.getElementById("host-controls");
const startGameBtn = document.getElementById("start-game-btn");
const startConditionText = document.getElementById("start-condition-text");
const guestWaitingText = document.getElementById("guest-waiting-text");

const gameModeBadge = document.getElementById("game-mode-badge");
const gameRoomCodeEl = document.getElementById("game-room-code");
const gameParticipantsPreview = document.getElementById("game-participants-preview");

// Lokaler Zustand dieses Browsers
const clientId = "user_" + Math.random().toString(36).substring(2, 9);
let currentRoomId = null;
let isHost = false;
let hasJoined = false;
let latestRoomData = null;

// Zustand für Kamera, Mikrofon und PeerJS
let localStream = null;
let peerInstance = null;
let myPeerId = null;
let mediaStarted = false;
const activeCalls = new Map();
const remoteStreams = new Map();

function formatGameName(gameKey) {
  if (gameKey === "botc") return "Blood on the Clocktower";
  return "Werwolf";
}

function generateRoomCode(length = 4) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getInviteUrl(roomId) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  return url.toString();
}

function showView(activeSection) {
  startView.hidden = activeSection !== startView;
  lobbyView.hidden = activeSection !== lobbyView;
  gameView.hidden = activeSection !== gameView;
}

async function registerPlayerInRoom(roomId, name, role) {
  const playerRef = ref(db, `rooms/${roomId}/players/${clientId}`);
  await set(playerRef, {
    name: name.trim(),
    role,
    peerId: myPeerId || null
  });
  onDisconnect(playerRef).remove();
  hasJoined = true;
}

async function initCameraAndPeer(roomId) {
  if (mediaStarted) return;
  mediaStarted = true;

  if (!window.Peer) {
    console.error("PeerJS wurde nicht geladen. Prüfe das <script>-Tag in index.html.");
    return;
  }

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });
  } catch (err) {
    console.error("Kamera oder Mikrofon wurde abgelehnt oder nicht gefunden:", err);
    localStream = null;
  }

  peerInstance = new window.Peer();

  peerInstance.on("open", async (id) => {
    myPeerId = id;
    if (currentRoomId && hasJoined) {
      await update(ref(db, `rooms/${roomId}/players/${clientId}`), {
        peerId: myPeerId
      });
    }
    if (latestRoomData?.players) {
      syncPeerConnections(Object.entries(latestRoomData.players));
      renderVideoGrid(Object.entries(latestRoomData.players));
    }
  });

  peerInstance.on("call", (call) => {
    call.answer(localStream || undefined);
    setupCallListeners(call);
  });

  peerInstance.on("error", (err) => {
    console.error("PeerJS-Fehler:", err);
  });
}

function setupCallListeners(call) {
  const remoteId = call.peer;
  activeCalls.set(remoteId, call);

  call.on("stream", (stream) => {
    remoteStreams.set(remoteId, stream);
    if (latestRoomData?.players) {
      renderVideoGrid(Object.entries(latestRoomData.players));
    }
  });

  call.on("close", () => {
    activeCalls.delete(remoteId);
    remoteStreams.delete(remoteId);
    if (latestRoomData?.players) {
      renderVideoGrid(Object.entries(latestRoomData.players));
    }
  });

  call.on("error", () => {
    activeCalls.delete(remoteId);
    remoteStreams.delete(remoteId);
  });
}

function syncPeerConnections(playerEntries) {
  if (!peerInstance || !myPeerId) return;

  playerEntries.forEach(([id, player]) => {
    if (id === clientId) return;
    const remotePeerId = player.peerId;
    if (!remotePeerId || remotePeerId === myPeerId) return;

    const shouldInitiate = myPeerId < remotePeerId;
    if (shouldInitiate && !activeCalls.has(remotePeerId)) {
      const call = peerInstance.call(remotePeerId, localStream || undefined);
      if (call) {
        setupCallListeners(call);
      }
    }
  });
}

function renderVideoGrid(playerEntries) {
  gameParticipantsPreview.innerHTML = "";
  gameParticipantsPreview.className = "video-grid";

  playerEntries.forEach(([id, player]) => {
    const isSelf = id === clientId;
    const isStoryteller = player.role === "storyteller";

    const tile = document.createElement("div");
    tile.className = "video-tile" + (isSelf ? " is-local" : "") + (isStoryteller ? " is-storyteller" : "");

    const videoEl = document.createElement("video");
    videoEl.autoplay = true;
    videoEl.playsInline = true;
    videoEl.muted = isSelf;

    if (isSelf && localStream) {
      videoEl.srcObject = localStream;
    } else if (player.peerId && remoteStreams.has(player.peerId)) {
      videoEl.srcObject = remoteStreams.get(player.peerId);
    }

    const labelRow = document.createElement("div");
    labelRow.className = "video-label";

    const nameStrong = document.createElement("strong");
    nameStrong.textContent = player.name + (isSelf ? " (Du)" : "");

    const roleSpan = document.createElement("span");
    roleSpan.className = "role-pill " + (isStoryteller ? "role-storyteller" : "role-player");
    roleSpan.textContent = isStoryteller ? "Spielleiter / Erzähler" : "Spieler";

    labelRow.appendChild(nameStrong);
    labelRow.appendChild(roleSpan);

    tile.appendChild(videoEl);
    tile.appendChild(labelRow);
    gameParticipantsPreview.appendChild(tile);
  });
}

function subscribeToRoom(roomId) {
  currentRoomId = roomId;
  const roomRef = ref(db, `rooms/${roomId}`);

  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      showView(startView);
      startError.textContent = `Raum "${roomId}" existiert nicht oder wurde geschlossen.`;
      startError.hidden = false;
      return;
    }

    latestRoomData = data;
    const gameLabel = formatGameName(data.game);
    const playersObj = data.players || {};
    const playerEntries = Object.entries(playersObj);

    const storytellers = playerEntries.filter(([, p]) => p.role === "storyteller");
    const hasExactlyOneStoryteller = storytellers.length === 1;

    if (data.status === "live") {
      showView(gameView);
      gameModeBadge.textContent = gameLabel;
      gameRoomCodeEl.textContent = roomId;
      initCameraAndPeer(roomId);
      syncPeerConnections(playerEntries);
      renderVideoGrid(playerEntries);
      return;
    }

    showView(lobbyView);
    lobbyGameBadge.textContent = gameLabel;
    lobbyRoomCode.textContent = roomId;

    joinBox.hidden = hasJoined || Boolean(playersObj[clientId]);

    playerCountEl.textContent = String(playerEntries.length);
    playerListEl.innerHTML = "";

    playerEntries.forEach(([id, player]) => {
      const li = document.createElement("li");
      li.className = "player-item";

      const meta = document.createElement("div");
      meta.className = "player-meta";

      const nameSpan = document.createElement("strong");
      nameSpan.textContent = player.name + (id === clientId ? " (Du)" : "");
      meta.appendChild(nameSpan);

      const rolePill = document.createElement("span");
      const isStoryteller = player.role === "storyteller";
      rolePill.className = "role-pill " + (isStoryteller ? "role-storyteller" : "role-player");
      rolePill.textContent = isStoryteller ? "Spielleiter / Erzähler" : "Spieler";
      meta.appendChild(rolePill);

      li.appendChild(meta);

      if (isHost) {
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn btn-secondary btn-small";
        toggleBtn.textContent = isStoryteller
          ? "Als Spieler setzen"
          : "Als Spielleiter / Erzähler";

        toggleBtn.addEventListener("click", async () => {
          const nextRole = isStoryteller ? "player" : "storyteller";
          await update(ref(db, `rooms/${roomId}/players/${id}`), {
            role: nextRole
          });
        });

        li.appendChild(toggleBtn);
      }

      playerListEl.appendChild(li);
    });

    hostControlsEl.hidden = !isHost;
    guestWaitingText.hidden = isHost;

    if (isHost) {
      startGameBtn.disabled = !hasExactlyOneStoryteller;
      if (hasExactlyOneStoryteller) {
        startConditionText.textContent = `Spielleiter festgelegt: ${storytellers[0][1].name}. Bereit zum Start!`;
      } else if (storytellers.length === 0) {
        startConditionText.textContent = "Bitte wähle genau 1 Person als Spielleiter / Erzähler aus.";
      } else {
        startConditionText.textContent = "Es ist mehr als 1 Spielleiter gewählt – bitte auf genau 1 reduzieren.";
      }
    }
  });
}

createRoomBtn.addEventListener("click", async () => {
  const hostName = hostNameInput.value.trim();
  if (!hostName) {
    startError.textContent = "Bitte gib zuerst deinen Namen ein.";
    startError.hidden = false;
    return;
  }

  startError.hidden = true;
  createRoomBtn.disabled = true;

  try {
    const selectedGameInput = document.querySelector('input[name="game"]:checked');
    const selectedGame = selectedGameInput ? selectedGameInput.value : "werwolf";
    const newRoomId = generateRoomCode(4);

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("room", newRoomId);
    window.history.replaceState({}, "", newUrl.toString());

    isHost = true;

    await set(ref(db, `rooms/${newRoomId}`), {
      game: selectedGame,
      status: "lobby",
      createdAt: Date.now()
    });

    await registerPlayerInRoom(newRoomId, hostName, "player");
    subscribeToRoom(newRoomId);
  } catch (err) {
    console.error("Fehler beim Erstellen des Raums:", err);
    startError.textContent = "Fehler beim Erstellen des Raums. Siehe Konsole (F12).";
    startError.hidden = false;
  } finally {
    createRoomBtn.disabled = false;
  }
});

copyLinkBtn.addEventListener("click", async () => {
  if (!currentRoomId) return;
  const inviteUrl = getInviteUrl(currentRoomId);
  try {
    await navigator.clipboard.writeText(inviteUrl);
    copyFeedback.textContent = `Link kopiert: ${inviteUrl}`;
    copyFeedback.hidden = false;
  } catch {
    copyFeedback.textContent = `Kopiere diesen Link manuell: ${inviteUrl}`;
    copyFeedback.hidden = false;
  }
});

joinRoomBtn.addEventListener("click", async () => {
  if (!currentRoomId) return;
  const guestName = guestNameInput.value.trim();
  if (!guestName) {
    joinError.textContent = "Bitte gib einen Namen ein.";
    joinError.hidden = false;
    return;
  }

  joinError.hidden = true;
  joinRoomBtn.disabled = true;
  await registerPlayerInRoom(currentRoomId, guestName, "player");
  joinRoomBtn.disabled = false;
});

startGameBtn.addEventListener("click", async () => {
  if (!currentRoomId || !isHost || !latestRoomData) return;

  const playersObj = latestRoomData.players || {};
  const storytellers = Object.values(playersObj).filter((p) => p.role === "storyteller");
  if (storytellers.length !== 1) return;

  try {
    startGameBtn.disabled = true;
    await update(ref(db, `rooms/${currentRoomId}`), {
      status: "live"
    });
  } catch (err) {
    console.error("Fehler beim Starten des Spiels:", err);
    startConditionText.textContent = "Fehler beim Starten – siehe Konsole (F12).";
    startGameBtn.disabled = false;
  }
});

const initialParams = new URLSearchParams(window.location.search);
const roomFromUrl = initialParams.get("room");
if (roomFromUrl) {
  subscribeToRoom(roomFromUrl.trim().toUpperCase());
} else {
  showView(startView);
}