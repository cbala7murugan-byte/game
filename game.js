(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const frame = document.querySelector(".game-frame");
  const objective = document.getElementById("objective");
  const gateCount = document.getElementById("gate-count");
  const trackerLabel = document.getElementById("tracker-label");
  const gateDots = document.querySelector(".gate-dots");
  const phaseTitle = document.getElementById("phase-title");
  const completeEyebrow = document.getElementById("complete-eyebrow");
  const completeTitle = document.getElementById("complete-title");
  const completeCopy = document.getElementById("complete-copy");
  const restartButton = document.getElementById("restart");
  const depthReadout = document.getElementById("depth");
  const logline = document.getElementById("logline");
  const scanLabel = document.getElementById("scan-label");
  const toast = document.getElementById("toast");
  const completeCard = document.getElementById("complete-card");
  const keys = new Set();
  const touchKeys = new Set();

  const WORLD_WIDTH = 2180;
  const GATES = [510, 900, 1290];
  const DOCK_X = 1770;
  const FLOODGATE_X = 940;
  const secrets = [
    { x: 360, yRatio: 0.32, icon: "✦", label: "HARBOR BEACON" },
    { x: 745, yRatio: 0.68, icon: "◈", label: "TRAINING MARKER" },
    { x: 1120, yRatio: 0.34, icon: "⌁", label: "CABLE MARKER" },
    { x: 1515, yRatio: 0.65, icon: "✧", label: "DOCKING LIGHT" }
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let elapsed = 0;
  let lastTime = 0;
  let toastTimer = 0;
  let player;
  let cameraX = 0;
  let dockTimer = 0;
  let finished = false;
  let phase = 1;
  let gateProgress = 0;
  let scanAngle = 0;
  let scopeLift = 0;
  let readTimer = 0;

  function reset() {
    phase = 1;
    player = { x: 110, y: height * 0.5, vx: 0, vy: 0 };
    cameraX = 0;
    dockTimer = 0;
    finished = false;
    gateProgress = 0;
    scanAngle = 0;
    scopeLift = 0;
    readTimer = 0;
    completeCard.hidden = true;
    phaseTitle.textContent = "First Dive";
    objective.textContent = "Swim through the three training gates.";
    trackerLabel.textContent = "GATES";
    gateDots.hidden = false;
    gateCount.textContent = "0 / 3";
    document.querySelector(".gate-tracker").setAttribute("aria-label", "Training gate progress");
    logline.textContent = "Training beacon online. Take it slow, skipper.";
    document.querySelectorAll(".gate-dots i").forEach((dot) => dot.classList.remove("passed"));
    restartButton.innerHTML = "NEXT PHASE <span>↗</span>";
    keys.clear();
    touchKeys.clear();
    hideToast();
  }

  function startSecondPhase() {
    phase = 2;
    player = { x: 110, y: height * 0.5, vx: 0, vy: 0 };
    cameraX = 0;
    dockTimer = 0;
    finished = false;
    gateProgress = 0;
    scanAngle = 0;
    scopeLift = 0;
    readTimer = 0;
    completeCard.hidden = true;
    phaseTitle.textContent = "An Eye Above";
    objective.textContent = "Reach the floodgate. Hold Space + ↑ to raise the periscope, then aim through the gap.";
    trackerLabel.textContent = "FLOODGATE";
    gateDots.hidden = true;
    gateCount.textContent = "CLOSED";
    document.querySelector(".gate-tracker").setAttribute("aria-label", "Floodgate status");
    logline.textContent = "A sealed floodgate blocks the channel. Look for a way to see through.";
    keys.clear();
    touchKeys.clear();
    hideToast();
  }

  function resize() {
    const rect = frame.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!player) reset();
    player.y = Math.min(height - 95, Math.max(75, player.y));
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    toastTimer = 2.2;
  }

  function hideToast() {
    toast.classList.remove("visible");
    toastTimer = 0;
  }

  function isDown(code) {
    return keys.has(code) || touchKeys.has(code);
  }

  function differenceBetweenAngles(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
  }

  function inShelter() {
    return [270, 1030, 1510].some((x) => Math.abs(player.x - x) < 92);
  }

  function isSymbolInView() {
    return phase === 2
      && player.x > FLOODGATE_X - 220
      && Math.abs(player.y - height * 0.5) < 75
      && isDown("Space")
      && scopeLift >= 0.95
      && Math.abs(differenceBetweenAngles(scanAngle, 0)) < 0.2;
  }

  function update(dt) {
    elapsed += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) hideToast();
    }

    if (finished) return;

    const scanning = isDown("Space");
    const left = isDown("ArrowLeft") || isDown("KeyA");
    const right = isDown("ArrowRight") || isDown("KeyD");
    const up = isDown("ArrowUp") || isDown("KeyW");
    const down = isDown("ArrowDown") || isDown("KeyS");

    if (scanning) {
      if (left) scanAngle -= 1.35 * dt;
      if (right) scanAngle += 1.35 * dt;
      if (up) scopeLift = Math.min(1, scopeLift + 0.9 * dt);
      if (down) scopeLift = Math.max(0, scopeLift - 0.9 * dt);
      if (!inShelter()) {
        player.vx += Math.sin(elapsed * 1.4 + player.y * 0.008) * 0.018;
        player.vy += Math.cos(elapsed * 1.15 + player.x * 0.004) * 0.012;
      }
      if (phase === 2) {
        scanLabel.textContent = scopeLift >= 0.95
          ? "SCOPE RAISED · ← / → AIM"
          : "HOLD SPACE + ↑ TO RAISE";
      } else {
        scanLabel.textContent = inShelter()
          ? "PERISCOPE · SHELTERED POCKET"
          : "PERISCOPE · ENGINE PAUSED · ← / → TURN";
      }
    } else {
      scanLabel.textContent = phase === 2
        ? "PERISCOPE · HOLD SPACE + ↑"
        : "PERISCOPE · HOLD SPACE";
      if (left) player.vx -= 0.23;
      if (right) player.vx += 0.23;
      if (up) player.vy -= 0.21;
      if (down) player.vy += 0.21;
      scanAngle += differenceBetweenAngles(0, scanAngle) * Math.min(1, dt * 2.5);
      scopeLift = Math.max(0, scopeLift - dt * 1.5);
    }

    const maxSpeed = scanning ? 2.3 : 3.15;
    player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
    player.vy = Math.max(-maxSpeed, Math.min(maxSpeed, player.vy));
    player.vx *= scanning ? 0.988 : 0.91;
    player.vy *= scanning ? 0.988 : 0.91;

    const previousX = player.x;
    player.x += player.vx * dt * 60;
    player.y += player.vy * dt * 60;

    player.x = Math.max(54, Math.min(WORLD_WIDTH - 60, player.x));
    player.y = Math.max(72, Math.min(height - 92, player.y));

    if (phase === 1) {
      const gate = GATES[gateProgress];
      if (gate && previousX <= gate && player.x > gate) {
        const gateCenter = height * 0.5;
        if (Math.abs(player.y - gateCenter) <= 103) {
          gateProgress += 1;
          document.getElementById(`gate-${gateProgress}`).classList.add("passed");
          gateCount.textContent = `${gateProgress} / 3`;
          showToast(`Gate ${gateProgress} cleared.`);
          if (gateProgress === GATES.length) {
            objective.textContent = "All gates clear. Stop inside the painted docking outline.";
            logline.textContent = "Three gates passed. Find the glowing harbor dock ahead.";
          }
        } else {
          player.x = gate - 27;
          player.vx = 0;
          showToast("Line up with the wide opening.");
        }
      }

      const dockCenterY = height * 0.5;
      const atDock = gateProgress === GATES.length
        && player.x > DOCK_X - 66
        && player.x < DOCK_X + 66
        && Math.abs(player.y - dockCenterY) < 54;
      const speed = Math.hypot(player.vx, player.vy);
      if (atDock && speed < 0.2) {
        dockTimer += dt;
        logline.textContent = "Docking outline reached. Hold steady…";
        if (dockTimer >= 1.15) completeLevel();
      } else {
        dockTimer = 0;
      }
    } else {
      const floodgateLimit = FLOODGATE_X - 42;
      if (player.x > floodgateLimit) {
        player.x = floodgateLimit;
        if (player.vx > 0) player.vx = 0;
      }

      const nearFloodgate = player.x > FLOODGATE_X - 220
        && Math.abs(player.y - height * 0.5) < 75;
      const aligned = isSymbolInView();
      if (aligned) {
        readTimer += dt;
        objective.textContent = "Hold your view steady to read the mark.";
        logline.textContent = "A shape is coming into focus beyond the gate…";
        gateCount.textContent = `${Math.min(99, Math.floor(readTimer * 100))}%`;
        if (readTimer >= 1) completeLevel();
      } else {
        readTimer = 0;
        if (nearFloodgate) {
          objective.textContent = "At the floodgate. Hold Space + ↑ to raise the periscope, then aim through the gap.";
          logline.textContent = "Keep the hull back. The periscope can reach the opening.";
          gateCount.textContent = "CLOSED";
        }
      }
    }

    cameraX += (Math.max(0, Math.min(WORLD_WIDTH - width, player.x - width * 0.36)) - cameraX)
      * Math.min(1, dt * 4);

    depthReadout.textContent = `${Math.round(42 + (player.y / height - 0.5) * 11)} m`;
  }

  function completeLevel() {
    finished = true;
    if (phase === 1) {
      objective.textContent = "First dive complete.";
      logline.textContent = "Docking secure. The harbor is quiet, for now.";
      completeEyebrow.textContent = "PHASE 01 COMPLETE";
      completeTitle.textContent = "Harbor, we read you.";
      completeCopy.textContent = "Three gates cleared. Your first docking is logged.";
      restartButton.innerHTML = "NEXT PHASE <span>↗</span>";
    } else {
      objective.textContent = "Symbol logged. The floodgate remains sealed.";
      logline.textContent = "The mark is in your notebook. Something lies beyond the gate.";
      completeEyebrow.textContent = "PHASE 02 COMPLETE";
      completeTitle.textContent = "A mark in the dark.";
      completeCopy.textContent = "You read the symbol through the floodgate gap.";
      gateCount.textContent = "◈ LOGGED";
      restartButton.innerHTML = "REPLAY PHASE <span>↻</span>";
    }
    completeCard.hidden = false;
    scanLabel.textContent = phase === 1 ? "DOCKING COMPLETE" : "SYMBOL ◈ LOGGED";
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0b3b50");
    sky.addColorStop(0.48, "#0a3446");
    sky.addColorStop(1, "#071f31");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width * 0.28, 0, 8, width * 0.28, 0, height * 0.9);
    glow.addColorStop(0, "rgba(107, 207, 204, .20)");
    glow.addColorStop(1, "rgba(47, 127, 151, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 7; i += 1) {
      const x = ((i * 197 - cameraX * (0.08 + i * 0.008)) % (width + 170) + width + 170) % (width + 170) - 70;
      ctx.fillStyle = i % 2 ? "#87d6d4" : "#6eabbc";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 34, 0);
      ctx.lineTo(x + 104 + Math.sin(elapsed * 0.22 + i) * 20, height * 0.72);
      ctx.lineTo(x + 22 + Math.sin(elapsed * 0.2 + i) * 12, height * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(156, 217, 219, .10)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const y = height * (0.24 + i * 0.115) + Math.sin(elapsed * 0.45 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(width * 0.3, y - 9, width * 0.65, y + 9, width, y - 2);
      ctx.stroke();
    }

    drawHarborSilhouette();
    drawSeaFloor();
    drawParticles();
  }

  function drawHarborSilhouette() {
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = "#061c2a";
    const landmarks = [
      { x: 100, w: 105, h: 85 },
      { x: 350, w: 58, h: 122 },
      { x: 720, w: 120, h: 66 },
      { x: 1110, w: 76, h: 102 },
      { x: 1480, w: 132, h: 75 }
    ];
    for (const mark of landmarks) {
      const sx = mark.x - cameraX * 0.48;
      if (sx < -150 || sx > width + 150) continue;
      ctx.fillRect(sx, height - 83 - mark.h, mark.w, mark.h);
      ctx.fillRect(sx - 12, height - 87 - mark.h, mark.w + 24, 6);
      ctx.fillRect(sx + mark.w * 0.35, height - 83 - mark.h - 28, 5, 28);
      ctx.fillStyle = "rgba(128, 205, 196, .36)";
      for (let j = 0; j < 3; j += 1) {
        ctx.fillRect(sx + 12 + j * 21, height - 101 - mark.h, 4, 4);
      }
      ctx.fillStyle = "#061c2a";
    }
    ctx.restore();
  }

  function drawSeaFloor() {
    const floorY = height - 50;
    const seabed = ctx.createLinearGradient(0, floorY - 30, 0, height);
    seabed.addColorStop(0, "#173d46");
    seabed.addColorStop(1, "#09232f");
    ctx.fillStyle = seabed;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    for (let x = 0; x <= width + 20; x += 20) {
      const worldX = x + cameraX;
      const y = floorY + Math.sin(worldX * 0.007) * 8 + Math.sin(worldX * 0.019) * 4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(116, 190, 163, .32)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 17; i += 1) {
      const x = ((i * 129 - cameraX * 0.9) % (width + 80) + width + 80) % (width + 80) - 40;
      const base = floorY + 12 + Math.sin((x + cameraX) * 0.01) * 6;
      ctx.beginPath();
      ctx.moveTo(x, base + 14);
      ctx.quadraticCurveTo(x + Math.sin(elapsed + i) * 8, base - 5, x + Math.sin(elapsed * 0.8 + i) * 14, base - 25 - (i % 3) * 5);
      ctx.stroke();
    }

    for (let i = 0; i < 8; i += 1) {
      const x = ((i * 223 + 70 - cameraX * 0.8) % (width + 110) + width + 110) % (width + 110) - 55;
      const rockY = floorY + 2 + Math.sin((x + cameraX) * 0.007) * 8;
      ctx.fillStyle = i % 2 ? "#1a424c" : "#214950";
      ctx.beginPath();
      ctx.ellipse(x, rockY, 20 + i % 3 * 7, 9 + i % 2 * 4, 0, Math.PI, 0);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (let i = 0; i < 44; i += 1) {
      const x = ((i * 167.3 - cameraX * (0.23 + (i % 4) * 0.03) + elapsed * (3 + i % 5)) % (width + 20) + width + 20) % (width + 20) - 10;
      const y = ((i * 83.7 + elapsed * (4 + i % 4)) % (height - 75)) + 30;
      const radius = 0.7 + (i % 3) * 0.4;
      ctx.fillStyle = `rgba(174, 231, 220, ${0.11 + (i % 4) * 0.035})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShelters() {
    if (phase === 2) return;
    for (const x of [270, 1030, 1510]) {
      const sx = x - cameraX;
      if (sx < -80 || sx > width + 80) continue;
      ctx.save();
      ctx.strokeStyle = "rgba(110, 229, 208, .23)";
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(sx, height * 0.5, 73, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGate(x, index) {
    const sx = x - cameraX;
    if (sx < -50 || sx > width + 50) return;
    const center = height * 0.5;
    const gap = Math.min(100, height * 0.23);
    const postWidth = 17;

    ctx.save();
    ctx.fillStyle = "rgba(3, 17, 26, .22)";
    ctx.fillRect(sx - 13, 45, postWidth + 26, center - gap - 45);
    ctx.fillRect(sx - 13, center + gap, postWidth + 26, height - center - gap - 50);

    const metal = ctx.createLinearGradient(sx - postWidth / 2, 0, sx + postWidth / 2, 0);
    metal.addColorStop(0, "#416c76");
    metal.addColorStop(0.48, "#a2d0c9");
    metal.addColorStop(1, "#345b69");
    ctx.fillStyle = metal;
    ctx.fillRect(sx - postWidth / 2, 48, postWidth, Math.max(0, center - gap - 48));
    ctx.fillRect(sx - postWidth / 2, center + gap, postWidth, Math.max(0, height - center - gap - 50));
    ctx.fillStyle = "#6fb5af";
    ctx.fillRect(sx - 25, center - gap - 5, 50, 5);
    ctx.fillRect(sx - 25, center + gap, 50, 5);

    const passed = index < gateProgress;
    ctx.fillStyle = passed ? "#72e0c5" : "#e2bd76";
    ctx.shadowColor = passed ? "#72e0c5" : "#e2bd76";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(sx, center - gap - 15, 4, 0, Math.PI * 2);
    ctx.arc(sx, center + gap + 15, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(218, 241, 235, .72)";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`0${index + 1}`, sx, center - gap - 25);
    ctx.restore();
  }

  function drawFloodgate() {
    const sx = FLOODGATE_X - cameraX;
    if (sx < -60 || sx > width + 60) return;
    const center = height * 0.5;
    const gapCenter = center - 66;
    const gapHalf = 24;
    const top = 45;
    const bottom = height - 50;

    ctx.save();
    ctx.fillStyle = "rgba(2, 15, 24, .58)";
    ctx.fillRect(sx - 19, top, 38, gapCenter - gapHalf - top);
    ctx.fillRect(sx - 19, gapCenter + gapHalf, 38, bottom - gapCenter - gapHalf);

    const steel = ctx.createLinearGradient(sx - 15, 0, sx + 15, 0);
    steel.addColorStop(0, "#354f5d");
    steel.addColorStop(0.45, "#82969a");
    steel.addColorStop(0.55, "#506b76");
    steel.addColorStop(1, "#263e4c");
    ctx.fillStyle = steel;
    ctx.fillRect(sx - 13, top, 26, gapCenter - gapHalf - top);
    ctx.fillRect(sx - 13, gapCenter + gapHalf, 26, bottom - gapCenter - gapHalf);

    ctx.fillStyle = "#183442";
    ctx.fillRect(sx - 7, top + 8, 3, Math.max(0, gapCenter - gapHalf - top - 16));
    ctx.fillRect(sx + 4, gapCenter + gapHalf + 8, 3, Math.max(0, bottom - gapCenter - gapHalf - 16));
    ctx.fillStyle = "#a9b5a2";
    ctx.fillRect(sx - 22, gapCenter - gapHalf - 5, 44, 5);
    ctx.fillRect(sx - 22, gapCenter + gapHalf, 44, 5);

    ctx.fillStyle = "rgba(228, 185, 113, .75)";
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(sx - 11 + (i % 2) * 11, top + 24 + i * 36, 5, 13);
      ctx.fillRect(sx + 5 - (i % 2) * 11, gapCenter + gapHalf + 30 + i * 36, 5, 13);
    }

    ctx.fillStyle = "#e9b46b";
    ctx.shadowColor = "#e9b46b";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(sx, gapCenter - gapHalf - 13, 3, 0, Math.PI * 2);
    ctx.arc(sx, gapCenter + gapHalf + 13, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(219, 231, 220, .7)";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("FLOODGATE · SEALED", sx, gapCenter - gapHalf - 24);
    ctx.restore();
  }

  function drawDock() {
    const sx = DOCK_X - cameraX;
    if (sx < -160 || sx > width + 160) return;
    const cy = height * 0.5;
    const pulse = 0.5 + Math.sin(elapsed * 2.1) * 0.5;

    ctx.save();
    ctx.strokeStyle = `rgba(112, 238, 203, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(sx - 67, cy - 54, 134, 108);
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(107, 235, 204, .08)";
    ctx.fillRect(sx - 67, cy - 54, 134, 108);
    ctx.fillStyle = "#68e5c4";
    ctx.shadowColor = "#68e5c4";
    ctx.shadowBlur = 14;
    for (const cornerX of [-67, 67]) {
      for (const cornerY of [-54, 54]) {
        ctx.beginPath();
        ctx.arc(sx + cornerX, cy + cornerY, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(155, 237, 215, .83)";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("HARBOR DOCK", sx, cy - 67);
    ctx.fillStyle = "rgba(160, 212, 213, .6)";
    ctx.fillText("HOLD POSITION", sx, cy + 74);
    ctx.restore();
  }

  function drawSubmarine() {
    const sx = player.x - cameraX;
    const sy = player.y;
    const facingLeft = player.vx < -0.15;
    const tilt = Math.max(-0.15, Math.min(0.15, player.vy * 0.055));

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(tilt);
    if (facingLeft) ctx.scale(-1, 1);

    ctx.fillStyle = "rgba(3, 20, 29, .42)";
    ctx.beginPath();
    ctx.ellipse(0, 17, 35, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#174f9b";
    ctx.beginPath();
    ctx.moveTo(-32, -4);
    ctx.lineTo(-23, -12);
    ctx.lineTo(18, -12);
    ctx.quadraticCurveTo(32, -10, 34, 0);
    ctx.quadraticCurveTo(32, 11, 18, 12);
    ctx.lineTo(-23, 12);
    ctx.lineTo(-32, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2d79c7";
    ctx.beginPath();
    ctx.ellipse(0, -6, 28, 6, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#173f79";
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-7, -20);
    ctx.lineTo(5, -20);
    ctx.lineTo(9, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4d91c4";
    ctx.fillRect(-6, -18, 9, 3);

    ctx.fillStyle = "#082a47";
    ctx.beginPath();
    ctx.ellipse(7, -1, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9ce3e1";
    ctx.beginPath();
    ctx.ellipse(8, -2, 4.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d6f8e9";
    ctx.beginPath();
    ctx.arc(9, -3, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#123c72";
    ctx.beginPath();
    ctx.moveTo(-30, -4);
    ctx.lineTo(-40, -11);
    ctx.lineTo(-39, 9);
    ctx.lineTo(-29, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffca7e";
    ctx.beginPath();
    ctx.arc(30, 1, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (scopeLift > 0.02) {
      const scopeHeight = scopeLift * 50;
      ctx.fillStyle = "#769c9f";
      ctx.fillRect(7, -20 - scopeHeight, 4, scopeHeight);
      ctx.fillStyle = "#b4d2c8";
      ctx.fillRect(5, -23 - scopeHeight, 8, 4);
      ctx.fillStyle = "#75e0d1";
      ctx.fillRect(7, -22 - scopeHeight, 4, 2);
    }

    ctx.fillStyle = "rgba(155, 228, 230, .7)";
    for (let i = 0; i < 3; i += 1) {
      const bx = -37 - ((elapsed * 17 + i * 13) % 25);
      const by = -3 + Math.sin(elapsed * 3 + i) * 4;
      ctx.beginPath();
      ctx.arc(bx, by, 1.4 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPeriscope() {
    const lensX = Math.max(150, Math.min(width - 150, player.x - cameraX + Math.cos(scanAngle) * 230));
    const lensY = Math.max(160, Math.min(height - 125, player.y - scopeLift * 68 + Math.sin(scanAngle) * 145));
    const radius = Math.min(135, height * 0.24);

    if (phase === 2 && scopeLift > 0.3) {
      const gateScreenX = FLOODGATE_X - cameraX;
      const gapY = height * 0.5 - 66;
      ctx.save();
      ctx.strokeStyle = "rgba(110, 233, 217, .58)";
      ctx.shadowColor = "#6ee9d9";
      ctx.shadowBlur = 8;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(player.x - cameraX + 11, player.y - 20 - scopeLift * 50);
      ctx.lineTo(gateScreenX, gapY);
      ctx.lineTo(gateScreenX + 138, gapY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(lensX, lensY, radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(3, 23, 35, .63)";
    ctx.fill();
    ctx.clip();

    const lensGlow = ctx.createRadialGradient(lensX, lensY, 5, lensX, lensY, radius);
    lensGlow.addColorStop(0, "rgba(74, 190, 198, .17)");
    lensGlow.addColorStop(1, "rgba(20, 107, 139, .04)");
    ctx.fillStyle = lensGlow;
    ctx.fillRect(lensX - radius, lensY - radius, radius * 2, radius * 2);

    ctx.strokeStyle = "rgba(118, 228, 224, .3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lensX - radius, lensY);
    ctx.lineTo(lensX + radius, lensY);
    ctx.moveTo(lensX, lensY - radius);
    ctx.lineTo(lensX, lensY + radius);
    ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      const y = lensY - radius + 24 + i * 31 + Math.sin(elapsed + i) * 2;
      ctx.beginPath();
      ctx.moveTo(lensX - radius, y);
      ctx.lineTo(lensX + radius, y);
      ctx.stroke();
    }

    for (const secret of secrets) {
      if (phase === 2) break;
      const worldY = height * secret.yRatio;
      const dx = secret.x - player.x;
      const dy = worldY - player.y;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      if (distance > 480 || Math.abs(differenceBetweenAngles(angle, scanAngle)) > 0.62) continue;
      const px = lensX + Math.cos(angle - scanAngle) * Math.min(radius * 0.72, distance * 0.28);
      const py = lensY + Math.sin(angle - scanAngle) * Math.min(radius * 0.72, distance * 0.28);
      ctx.fillStyle = "#9bffe1";
      ctx.shadowColor = "#69e5d3";
      ctx.shadowBlur = 12;
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(secret.icon, px, py);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(190, 246, 232, .85)";
      ctx.font = "7px 'DM Mono', monospace";
      ctx.fillText(secret.label, px, py + 13);
    }

    if (isSymbolInView()) {
      ctx.fillStyle = "#cffff0";
      ctx.shadowColor = "#74ffe0";
      ctx.shadowBlur = 18;
      ctx.font = "34px serif";
      ctx.textAlign = "center";
      ctx.fillText("◈", lensX + 28, lensY + 10);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(200, 247, 232, .92)";
      ctx.font = "8px 'DM Mono', monospace";
      ctx.fillText("MARK: ◈", lensX + 28, lensY + 29);
    }

    ctx.restore();
    ctx.beginPath();
    ctx.arc(lensX, lensY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(128, 238, 231, .75)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lensX, lensY, radius + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(128, 238, 231, .14)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(206, 245, 239, .8)";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("LONG-RANGE VIEW", lensX, lensY - radius - 10);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    drawShelters();
    if (phase === 1) {
      GATES.forEach((gate, index) => drawGate(gate, index));
      drawDock();
    } else {
      drawFloodgate();
    }
    if (isDown("Space") && !finished) drawPeriscope();
    drawSubmarine();
  }

  function loop(timestamp) {
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.04) : 0;
    lastTime = timestamp;
    update(dt);
    draw();
    window.requestAnimationFrame(loop);
  }

  function interact() {
    if (finished) return;
    if (phase === 2) {
      showToast("Raise the periscope with Space + Up.");
      return;
    }
    if (gateProgress === GATES.length
      && Math.abs(player.x - DOCK_X) < 66
      && Math.abs(player.y - height * 0.5) < 54) {
      if (Math.hypot(player.vx, player.vy) < 0.5) {
        completeLevel();
      } else {
        showToast("Ease off the controls and hold position to dock.");
      }
      return;
    }
    showToast("No switches nearby. Follow the training gate lights.");
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "KeyE" && !event.repeat) interact();
    if (event.code === "KeyQ" && !event.repeat) showToast("Sonar unlocks in Level 4.");
    keys.add(event.code);
  });

  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());
  restartButton.addEventListener("click", startSecondPhase);
  window.addEventListener("resize", resize);

  document.querySelectorAll("[data-key]").forEach((button) => {
    const code = button.dataset.key;
    const press = (event) => {
      event.preventDefault();
      touchKeys.add(code);
      button.classList.add("pressed");
      if (code === "KeyE") interact();
      if (code === "KeyQ") showToast("Sonar unlocks in Level 4.");
    };
    const release = (event) => {
      if (event) event.preventDefault();
      touchKeys.delete(code);
      button.classList.remove("pressed");
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  });

  resize();
  window.requestAnimationFrame(loop);
})();