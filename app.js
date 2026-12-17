import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  onValue,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// HIER DEINEN KOPIERTEN BLOCK AUS DER FIREBASE CONSOLE EINFÜGEN:
const firebaseConfig = {
  apiKey: "AIzaSyCoJ5guqUQhv7X5qJqJbmQbzO7K0lOg4ZI",
  authDomain: "werwolf-und-botc-online.firebaseapp.com",
  databaseURL: "https://werwolf-und-botc-online-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "werwolf-und-botc-online",
  storageBucket: "werwolf-und-botc-online.firebasestorage.app",
  messagingSenderId: "976937496145",
  appId: "1:976937496145:web:c67ae11bc88a07b84c1270",
  measurementId: "G-FCRS3YL3GG"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// Reihenfolge der Rollen von oben nach unten, in der sie nachts aufwachen
const NIGHT_WAKE_ORDER = [
  "Amor",
  "Verliebte",
  "Kleines Mädchen",
  "Werwolf",
  "Seherin",
  "Heiler",
  "Hexe",
  "Hauptmann",
  "Jäger"
];

// Beschreibungen der 9 Grundrollen (Werwolf)
const ROLE_DESCRIPTIONS = {
  "Dorfbewohner":
    "Hat keine Sonderfähigkeit in der Nacht. Diskutiert tagsüber mit und stimmt ab, wer als Werwolf gelyncht werden soll.",
  "Werwolf":
    "Wacht nachts mit den anderen Werwölfen auf und wählt gemeinsam ein Opfer aus dem Dorf, das am nächsten Morgen ausscheidet.",
  "Seherin":
    "Wacht jede Nacht auf und darf auf eine Person zeigen. Der Spielleiter zeigt ihr geheim, ob diese Person ein Werwolf ist oder nicht.",
  "Hexe":
    "Besitzt einmalig einen Heiltrank (rettet das Nachtopfer der Werwölfe) und einen Gifttank (lässt nachts eine Person ausscheiden).",
  "Jäger":
    "Scheidet der Jäger aus dem Spiel aus (durch Werwölfe oder Lynchwahl), darf er sofort eine andere Person mit in den Tod reißen.",
  "Heiler":
    "Wählt jede Nacht eine Person aus (auch sich selbst), die in dieser Nacht vor dem Angriff der Werwölfe geschützt ist (nicht zweimal nacheinander dieselbe Person).",
  "Amor":
    "Bestimmt in der ersten Nacht zwei Personen, die sich unsterblich verlieben. Stirbt eine der beiden, stirbt die andere aus Liebeskummer mit.",
  "Kleines Mädchen":
    "Darf in der Nacht heimlich blinzeln, während die Werwölfe ihr Opfer wählen – wird sie dabei erwischt, scheidet sie stattdessen aus.",
  "Hauptmann":
    "Trägt das Hauptmann-Amt: Bei Gleichstand in der Tagesabstimmung zählt seine Stimme doppelt, und bei seinem Ausscheiden bestimmt er seinen Nachfolger."
};

// DOM-Elemente holen
const appContainer = document.getElementById("app");
const startView = document.getElementById("start-view");
const lobbyView = document.getElementById("lobby-view");
const gameView = document.getElementById("game-view");

const hostNameInput = document.getElementById("host-name-input");
const roomNameInput = document.getElementById("room-name-input");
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

const liveJoinBox = document.getElementById("live-join-box");
const liveGuestNameInput = document.getElementById("live-guest-name-input");
const liveJoinRoomBtn = document.getElementById("live-join-room-btn");
const liveJoinError = document.getElementById("live-join-error");

const playerCountEl = document.getElementById("player-count");
const playerListEl = document.getElementById("player-list");
const hostControlsEl = document.getElementById("host-controls");
const startGameBtn = document.getElementById("start-game-btn");
const startConditionText = document.getElementById("start-condition-text");
const guestWaitingText = document.getElementById("guest-waiting-text");

const gameModeBadge = document.getElementById("game-mode-badge");
const gameRoomCodeEl = document.getElementById("game-room-code");
const gameParticipantsPreview = document.getElementById("game-participants-preview");
const gameStatusBanner = document.getElementById("game-status-banner");

// Rechte Spalte für den Spielleiter
const nightOrderPanel = document.getElementById("night-order-panel");
const togglePhaseBtn = document.getElementById("toggle-phase-btn");
const nightOrderList = document.getElementById("night-order-list");

// Spielleiter-Toolbar & Rollen-Drawer
const storytellerToolbar = document.getElementById("storyteller-toolbar");
const inviteGameBtn = document.getElementById("invite-game-btn");
const gameInviteFeedback = document.getElementById("game-invite-feedback");
const openRolesBtn = document.getElementById("open-roles-btn");
const dealRolesStartBtn = document.getElementById("deal-roles-start-btn");
const revealVotesBtn = document.getElementById("reveal-votes-btn");
const endRoundBtn = document.getElementById("end-round-btn");
const rolePickerDrawer = document.getElementById("role-picker-drawer");
const closeRolesBtn = document.getElementById("close-roles-btn");
const drawerPlayerCount = document.getElementById("drawer-player-count");
const werewolfCountInput = document.getElementById("werewolf-count-input");
const villagerCountInput = document.getElementById("villager-count-input");
const drawerSummaryText = document.getElementById("drawer-summary-text");
const drawerErrorText = document.getElementById("drawer-error-text");
const confirmRolesBtn = document.getElementById("confirm-roles-btn");

// Lokaler Zustand dieses Browsers
const clientId = "user_" + Math.random().toString(36).substring(2, 9);
let currentRoomId = null;
let isHost = false;
let hasJoined = false;
let latestRoomData = null;

// Zustand für Kamera und PeerJS (ohne Mikrofon)
let localStream = null;
let peerInstance = null;
let myPeerId = null;
let mediaStarted = false;
const activeCalls = new Map();
const remoteStreams = new Map();

// Zwischengespeicherte Rollenauswahl des Spielleiters & geöffnete Rollen-Infos
let selectedRolePool = null;
const openRoleInfoIds = new Set();

// Bestehende Video-Kacheln pro Spieler-ID merken, damit Transitions sauber laufen
const tileElementsById = new Map();

function formatGameName(gameKey) {
  if (gameKey === "botc") return "Blood on the Clocktower";
  return "Werwolf";
}

function getLoverIds(roomData = latestRoomData) {
  const raw = roomData?.lovers;
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter(Boolean);
  }
  if (typeof raw === "object") {
    return Object.keys(raw).filter((k) => Boolean(raw[k]));
  }
  return [];
}

