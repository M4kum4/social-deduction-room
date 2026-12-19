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

// Bildpfade für Hexe, Werwolf-Opfer und Tod
const WITCH_ASSETS = {
  heal: "./Heilung.png",
  poison: "./GIft.png",
  skull: "./Skull.png",
  blood: "./Blut.png",
  graveButton: "./Grabstein_button.png",
  graveCorner: "./Grab_bild.png"
};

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

// Mehrfachauswahl zum Töten durch den Spielleiter (am Tag)
const selectedKillIds = new Set();

// Bestehende Video-Kacheln pro Spieler-ID merken, damit Transitions sauber laufen
const tileElementsById = new Map();

// Dynamisches Vote-Übersichts-Panel unter dem Nacht-Panel
let voteTallyPanelEl = null;
let voteTallyListEl = null;

// Dynamische Hexen-Steuerung im Nacht-Panel des Spielleiters
let witchControlsBoxEl = null;
let healPotionToggleBtn = null;
let poisonPotionToggleBtn = null;
let clearWolfTargetBtn = null;

// Fester Bestätigungs-Button links auf dem Bildschirm
let confirmDeathsBarEl = null;
let confirmDeathsBtnEl = null;

function ensureConfirmDeathsBar() {
  if (confirmDeathsBarEl) return;

  confirmDeathsBarEl = document.createElement("div");
  confirmDeathsBarEl.className = "confirm-deaths-bar";
  confirmDeathsBarEl.hidden = true;

  confirmDeathsBtnEl = document.createElement("button");
  confirmDeathsBtnEl.type = "button";
  confirmDeathsBtnEl.className = "btn btn-danger btn-small";
  confirmDeathsBtnEl.textContent = "Tod der Spieler bestätigen";

  confirmDeathsBtnEl.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData || selectedKillIds.size === 0) return;

    const updates = {};
    selectedKillIds.forEach((targetId) => {
      updates[`rooms/${currentRoomId}/players/${targetId}/isDead`] = true;
    });

    selectedKillIds.clear();
    syncConfirmDeathsBar(false);
    await update(ref(db), updates);
  });

  confirmDeathsBarEl.appendChild(confirmDeathsBtnEl);
  document.body.appendChild(confirmDeathsBarEl);
}

function syncConfirmDeathsBar(canShow) {
  ensureConfirmDeathsBar();
  if (!confirmDeathsBarEl) return;
  confirmDeathsBarEl.hidden = !(canShow && selectedKillIds.size > 0);
}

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

function ensureVoteTallyPanel() {
  if (voteTallyPanelEl && voteTallyListEl) return;
  if (!nightOrderPanel?.parentElement) return;

  const parent = nightOrderPanel.parentElement;
  let stack = parent.querySelector(":scope > .right-sidebar-stack");

  if (!stack) {
    stack = document.createElement("div");
    stack.className = "right-sidebar-stack";
    parent.insertBefore(stack, nightOrderPanel);
    stack.appendChild(nightOrderPanel);
  }

  voteTallyPanelEl = document.createElement("aside");
  voteTallyPanelEl.id = "vote-tally-panel";
  voteTallyPanelEl.className = "vote-tally-panel";
  voteTallyPanelEl.hidden = true;

  const titleEl = document.createElement("h3");
  titleEl.className = "vote-tally-title";
  titleEl.textContent = "Votes";

  voteTallyListEl = document.createElement("div");
  voteTallyListEl.className = "vote-tally-list";

  voteTallyPanelEl.appendChild(titleEl);
  voteTallyPanelEl.appendChild(voteTallyListEl);

  stack.appendChild(voteTallyPanelEl);
}

