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
const gameStatusBanner = document.getElementById("game-status-banner");

// Rechte Aufwach-Spalte für den Spielleiter
const nightOrderPanel = document.getElementById("night-order-panel");
const nightOrderList = document.getElementById("night-order-list");

// Spielleiter-Toolbar & Rollen-Drawer
const storytellerToolbar = document.getElementById("storyteller-toolbar");
const togglePhaseBtn = document.getElementById("toggle-phase-btn");
const openRolesBtn = document.getElementById("open-roles-btn");
const dealRolesStartBtn = document.getElementById("deal-roles-start-btn");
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

function syncLocalCameraEnabled(shouldCameraBeOn) {
  if (!localStream) return;
  localStream.getVideoTracks().forEach((track) => {
    track.enabled = Boolean(shouldCameraBeOn);
  });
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
    // Zuerst Kamera ohne Mikrofon anfordern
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

function renderNightOrderColumn(playerEntries, amIStoryteller) {
  if (!amIStoryteller) {
    nightOrderPanel.hidden = true;
    appContainer?.classList.remove("has-night-order");
    return;
  }

  nightOrderPanel.hidden = false;
  appContainer?.classList.add("has-night-order");
  nightOrderList.innerHTML = "";

  const isNightPhase = latestRoomData?.phase === "night";
  const awakeRole = latestRoomData?.awakeRole || null;

  // Spieler nach ihrer zugeteilten Spielrolle gruppieren
  const playersByRole = new Map();
  playerEntries.forEach(([, player]) => {
    if (player.role === "storyteller" || !player.gameRole) return;
    if (!playersByRole.has(player.gameRole)) {
      playersByRole.set(player.gameRole, []);
    }
    playersByRole.get(player.gameRole).push(player.name);
  });

  // Rollen in Aufwachreihenfolge von oben nach unten aufbauen (nur Rollen mit aktiven Spielern)
  const orderedRoles = NIGHT_WAKE_ORDER.filter((roleName) => playersByRole.has(roleName));

  if (orderedRoles.length === 0) {
    const emptyMsg = document.createElement("p");
    emptyMsg.className = "hint-text night-order-hint";
    emptyMsg.textContent =
      "Noch keine aktiven Nachtrollen verteilt. Starte eine Runde, um die Rollen hier zu sehen.";
    nightOrderList.appendChild(emptyMsg);
    return;
  }

  orderedRoles.forEach((roleName) => {
    const isAwake = isNightPhase && awakeRole === roleName;
    const names = playersByRole.get(roleName) || [];

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "night-role-btn" + (isAwake ? " is-awake" : "");

    const titleRow = document.createElement("div");
    titleRow.className = "night-role-title";

    const roleLabel = document.createElement("span");
    roleLabel.textContent = roleName;

    const statusBadge = document.createElement("span");
    statusBadge.className = "night-role-status";
    statusBadge.textContent = isAwake ? "Wach" : "Schläft";

    titleRow.appendChild(roleLabel);
    titleRow.appendChild(statusBadge);

    const namesDiv = document.createElement("div");
    namesDiv.className = "night-role-players";
    namesDiv.textContent = names.join(", ");

    btn.appendChild(titleRow);
    btn.appendChild(namesDiv);

    btn.addEventListener("click", async () => {
      if (!currentRoomId || !latestRoomData) return;

      const currentlyAwake = latestRoomData.phase === "night" && latestRoomData.awakeRole === roleName;
      const nextAwakeRole = currentlyAwake ? null : roleName;

      await update(ref(db, `rooms/${currentRoomId}`), {
        phase: "night",
        awakeRole: nextAwakeRole
      });
    });

    nightOrderList.appendChild(btn);
  });
}

function renderVideoGrid(playerEntries) {
  gameParticipantsPreview.innerHTML = "";
  gameParticipantsPreview.className = "video-grid";

  const me = latestRoomData?.players?.[clientId];
  const amIStoryteller = me?.role === "storyteller";
  const isNightPhase = latestRoomData?.phase === "night";
  const awakeRole = latestRoomData?.awakeRole || null;

  const isMyRoleAwake =
    isNightPhase &&
    !amIStoryteller &&
    Boolean(me?.gameRole) &&
    awakeRole === me.gameRole;

  // Spielleiter hat immer Kamera an; tagsüber alle an; nachts nur wenn eigene Rolle wach ist
  const shouldKeepLocalCameraOn = amIStoryteller || !isNightPhase || isMyRoleAwake;
  syncLocalCameraEnabled(shouldKeepLocalCameraOn);

  playerEntries.forEach(([id, player]) => {
    const isSelf = id === clientId;
    const isStoryteller = player.role === "storyteller";
    const isThisPlayerAwake =
      isNightPhase &&
      !isStoryteller &&
      Boolean(player.gameRole) &&
      awakeRole === player.gameRole;
    const hasSameRoleAsMe =
      !isStoryteller &&
      Boolean(me?.gameRole) &&
      player.gameRole === me.gameRole;

    const tile = document.createElement("div");
    tile.className =
      "video-tile" +
      (isSelf ? " is-local" : "") +
      (isStoryteller ? " is-storyteller" : "");

    const videoEl = document.createElement("video");
    videoEl.autoplay = true;
    videoEl.playsInline = true;
    videoEl.muted = true;

    const streamToAttach = isSelf
      ? localStream
      : (player.peerId ? remoteStreams.get(player.peerId) : null);

    if (streamToAttach) {
      videoEl.srcObject = streamToAttach;
      videoEl.addEventListener(
        "loadedmetadata",
        () => {
          videoEl.play().catch(() => {});
        },
        { once: true }
      );
      videoEl.play().catch(() => {});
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

    const nightCover = document.createElement("div");
    nightCover.className = "night-cam-cover";
    let showNightCover = false;

    if (isNightPhase) {
      if (amIStoryteller) {
        if (!isStoryteller && !isThisPlayerAwake) {
          tile.classList.remove("is-night-black", "is-night-blind");
          tile.classList.add("is-night-dimmed");
          nightCover.textContent = "Schläft";
          showNightCover = true;
        }
      } else if (isMyRoleAwake) {
        if (!isStoryteller && !hasSameRoleAsMe) {
          tile.classList.remove("is-night-black", "is-night-blind");
          tile.classList.add("is-night-dimmed");
          nightCover.textContent = "Schläft";
          showNightCover = true;
        }
      } else {
        if (isSelf) {
          tile.classList.add("is-night-black");
          nightCover.textContent = "Du schläfst";
          showNightCover = true;
        } else if (!isStoryteller) {
          tile.classList.add("is-night-black");
          nightCover.textContent = "Schläft";
          showNightCover = true;
        }
      }
    }

    if (showNightCover) {
      tile.appendChild(nightCover);
    }

    // Sichtbarkeit der geheimen Spielrolle unter der Kamera:
    // - Spielleiter sieht alle vergebenen Spielerrollen
    // - Spieler sieht nur seine eigene Rolle
    const canSeeGameRole = !isStoryteller && player.gameRole && (amIStoryteller || isSelf);
    if (canSeeGameRole) {
      const roleBtn = document.createElement("button");
      roleBtn.type = "button";
      const isWolf = player.gameRole === "Werwolf";
      const isOpen = openRoleInfoIds.has(id);

      roleBtn.className = "secret-role-btn" + (isWolf ? " is-wolf" : "");
      roleBtn.setAttribute("aria-expanded", String(isOpen));
      roleBtn.textContent = `Rolle: ${player.gameRole} ${isOpen ? "▲" : "▼"}`;

      const infoPanel = document.createElement("div");
      infoPanel.className = "role-info-panel" + (isOpen ? " is-open" : "");
      infoPanel.textContent =
        ROLE_DESCRIPTIONS[player.gameRole] ||
        "Für diese Rolle ist aktuell keine Beschreibung hinterlegt.";

      roleBtn.addEventListener("click", () => {
        if (!amIStoryteller && !isSelf) return;

        const alreadyOpen = openRoleInfoIds.has(id);
        openRoleInfoIds.clear();
        if (!alreadyOpen) {
          openRoleInfoIds.add(id);
        }

        gameParticipantsPreview.querySelectorAll(".role-info-panel").forEach((panel) => {
          panel.classList.remove("is-open");
        });
        gameParticipantsPreview.querySelectorAll(".secret-role-btn").forEach((btn) => {
          btn.setAttribute("aria-expanded", "false");
          if (btn.textContent) {
            btn.textContent = btn.textContent.replace(" ▲", " ▼");
          }
        });

        if (!alreadyOpen) {
          infoPanel.classList.add("is-open");
          roleBtn.setAttribute("aria-expanded", "true");
          roleBtn.textContent = `Rolle: ${player.gameRole} ▲`;
        }
      });

      tile.appendChild(roleBtn);
      tile.appendChild(infoPanel);
    }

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

      const me = playersObj[clientId];
      const amIStoryteller = me?.role === "storyteller";

      storytellerToolbar.hidden = !amIStoryteller;
      const currentPhase = data.phase === "night" ? "night" : "day";
      if (amIStoryteller) {
        togglePhaseBtn.textContent =
          currentPhase === "night" ? "Zum Tag wechseln" : "Zur Nacht wechseln";
      }
      if (!amIStoryteller) {
        rolePickerDrawer.hidden = true;
      } else {
        const isRoundActive = Boolean(data.roundStarted);
        endRoundBtn.disabled = !isRoundActive;
        openRolesBtn.disabled = isRoundActive;
        if (isRoundActive) {
          dealRolesStartBtn.disabled = true;
        }
      }

      if (!data.roundStarted) {
        openRoleInfoIds.clear();
      }

      if (currentPhase === "night") {
        gameStatusBanner.textContent = data.awakeRole
          ? `Nachtphase: ${data.awakeRole} ist gerade wach.`
          : "Nachtphase: Alle schlafen.";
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

      initCameraAndPeer(roomId);
      syncPeerConnections(playerEntries);
      renderNightOrderColumn(playerEntries, amIStoryteller);
      renderVideoGrid(playerEntries);
      return;
    }

    nightOrderPanel.hidden = true;
    appContainer?.classList.remove("has-night-order");
    storytellerToolbar.hidden = true;
    rolePickerDrawer.hidden = true;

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

// Event: Spielleiter wechselt zwischen Tag und Nacht
togglePhaseBtn.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData) return;

  const nextPhase = latestRoomData.phase === "night" ? "day" : "night";
  await update(ref(db, `rooms/${currentRoomId}`), {
    phase: nextPhase,
    awakeRole: null
  });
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

  const shuffledRoles = shuffleArray(selectedRolePool);
  const updates = {
    [`rooms/${currentRoomId}/roundStarted`]: true,
    [`rooms/${currentRoomId}/awakeRole`]: null
  };

  activePlayers.forEach(([playerId], index) => {
    updates[`rooms/${currentRoomId}/players/${playerId}/gameRole`] = shuffledRoles[index];
  });

  dealRolesStartBtn.disabled = true;
  await update(ref(db), updates);
});

// Event: Spielleiter beendet die Runde und entfernt alle vergebenen Rollen
endRoundBtn.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoomData) return;

  const playersObj = latestRoomData.players || {};
  const updates = {
    [`rooms/${currentRoomId}/roundStarted`]: false,
    [`rooms/${currentRoomId}/phase`]: "day",
    [`rooms/${currentRoomId}/awakeRole`]: null
  };

  Object.keys(playersObj).forEach((playerId) => {
    updates[`rooms/${currentRoomId}/players/${playerId}/gameRole`] = null;
  });

  selectedRolePool = null;
  openRoleInfoIds.clear();
  endRoundBtn.disabled = true;
  dealRolesStartBtn.disabled = true;
  openRolesBtn.disabled = false;

  await update(ref(db), updates);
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
    const newRoomId = generateRoomCode(4);

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("room", newRoomId);
    window.history.replaceState({}, "", newUrl.toString());

    isHost = true;

    await set(ref(db, `rooms/${newRoomId}`), {
      game: selectedGame,
      status: "lobby",
      roundStarted: false,
      phase: "day",
      awakeRole: null,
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

// Event: Einladungslink kopieren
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

// Event: Freund tritt über Link bei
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