function generateRoomCode(length = 4) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function buildRoomIdFromInput(rawName) {
  const cleaned = (rawName || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20);

  return cleaned || generateRoomCode(4);
}

function getInviteUrl(roomId) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  return url.toString();
}

async function copyInviteLink(feedbackEl) {
  if (!currentRoomId) return;
  const inviteUrl = getInviteUrl(currentRoomId);
  if (!feedbackEl) return;

  try {
    await navigator.clipboard.writeText(inviteUrl);
    feedbackEl.textContent = `Einladungslink kopiert: ${inviteUrl}`;
    feedbackEl.hidden = false;
  } catch {
    feedbackEl.textContent = `Link zum Teilen: ${inviteUrl}`;
    feedbackEl.hidden = false;
  }
}

function showView(activeSection) {
  startView.hidden = activeSection !== startView;
  lobbyView.hidden = activeSection !== lobbyView;
  gameView.hidden = activeSection !== gameView;
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getActivePlayersWithoutStoryteller() {
  const playersObj = latestRoomData?.players || {};
  return Object.entries(playersObj).filter(([, p]) => p.role !== "storyteller");
}

function buildRolePoolFromInputs() {
  const activePlayers = getActivePlayersWithoutStoryteller();
  const totalPlayers = activePlayers.length;
  const wolfCount = Math.max(1, parseInt(werewolfCountInput.value, 10) || 1);
  const explicitVillagerCount = Math.max(0, parseInt(villagerCountInput.value, 10) || 0);

  const checkedSpecials = Array.from(
    document.querySelectorAll('input[name="special-role"]:checked')
  ).map((el) => el.value);

  const chosenCount = wolfCount + explicitVillagerCount + checkedSpecials.length;

  if (totalPlayers === 0) {
    return { error: "Es sind noch keine Spieler (außer Spielleiter) im Raum." };
  }
  if (wolfCount < 1) {
    return { error: "Es muss mindestens 1 Werwolf ausgewählt sein." };
  }
  if (chosenCount > totalPlayers) {
    return {
      error: `Du hast ${chosenCount} Rollen gewählt, aber es gibt nur ${totalPlayers} Spieler.`
    };
  }

  const autoVillagersCount = totalPlayers - chosenCount;
  const totalVillagers = explicitVillagerCount + autoVillagersCount;

  const pool = [];
  for (let i = 0; i < wolfCount; i++) pool.push("Werwolf");
  for (let i = 0; i < totalVillagers; i++) pool.push("Dorfbewohner");
  pool.push(...checkedSpecials);

  return {
    pool,
    wolfCount,
    totalVillagers,
    autoVillagersCount,
    specials: checkedSpecials,
    totalPlayers
  };
}

function updateDrawerPreview() {
  const activePlayers = getActivePlayersWithoutStoryteller();
  drawerPlayerCount.textContent = String(activePlayers.length);

  const result = buildRolePoolFromInputs();
  if (result.error) {
    drawerErrorText.textContent = result.error;
    drawerErrorText.hidden = false;
    drawerSummaryText.textContent = "";
    confirmRolesBtn.disabled = true;
  } else {
    drawerErrorText.hidden = true;
    confirmRolesBtn.disabled = false;
    drawerSummaryText.textContent =
      `Für ${result.totalPlayers} Spieler: ${result.wolfCount}x Werwolf, ` +
      `${result.totalVillagers}x Dorfbewohner` +
      (result.autoVillagersCount > 0 ? ` (${result.autoVillagersCount} automatisch ergänzt)` : "") +
      (result.specials.length ? `, ${result.specials.join(", ")}` : "");
  }
}

async function registerPlayerInRoom(roomId, name, role) {
  const playerRef = ref(db, `rooms/${roomId}/players/${clientId}`);
  await set(playerRef, {
    name: name.trim(),
    role,
    gameRole: null,
    votedFor: null,
    peerId: myPeerId || null
  });
  onDisconnect(playerRef).remove();
  hasJoined = true;
}

async function initCameraAndPeer(roomId) {
  if (mediaStarted) return;

  if (!window.Peer) {
    console.error("PeerJS wurde nicht geladen. Prüfe das <script>-Tag in index.html.");
    return;
  }

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });
  } catch (firstErr) {
    console.warn("Kamera mit audio: false fehlgeschlagen, versuche video: true:", firstErr);
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: true
      });
    } catch (secondErr) {
      console.error("Kamera wurde abgelehnt oder nicht gefunden:", secondErr);
      localStream = null;
    }
  }

  if (localStream) {
    mediaStarted = true;
  }

  if (!peerInstance) {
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
  } else if (localStream && latestRoomData?.players) {
    renderVideoGrid(Object.entries(latestRoomData.players));
  }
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

    const existingCall = activeCalls.get(remotePeerId);
    if (existingCall && existingCall.open === false) {
      activeCalls.delete(remotePeerId);
      remoteStreams.delete(remotePeerId);
    }

    const shouldInitiate = myPeerId < remotePeerId;
    if (shouldInitiate && !activeCalls.has(remotePeerId)) {
      const call = peerInstance.call(remotePeerId, localStream || undefined);
      if (call) {
        setupCallListeners(call);
      }
    }
  });
}