function syncVoteTallyPanel(playerEntries, amIStoryteller) {
  ensureVoteTallyPanel();
  if (!voteTallyPanelEl || !voteTallyListEl) return;

  if (!amIStoryteller) {
    voteTallyPanelEl.hidden = true;
    voteTallyListEl.innerHTML = "";
    appContainer?.classList.remove("has-vote-tally");
    return;
  }

  const playersById = new Map(playerEntries);
  const voteCounts = new Map();

  playerEntries.forEach(([, player]) => {
    if (player.role === "storyteller") return;
    const targetId = player.votedFor;
    if (!targetId) return;
    const targetPlayer = playersById.get(targetId);
    if (!targetPlayer || targetPlayer.role === "storyteller") return;
    voteCounts.set(targetId, (voteCounts.get(targetId) || 0) + 1);
  });

  const sortedVotes = Array.from(voteCounts.entries())
    .map(([targetId, count]) => ({
      id: targetId,
      name: playersById.get(targetId)?.name || targetId,
      count
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"));

  if (sortedVotes.length === 0) {
    voteTallyPanelEl.hidden = true;
    voteTallyListEl.innerHTML = "";
    appContainer?.classList.remove("has-vote-tally");
    return;
  }

  appContainer?.classList.add("has-vote-tally");
  voteTallyPanelEl.hidden = false;
  voteTallyListEl.innerHTML = "";

  sortedVotes.forEach(({ name, count }) => {
    const row = document.createElement("div");
    row.className = "vote-tally-item";
    row.textContent = `${count} : ${name}`;
    voteTallyListEl.appendChild(row);
  });
}

function ensureWitchControlsBox() {
  if (witchControlsBoxEl) return;
  if (!nightOrderPanel) return;

  witchControlsBoxEl = document.createElement("div");
  witchControlsBoxEl.className = "witch-controls-box";
  witchControlsBoxEl.hidden = true;

  const title = document.createElement("div");
  title.className = "witch-controls-title";
  title.textContent = "Hexe & Werwolf-Opfer";

  healPotionToggleBtn = document.createElement("button");
  healPotionToggleBtn.type = "button";
  healPotionToggleBtn.className = "witch-toggle-btn";
  healPotionToggleBtn.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData) return;
    const nextUsed = !Boolean(latestRoomData.witchHealUsed);
    await update(ref(db, `rooms/${currentRoomId}`), {
      witchHealUsed: nextUsed
    });
  });

  poisonPotionToggleBtn = document.createElement("button");
  poisonPotionToggleBtn.type = "button";
  poisonPotionToggleBtn.className = "witch-toggle-btn";
  poisonPotionToggleBtn.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData) return;
    const nextUsed = !Boolean(latestRoomData.witchPoisonUsed);
    await update(ref(db, `rooms/${currentRoomId}`), {
      witchPoisonUsed: nextUsed
    });
  });

  clearWolfTargetBtn = document.createElement("button");
  clearWolfTargetBtn.type = "button";
  clearWolfTargetBtn.className = "witch-toggle-btn";
  clearWolfTargetBtn.textContent = "Totenkopf entfernen";
  clearWolfTargetBtn.addEventListener("click", async () => {
    if (!currentRoomId) return;
    await update(ref(db, `rooms/${currentRoomId}`), {
      wolfTargetId: null
    });
  });

  witchControlsBoxEl.appendChild(title);
  witchControlsBoxEl.appendChild(healPotionToggleBtn);
  witchControlsBoxEl.appendChild(poisonPotionToggleBtn);
  witchControlsBoxEl.appendChild(clearWolfTargetBtn);

  nightOrderPanel.appendChild(witchControlsBoxEl);
}

function syncWitchControls(playerEntries, amIStoryteller, isNightPhase) {
  ensureWitchControlsBox();
  if (!witchControlsBoxEl) return;

  const hasWitchInGame = playerEntries.some(
    ([, p]) => p.role !== "storyteller" && p.gameRole === "Hexe"
  );

  if (!amIStoryteller || !isNightPhase || !hasWitchInGame) {
    witchControlsBoxEl.hidden = true;
    return;
  }

  witchControlsBoxEl.hidden = false;

  const healUsed = Boolean(latestRoomData?.witchHealUsed);
  const poisonUsed = Boolean(latestRoomData?.witchPoisonUsed);

  healPotionToggleBtn.classList.toggle("is-used", healUsed);
  healPotionToggleBtn.textContent = healUsed
    ? "Heiltrank: Verbraucht (Klicken zum Reset)"
    : "Heiltrank als verbraucht markieren";

  poisonPotionToggleBtn.classList.toggle("is-used", poisonUsed);
  poisonPotionToggleBtn.textContent = poisonUsed
    ? "Gifttrank: Verbraucht (Klicken zum Reset)"
    : "Gifttrank als verbraucht markieren";

  clearWolfTargetBtn.disabled = !latestRoomData?.wolfTargetId;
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
    isDead: false,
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
      if (!currentRoomId || !latestRoomData || latestRoomData.phase !== "night") return;
      const nextAwakeRole = latestRoomData.awakeRole === roleName ? null : roleName;
      const updates = {
        awakeRole: nextAwakeRole
      };
      if (roleName === "Verliebte" && nextAwakeRole === "Verliebte") {
        updates.loversRevealed = true;
      }
      await update(ref(db, `rooms/${currentRoomId}`), updates);
    });

    nightOrderList.appendChild(btn);
  });
}

function createPlayerTile(id, player, isSelf, isStoryteller) {
  const tile = document.createElement("div");
  tile.className =
    "video-tile" +
    (isSelf ? " is-local" : "") +
    (isStoryteller ? " is-storyteller is-storyteller-tile" : "");

  const voteColumn = document.createElement("div");
  voteColumn.className = "vote-column";
  voteColumn.hidden = true;

  const voteCheckBtn = document.createElement("button");
  voteCheckBtn.type = "button";
  voteCheckBtn.className = "vote-check-btn";
  voteCheckBtn.setAttribute("aria-label", `${player.name} wählen`);
  voteCheckBtn.textContent = "";

  voteCheckBtn.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData) return;
    const me = latestRoomData.players?.[clientId];
    if (!me || me.role === "storyteller") return;

    const targetPlayer = latestRoomData.players?.[id];
    if (!targetPlayer || targetPlayer.role === "storyteller") return;

    const nextVotedFor = me.votedFor === id ? null : id;
    await update(ref(db, `rooms/${currentRoomId}/players/${clientId}`), {
      votedFor: nextVotedFor
    });
  });

  const loveHeartBtn = document.createElement("button");
  loveHeartBtn.type = "button";
  loveHeartBtn.className = "love-heart-btn";
  loveHeartBtn.setAttribute("aria-label", `${player.name} ein Herz geben`);
  loveHeartBtn.textContent = "♥";
  loveHeartBtn.hidden = true;
  loveHeartBtn.style.display = "none";

  loveHeartBtn.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData) return;
    const me = latestRoomData.players?.[clientId];
    const isNight = latestRoomData.phase === "night";
    const isAmorSelfAndAwake =
      isNight &&
      me?.role !== "storyteller" &&
      me?.gameRole === "Amor" &&
      latestRoomData.awakeRole === "Amor";
    const isLocked = Boolean(latestRoomData.loversLocked) || !isNight;

    if (!isAmorSelfAndAwake || isLocked) return;

    const targetPlayer = latestRoomData.players?.[id];
    if (!targetPlayer || targetPlayer.role === "storyteller") return;

    const currentLovers = getLoverIds(latestRoomData);
    const alreadyLoved = currentLovers.includes(id);

    let nextLovers;
    if (alreadyLoved) {
      nextLovers = currentLovers.filter((lid) => lid !== id);
    } else {
      if (currentLovers.length >= 2) return;
      nextLovers = [...currentLovers, id];
    }

    await update(ref(db, `rooms/${currentRoomId}`), {
      lovers: nextLovers.length > 0 ? nextLovers : null
    });
  });

  const killGraveBtn = document.createElement("button");
  killGraveBtn.type = "button";
  killGraveBtn.className = "kill-grave-btn";
  killGraveBtn.setAttribute("aria-label", `${player.name} zum Töten auswählen`);
  killGraveBtn.title = "Spieler zum Töten auswählen";
  killGraveBtn.hidden = true;

  const killGraveImg = document.createElement("img");
  killGraveImg.className = "kill-grave-btn-img";
  killGraveImg.src = WITCH_ASSETS.graveButton;
  killGraveImg.alt = "Grabstein";
  killGraveBtn.appendChild(killGraveImg);

  killGraveBtn.addEventListener("click", () => {
    if (!currentRoomId || !latestRoomData) return;
    const me = latestRoomData.players?.[clientId];
    const isDay = latestRoomData.phase !== "night";
    const roundStarted = Boolean(latestRoomData.roundStarted);
    const targetPlayer = latestRoomData.players?.[id];
    if (
      me?.role !== "storyteller" ||
      !isDay ||
      !roundStarted ||
      isStoryteller ||
      targetPlayer?.isDead
    ) {
      return;
    }

    if (selectedKillIds.has(id)) {
      selectedKillIds.delete(id);
    } else {
      selectedKillIds.add(id);
    }

    renderVideoGrid(Object.entries(latestRoomData?.players || {}));
  });

  voteColumn.appendChild(voteCheckBtn);
  voteColumn.appendChild(loveHeartBtn);
  voteColumn.appendChild(killGraveBtn);

  const mediaColumn = document.createElement("div");
  mediaColumn.className = "tile-media-column";

  const videoEl = document.createElement("video");
  videoEl.autoplay = true;
  videoEl.playsInline = true;
  videoEl.muted = true;

  const nightCover = document.createElement("div");
  nightCover.className = "night-cam-cover";

  const loverBadge = document.createElement("div");
  loverBadge.className = "lover-heart-badge";
  loverBadge.hidden = true;
  loverBadge.textContent = "♥";

  const voteBadge = document.createElement("div");
  voteBadge.className = "cam-vote-badge";
  voteBadge.hidden = true;

  const witchPotionsOverlay = document.createElement("div");
  witchPotionsOverlay.className = "witch-potions-overlay";
  witchPotionsOverlay.hidden = true;

  const healPotionImg = document.createElement("img");
  healPotionImg.className = "witch-potion-img";
  healPotionImg.src = WITCH_ASSETS.heal;
  healPotionImg.alt = "Heiltrank";

  const poisonPotionImg = document.createElement("img");
  poisonPotionImg.className = "witch-potion-img";
  poisonPotionImg.src = WITCH_ASSETS.poison;
  poisonPotionImg.alt = "Gifttrank";

  witchPotionsOverlay.appendChild(healPotionImg);
  witchPotionsOverlay.appendChild(poisonPotionImg);

  const wolfSkullImg = document.createElement("img");
  wolfSkullImg.className = "wolf-target-skull";
  wolfSkullImg.src = WITCH_ASSETS.skull;
  wolfSkullImg.alt = "Opfer der Werwölfe";
  wolfSkullImg.hidden = true;

  const deathBloodOverlay = document.createElement("div");
  deathBloodOverlay.className = "death-blood-overlay";
  deathBloodOverlay.hidden = true;

  const deathBloodImg = document.createElement("img");
  deathBloodImg.className = "death-blood-img";
  deathBloodImg.src = WITCH_ASSETS.blood;
  deathBloodImg.alt = "Blutverlauf";

  deathBloodOverlay.appendChild(deathBloodImg);

  const deathGraveCornerImg = document.createElement("img");
  deathGraveCornerImg.className = "death-grave-corner";
  deathGraveCornerImg.src = WITCH_ASSETS.graveCorner;
  deathGraveCornerImg.alt = "Grab";
  deathGraveCornerImg.hidden = true;

  const labelRow = document.createElement("div");
  labelRow.className = "video-label";

  const nameStrong = document.createElement("strong");
  nameStrong.textContent = player.name + (isSelf ? " (Du)" : "");

  const roleSpan = document.createElement("span");
  roleSpan.className = "role-pill " + (isStoryteller ? "role-storyteller" : "role-player");
  roleSpan.textContent = isStoryteller ? "Spielleiter / Erzähler" : "Spieler";

  labelRow.appendChild(nameStrong);
  labelRow.appendChild(roleSpan);

  const roleBtn = document.createElement("button");
  roleBtn.type = "button";
  roleBtn.className = "secret-role-btn";
  roleBtn.hidden = true;

  const infoPanel = document.createElement("div");
  infoPanel.className = "role-info-panel";
  infoPanel.hidden = true;

  roleBtn.addEventListener("click", () => {
    const currentRole = tile.dataset.gameRole;
    const canClick = tile.dataset.canSeeRole === "true";
    if (!canClick || !currentRole) return;

    const alreadyOpen = openRoleInfoIds.has(id);
    openRoleInfoIds.clear();
    if (!alreadyOpen) {
      openRoleInfoIds.add(id);
    }

    renderVideoGrid(Object.entries(latestRoomData?.players || {}));
  });

  mediaColumn.addEventListener("click", async () => {
    if (!currentRoomId || !latestRoomData) return;
    const me = latestRoomData.players?.[clientId];
    const isNight = latestRoomData.phase === "night";
    const canPickWolfTarget =
      isNight &&
      me?.role === "storyteller" &&
      latestRoomData.awakeRole === "Werwolf" &&
      !isStoryteller;

    if (!canPickWolfTarget) return;

    const nextTargetId = latestRoomData.wolfTargetId === id ? null : id;
    await update(ref(db, `rooms/${currentRoomId}`), {
      wolfTargetId: nextTargetId
    });
  });

  mediaColumn.appendChild(videoEl);
  mediaColumn.appendChild(nightCover);
  mediaColumn.appendChild(loverBadge);
  mediaColumn.appendChild(voteBadge);
  mediaColumn.appendChild(witchPotionsOverlay);
  mediaColumn.appendChild(wolfSkullImg);
  mediaColumn.appendChild(deathBloodOverlay);
  mediaColumn.appendChild(deathGraveCornerImg);
  mediaColumn.appendChild(labelRow);
  mediaColumn.appendChild(roleBtn);
  mediaColumn.appendChild(infoPanel);

  tile.appendChild(voteColumn);
  tile.appendChild(mediaColumn);

  return {
    tile,
    voteColumn,
    voteCheckBtn,
    loveHeartBtn,
    killGraveBtn,
    videoEl,
    nightCover,
    loverBadge,
    voteBadge,
    witchPotionsOverlay,
    healPotionImg,
    poisonPotionImg,
    wolfSkullImg,
    deathBloodOverlay,
    deathGraveCornerImg,
    nameStrong,
    roleSpan,
    roleBtn,
    infoPanel
  };
}