function syncRightColumn(playerEntries, amIStoryteller, isNightPhase) {
  if (!amIStoryteller || !nightOrderPanel || !togglePhaseBtn) {
    if (nightOrderPanel) nightOrderPanel.hidden = true;
    if (nightOrderList) {
      nightOrderList.hidden = true;
      nightOrderList.innerHTML = "";
    }
    appContainer?.classList.remove("has-night-order");
    return;
  }

  nightOrderPanel.hidden = false;
  appContainer?.classList.add("has-night-order");
  togglePhaseBtn.textContent = isNightPhase ? "Zum Tag wechseln" : "Zur Nacht wechseln";

  if (!nightOrderList) return;

  if (!isNightPhase) {
    nightOrderList.hidden = true;
    nightOrderList.innerHTML = "";
    return;
  }

  const playersById = new Map(playerEntries);
  const loverIds = getLoverIds(latestRoomData);
  const loverNames = loverIds
    .map((lid) => playersById.get(lid)?.name)
    .filter(Boolean);

  const playersByRole = new Map();
  playerEntries.forEach(([, player]) => {
    if (player.role === "storyteller" || !player.gameRole) return;
    if (!playersByRole.has(player.gameRole)) {
      playersByRole.set(player.gameRole, []);
    }
    playersByRole.get(player.gameRole).push(player.name);
  });

  if (loverIds.length === 2 && loverNames.length === 2) {
    playersByRole.set("Verliebte", loverNames);
  }

  const activeNightRoles = NIGHT_WAKE_ORDER.filter((roleName) => playersByRole.has(roleName));
  const awakeRole = latestRoomData?.awakeRole || null;

  nightOrderList.hidden = false;
  nightOrderList.innerHTML = "";

  if (activeNightRoles.length === 0) {
    const emptyHint = document.createElement("p");
    emptyHint.className = "hint-text";
    emptyHint.style.margin = "0";
    emptyHint.textContent = "Keine vergebenen Nachtrollen in dieser Runde.";
    nightOrderList.appendChild(emptyHint);
    return;
  }

  activeNightRoles.forEach((roleName) => {
    const isAwake = awakeRole === roleName;
    const names = playersByRole.get(roleName) || [];

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "night-role-btn" + (isAwake ? " is-awake" : "");

    const titleRow = document.createElement("div");
    titleRow.className = "night-role-title";

    const roleText = document.createElement("span");
    roleText.textContent = roleName;

    const statusBadge = document.createElement("span");
    statusBadge.className = "night-role-status";
    statusBadge.textContent = isAwake ? "Wach" : "Schläft";

    titleRow.appendChild(roleText);
    titleRow.appendChild(statusBadge);

    const playersDiv = document.createElement("div");
    playersDiv.className = "night-role-players";
    playersDiv.textContent = names.join(", ");

    btn.appendChild(titleRow);
    btn.appendChild(playersDiv);

    btn.addEventListener("click", async () => {
      if (!currentRoomId || !latestRoomData