function renderVideoGrid(playerEntries) {
  gameParticipantsPreview.className = "video-grid";

  const playersObj = latestRoomData?.players || {};
  const me = playersObj[clientId];
  const amIStoryteller = me?.role === "storyteller";
  const amIActivePlayer = Boolean(me && !amIStoryteller);
  const votesRevealed = Boolean(latestRoomData?.votesRevealed);
  const isNightPhase = latestRoomData?.phase === "night";
  const roundStarted = Boolean(latestRoomData?.roundStarted);
  const awakeRole = isNightPhase ? (latestRoomData?.awakeRole || null) : null;
  const isMyRoleAwake =
    isNightPhase &&
    !amIStoryteller &&
    Boolean(me?.gameRole) &&
    awakeRole === me.gameRole;

  const loverIds = getLoverIds(latestRoomData);
  const areLoversLocked = Boolean(latestRoomData?.loversLocked) || !isNightPhase;
  const areLoversRevealedToLovers = Boolean(latestRoomData?.loversRevealed);
  const amIAmor = !amIStoryteller && me?.gameRole === "Amor";
  const amIWitch = !amIStoryteller && me?.gameRole === "Hexe";
  const amILover = loverIds.includes(clientId);

  const healUsed = Boolean(latestRoomData?.witchHealUsed);
  const poisonUsed = Boolean(latestRoomData?.witchPoisonUsed);
  const wolfTargetId = latestRoomData?.wolfTargetId || null;

  const canShowAmorHeartButton =
    amIAmor &&
    isNightPhase &&
    awakeRole === "Amor" &&
    !areLoversLocked;

  const canShowGraveControls = amIStoryteller && !isNightPhase && roundStarted;
  if (!canShowGraveControls) {
    selectedKillIds.clear();
  }
  syncConfirmDeathsBar(canShowGraveControls);

  const activeIds = new Set(playerEntries.map(([id]) => id));

  for (const [existingId, entry] of tileElementsById.entries()) {
    if (!activeIds.has(existingId)) {
      entry.tile.remove();
      tileElementsById.delete(existingId);
    }
  }

  playerEntries.forEach(([id, player]) => {
    const isSelf = id === clientId;
    const isStoryteller = player.role === "storyteller";
    const isDead = Boolean(!isStoryteller && player.isDead);
    const isThisLover = loverIds.includes(id);
    const isThisWitch = !isStoryteller && player.gameRole === "Hexe";
    const isThisPlayerAwake =
      isNightPhase &&
      !isStoryteller &&
      ((Boolean(awakeRole) && player.gameRole === awakeRole) ||
        (awakeRole === "Verliebte" && isThisLover));

    let entry = tileElementsById.get(id);
    if (!entry) {
      entry = createPlayerTile(id, player, isSelf, isStoryteller);
      tileElementsById.set(id, entry);
      gameParticipantsPreview.appendChild(entry.tile);
    }

    const {
      tile,
      voteColumn,
      voteCheckBtn,
      loveHeartBtn,
      killGraveBtn,
      videoEl,
      nightCover,
      loverBadge,
      voteBadge,
      witchPotionsOverlay,
      healPotionImg,
      poisonPotionImg,
      wolfSkullImg,
      deathBloodOverlay,
      deathGraveCornerImg,
      nameStrong,
      roleSpan,
      roleBtn,
      infoPanel
    } = entry;

    const canPickWolfTarget =
      isNightPhase &&
      amIStoryteller &&
      awakeRole === "Werwolf" &&
      !isStoryteller;

    tile.className =
      "video-tile" +
      (isSelf ? " is-local" : "") +
      (isStoryteller ? " is-storyteller is-storyteller-tile" : "") +
      (isDead ? " is-dead" : "") +
      (canPickWolfTarget ? " is-wolf-pickable" : "");

    const canShowVoteBtn = !isStoryteller && amIActivePlayer;
    const canShowHeartBtn = !isStoryteller && canShowAmorHeartButton;
    const canShowGraveBtn = !isStoryteller && canShowGraveControls;

    if (canShowVoteBtn) {
      const isChecked = me?.votedFor === id;
      voteCheckBtn.hidden = false;
      voteCheckBtn.classList.toggle("is-checked", isChecked);
      voteCheckBtn.setAttribute("aria-pressed", String(isChecked));
      voteCheckBtn.textContent = isChecked ? "✓" : "";
    } else {
      voteCheckBtn.hidden = true;
      voteCheckBtn.classList.remove("is-checked");
      voteCheckBtn.setAttribute("aria-pressed", "false");
      voteCheckBtn.textContent = "";
    }

    if (canShowHeartBtn) {
      const isLoved = loverIds.includes(id);
      loveHeartBtn.hidden = false;
      loveHeartBtn.style.display = "";
      loveHeartBtn.classList.toggle("is-loved", isLoved);
      loveHeartBtn.setAttribute("aria-pressed", String(isLoved));
      loveHeartBtn.disabled = !isLoved && loverIds.length >= 2;
    } else {
      loveHeartBtn.hidden = true;
      loveHeartBtn.style.display = "none";
      loveHeartBtn.classList.remove("is-loved");
      loveHeartBtn.setAttribute("aria-pressed", "false");
      loveHeartBtn.disabled = false;
    }

    if (canShowGraveBtn) {
      const isSelectedForKill = selectedKillIds.has(id);
      killGraveBtn.hidden = false;
      killGraveBtn.disabled = isDead;
      killGraveBtn.classList.toggle("is-selected", isSelectedForKill);
      killGraveBtn.setAttribute("aria-pressed", String(isSelectedForKill));
    } else {
      killGraveBtn.hidden = true;
      killGraveBtn.disabled = false;
      killGraveBtn.classList.remove("is-selected");
      killGraveBtn.setAttribute("aria-pressed", "false");
    }

    voteColumn.hidden = !(canShowVoteBtn || canShowHeartBtn || canShowGraveBtn);

    deathBloodOverlay.hidden = !isDead;
    deathGraveCornerImg.hidden = !isDead;

    const canSeeThisHeart = Boolean(
      isThisLover &&
        (amIStoryteller || amIAmor || (amILover && areLoversRevealedToLovers))
    );
    loverBadge.hidden = !canSeeThisHeart;

    const canSeeWitchPotions = Boolean(
      isThisWitch &&
        roundStarted &&
        (amIStoryteller || amIWitch)
    );
    witchPotionsOverlay.hidden = !canSeeWitchPotions;
    if (canSeeWitchPotions) {
      healPotionImg.hidden = healUsed;
      poisonPotionImg.hidden = poisonUsed;
    }

    const isWolfTarget = Boolean(wolfTargetId && wolfTargetId === id);
    const canSeeSkull = Boolean(
      isWolfTarget &&
        isNightPhase &&
        (amIStoryteller || (amIWitch && awakeRole === "Hexe"))
    );
    wolfSkullImg.hidden = !canSeeSkull;

    const streamToAttach = isSelf
      ? localStream
      : (player.peerId ? remoteStreams.get(player.peerId) : null);

    if (streamToAttach && videoEl.srcObject !== streamToAttach) {
      videoEl.srcObject = streamToAttach;
      videoEl.addEventListener(
        "loadedmetadata",
        () => {
          videoEl.play().catch(() => {});
        },
        { once: true }
      );
      videoEl.play().catch(() => {});
    } else if (!streamToAttach && videoEl.srcObject) {
      videoEl.srcObject = null;
    }

    const votedTargetId = !isStoryteller ? player.votedFor : null;
    const votedTarget = votedTargetId ? playersObj[votedTargetId] : null;
    const canSeeNightAwakeVote = isNightPhase && isMyRoleAwake && isThisPlayerAwake;
    const canSeeThisVote = Boolean(
      votedTarget && (votesRevealed || amIStoryteller || isSelf || canSeeNightAwakeVote)
    );

    if (canSeeThisVote) {
      voteBadge.hidden = false;
      voteBadge.textContent = votedTarget.name;
    } else {
      voteBadge.hidden = true;
      voteBadge.textContent = "";
    }

    nameStrong.textContent = player.name + (isSelf ? " (Du)" : "") + (isDead ? " ✝" : "");
    roleSpan.className = "role-pill " + (isStoryteller ? "role-storyteller" : "role-player");
    roleSpan.textContent = isStoryteller ? "Spielleiter / Erzähler" : "Spieler";

    tile.classList.remove("is-night-black", "is-night-dimmed");
    if (!isStoryteller) {
      nightCover.textContent = isSelf ? "Du schläfst" : "Schläft";
      if (isNightPhase && !isDead) {
        if (amIStoryteller) {
          if (!isThisPlayerAwake) {
            tile.classList.add("is-night-dimmed");
          }
        } else if (awakeRole === "Verliebte" && amILover) {
          if (!isThisLover) {
            tile.classList.add("is-night-dimmed");
          }
        } else if (isMyRoleAwake) {
          if (!isSelf && !isThisPlayerAwake) {
            tile.classList.add("is-night-dimmed");
          }
        } else {
          tile.classList.add("is-night-black");
        }
      }
    } else {
      nightCover.textContent = "";
    }

    const canSeeGameRole = Boolean(!isStoryteller && player.gameRole && (amIStoryteller || isSelf));
    tile.dataset.gameRole = player.gameRole || "";
    tile.dataset.canSeeRole = String(canSeeGameRole);

    if (canSeeGameRole) {
      const isWolf = player.gameRole === "Werwolf";
      const isOpen = openRoleInfoIds.has(id);

      roleBtn.hidden = false;
      roleBtn.className = "secret-role-btn" + (isWolf ? " is-wolf" : "");
      roleBtn.setAttribute("aria-expanded", String(isOpen));
      roleBtn.textContent = `Rolle: ${player.gameRole} ${isOpen ? "▲" : "▼"}`;

      infoPanel.hidden = false;
      infoPanel.className = "role-info-panel" + (isOpen ? " is-open" : "");
      infoPanel.textContent =
        ROLE_DESCRIPTIONS[player.gameRole] ||
        "Für diese Rolle ist aktuell keine Beschreibung hinterlegt.";
    } else {
      roleBtn.hidden = true;
      infoPanel.hidden = true;
      infoPanel.classList.remove("is-open");
    }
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
    const displayRoomName = data.roomName || roomId;
    const playersObj = data.players || {};
    const playerEntries = Object.entries(playersObj);
    const isAlreadyInRoom = hasJoined || Boolean(playersObj[clientId]);
    const isNightPhase = data.phase === "night";
    const votesRevealed = Boolean(data.votesRevealed);

    const storytellers = playerEntries.filter(([, p]) => p.role === "storyteller");
    const hasExactlyOneStoryteller = storytellers.length === 1;

    if (data.status === "live") {
      showView(gameView);
      gameModeBadge.textContent = gameLabel;
      gameRoomCodeEl.textContent = displayRoomName;

      if (liveJoinBox) {
        liveJoinBox.hidden = isAlreadyInRoom;
      }

      const me = playersObj[clientId];
      const amIStoryteller = me?.role === "storyteller";
      const loverIds = getLoverIds(data);
      const amILover = loverIds.includes(clientId);

      storytellerToolbar.hidden = !amIStoryteller;
      if (!amIStoryteller) {
        rolePickerDrawer.hidden = true;
      } else {
        const isRoundActive = Boolean(data.roundStarted);
        endRoundBtn.disabled = !isRoundActive;
        openRolesBtn.disabled = isRoundActive;
        if (isRoundActive) {
          dealRolesStartBtn.disabled = true;
        }
        if (revealVotesBtn) {
          revealVotesBtn.textContent = votesRevealed
            ? "Votes zurücksetzen"
            : "Votes zeigen";
        }
      }

      if (!data.roundStarted) {
        openRoleInfoIds.clear();
      }

      if (!isAlreadyInRoom) {
        gameStatusBanner.textContent =
          "Gib oben deinen Namen ein, um dem laufenden Raum als Spieler beizutreten.";
      } else if (isNightPhase) {
        if (amIStoryteller) {
          if (data.awakeRole === "Werwolf") {
            gameStatusBanner.textContent =
              "Nachtphase: Werwölfe sind wach – klicke auf eine Spieler-Kamera, um das Opfer mit einem Totenkopf zu markieren.";
          } else {
            gameStatusBanner.textContent = data.awakeRole
              ? `Nachtphase: ${data.awakeRole} ist gerade wach.`
              : "Nachtphase.";
          }
        } else if (data.awakeRole === "Verliebte" && amILover) {
          gameStatusBanner.textContent =
            "Nachtphase: Du bist wach – du siehst nun, wer die Verliebten sind!";
        } else if (me?.gameRole && data.awakeRole === me.gameRole) {
          if (me.gameRole === "Amor" && !data.loversLocked) {
            gameStatusBanner.textContent =
              "Nachtphase: Du bist Amor – wähle bis zu 2 Spieler (auch dich selbst) mit ♥.";
          } else if (me.gameRole === "Hexe") {
            gameStatusBanner.textContent =
              "Nachtphase: Du bist die Hexe – du siehst das markierte Opfer der Werwölfe.";
          } else {
            gameStatusBanner.textContent = `Nachtphase: Deine Rolle (${me.gameRole}) ist wach.`;
          }
        } else {
          gameStatusBanner.textContent = "Nachtphase: Du schläfst.";
        }
      } else if (votesRevealed) {
        gameStatusBanner.textContent =
          "Alle Votes sind jetzt aufgedeckt und in den Kameras sichtbar!";
      } else if (data.roundStarted) {
        gameStatusBanner.textContent =
          "Die Rollen sind verteilt! Klicke auf deine Rolle unter der Kamera, um ihre Fähigkeit zu lesen.";
      } else if (amIStoryteller) {
        gameStatusBanner.textContent = selectedRolePool
          ? "Rollen sind bereit. Klicke oben rechts auf „Spiel Starten“, um sie auszuteilen."
          : "Klicke oben rechts auf „Rolle Auswählen“, um die Rollen für diese Runde festzulegen.";
      } else {
        gameStatusBanner.textContent =
          "Warte darauf, dass der Spielleiter die Rollen auswählt und das Spiel startet ...";
      }

      if (!rolePickerDrawer.hidden) {
        updateDrawerPreview();
      }

      if (isAlreadyInRoom) {
        initCameraAndPeer(roomId);
      }
      syncPeerConnections(playerEntries);
      syncRightColumn(playerEntries, amIStoryteller, isNightPhase);
      syncWitchControls(playerEntries, amIStoryteller, isNightPhase);
      syncVoteTallyPanel(playerEntries, amIStoryteller);
      renderVideoGrid(playerEntries);
      return;
    }

    selectedKillIds.clear();
    syncConfirmDeathsBar(false);
    syncRightColumn([], false, false);
    syncWitchControls([], false, false);
    syncVoteTallyPanel([], false);
    if (liveJoinBox) {
      liveJoinBox.hidden = true;
    }
    storytellerToolbar.hidden = true;
    rolePickerDrawer.hidden = true;

    showView(lobbyView);
    lobbyGameBadge.textContent = gameLabel;
    lobbyRoomCode.textContent = displayRoomName;

    joinBox.hidden = isAlreadyInRoom;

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

// Event: Spielleiter deckt alle Votes auf oder setzt sie wieder zurück
revealVotesBtn?.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData) return;

  const isCurrentlyRevealed = Boolean(latestRoomData.votesRevealed);
  if (!isCurrentlyRevealed) {
    await update(ref(db, `rooms/${currentRoomId}`), {
      votesRevealed: true
    });
  } else {
    const playersObj = latestRoomData.players || {};
    const updates = {
      [`rooms/${currentRoomId}/votesRevealed`]: false
    };
    Object.keys(playersObj).forEach((playerId) => {
      updates[`rooms/${currentRoomId}/players/${playerId}/votedFor`] = null;
    });
    await update(ref(db), updates);
  }
});

// Event: Spielleiter wechselt zwischen Tag und Nacht
togglePhaseBtn?.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData) return;

  selectedKillIds.clear();
  syncConfirmDeathsBar(false);

  const wasNight = latestRoomData.phase === "night";
  const nextPhase = wasNight ? "day" : "night";
  const updates = {
    phase: nextPhase,
    awakeRole: null,
    wolfTargetId: null
  };

  if (wasNight && getLoverIds(latestRoomData).length > 0) {
    updates.loversLocked = true;
  }

  await update(ref(db, `rooms/${currentRoomId}`), updates);
});

// Event: Rollen-Auswahlfenster öffnen / schließen
openRolesBtn.addEventListener("click", () => {
  updateDrawerPreview();
  rolePickerDrawer.hidden = false;
});

closeRolesBtn.addEventListener("click", () => {
  rolePickerDrawer.hidden = true;
});

werewolfCountInput.addEventListener("input", updateDrawerPreview);
villagerCountInput.addEventListener("input", updateDrawerPreview);
document.querySelectorAll('input[name="special-role"]').forEach((checkbox) => {
  checkbox.addEventListener("change", updateDrawerPreview);
});

// Event: Rollenauswahl bestätigen -> schaltet "Spiel Starten" frei
confirmRolesBtn.addEventListener("click", () => {
  const result = buildRolePoolFromInputs();
  if (result.error) {
    drawerErrorText.textContent = result.error;
    drawerErrorText.hidden = false;
    return;
  }

  selectedRolePool = result.pool;
  rolePickerDrawer.hidden = true;
  dealRolesStartBtn.disabled = false;
  gameStatusBanner.textContent =
    "Rollen sind bereit! Klicke oben rechts auf „Spiel Starten“, um sie zufällig zu verteilen.";
});

// Event: Spielleiter startet die Werwolf-Runde und verteilt die Rollen zufällig
dealRolesStartBtn.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData || !selectedRolePool) return;

  const activePlayers = getActivePlayersWithoutStoryteller();
  if (activePlayers.length !== selectedRolePool.length) {
    gameStatusBanner.textContent =
      "Die Spieleranzahl hat sich geändert – bitte öffne „Rolle Auswählen“ noch einmal kurz.";
    dealRolesStartBtn.disabled = true;
    return;
  }

  selectedKillIds.clear();
  syncConfirmDeathsBar(false);

  const shuffledRoles = shuffleArray(selectedRolePool);
  const updates = {
    [`rooms/${currentRoomId}/roundStarted`]: true,
    [`rooms/${currentRoomId}/awakeRole`]: null,
    [`rooms/${currentRoomId}/votesRevealed`]: false,
    [`rooms/${currentRoomId}/lovers`]: null,
    [`rooms/${currentRoomId}/loversLocked`]: false,
    [`rooms/${currentRoomId}/loversRevealed`]: false,
    [`rooms/${currentRoomId}/wolfTargetId`]: null,
    [`rooms/${currentRoomId}/witchHealUsed`]: false,
    [`rooms/${currentRoomId}/witchPoisonUsed`]: false
  };

  activePlayers.forEach(([playerId], index) => {
    updates[`rooms/${currentRoomId}/players/${playerId}/gameRole`] = shuffledRoles[index];
    updates[`rooms/${currentRoomId}/players/${playerId}/votedFor`] = null;
    updates[`rooms/${currentRoomId}/players/${playerId}/isDead`] = false;
  });

  dealRolesStartBtn.disabled = true;
  await update(ref(db), updates);
});

// Event: Spielleiter beendet die Runde und entfernt alle vergebenen Rollen, Votes, Herzen, Tode & Hexen-Status
endRoundBtn.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData) return;

  selectedKillIds.clear();
  syncConfirmDeathsBar(false);

  const playersObj = latestRoomData.players || {};
  const updates = {
    [`rooms/${currentRoomId}/roundStarted`]: false,
    [`rooms/${currentRoomId}/phase`]: "day",
    [`rooms/${currentRoomId}/awakeRole`]: null,
    [`rooms/${currentRoomId}/votesRevealed`]: false,
    [`rooms/${currentRoomId}/lovers`]: null,
    [`rooms/${currentRoomId}/loversLocked`]: false,
    [`rooms/${currentRoomId}/loversRevealed`]: false,
    [`rooms/${currentRoomId}/wolfTargetId`]: null,
    [`rooms/${currentRoomId}/witchHealUsed`]: false,
    [`rooms/${currentRoomId}/witchPoisonUsed`]: false
  };

  Object.keys(playersObj).forEach((playerId) => {
    updates[`rooms/${currentRoomId}/players/${playerId}/gameRole`] = null;
    updates[`rooms/${currentRoomId}/players/${playerId}/votedFor`] = null;
    updates[`rooms/${currentRoomId}/players/${playerId}/isDead`] = false;
  });

  selectedRolePool = null;
  openRoleInfoIds.clear();
  endRoundBtn.disabled = true;
  dealRolesStartBtn.disabled = true;
  openRolesBtn.disabled = false;

  await update(ref(db), updates);
});

// Event: Spieler im laufenden Spiel erneut einladen (Link kopieren)
inviteGameBtn?.addEventListener("click", async () => {
  await copyInviteLink(gameInviteFeedback);
});

// Event: Raum erstellen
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
    const customRoomName = roomNameInput?.value.trim() || "";
    const newRoomId = buildRoomIdFromInput(customRoomName);

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("room", newRoomId);
    window.history.replaceState({}, "", newUrl.toString());

    isHost = true;

    await set(ref(db, `rooms/${newRoomId}`), {
      game: selectedGame,
      roomName: customRoomName || newRoomId,
      status: "lobby",
      roundStarted: false,
      phase: "day",
      awakeRole: null,
      votesRevealed: false,
      lovers: null,
      loversLocked: false,
      loversRevealed: false,
      wolfTargetId: null,
      witchHealUsed: false,
      witchPoisonUsed: false,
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

// Event: Einladungslink in Lobby kopieren
copyLinkBtn.addEventListener("click", async () => {
  await copyInviteLink(copyFeedback);
});

// Event: Freund tritt in der Lobby über Link bei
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

// Event: Freund tritt einem bereits laufenden Raum über Link bei
liveJoinRoomBtn?.addEventListener("click", async () => {
  if (!currentRoomId) return;
  const guestName = liveGuestNameInput?.value.trim() || "";
  if (!guestName) {
    if (liveJoinError) {
      liveJoinError.textContent = "Bitte gib einen Namen ein.";
      liveJoinError.hidden = false;
    }
    return;
  }

  if (liveJoinError) {
    liveJoinError.hidden = true;
  }
  liveJoinRoomBtn.disabled = true;
  try {
    await registerPlayerInRoom(currentRoomId, guestName, "player");
    await initCameraAndPeer(currentRoomId);
  } finally {
    liveJoinRoomBtn.disabled = false;
  }
});

// Event: Lobby -> Live-Ansicht wechseln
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