const socket = new WebSocket(`ws://${location.host}`);
const connectionStatus = document.getElementById("connectionStatus");
const touchpad = document.getElementById("touchpad");
const clickBtn = document.getElementById("clickBtn");

// Rastreamento de ponteiros para multi-touch
const pointers = new Map(); // pointerID -> { x, y, startTime, moved }
let pendingDx = 0;
let pendingDy = 0;
let pendingScrollDx = 0;
let pendingScrollDy = 0;
let lastSendTime = 0;
let twoFingerGesture = false;
let twoFingerRightClickCandidate = false;

const SEND_INTERVAL = 25; // 40fps - responsivo sem saturação
const MOVE_THRESHOLD = 0.5;
const SCROLL_THRESHOLD = 0.5;
const MOVE_SCALE = 1.5; // Reduzido de 2.0 para sensibilidade normal
const SCROLL_SCALE = 0.5;
const SMOOTHING = 0.55; // Filtro exponencial: menos agressivo
const CLICK_THRESHOLD = 6; // pixels, máximo movimento para considerar clique

socket.addEventListener("open", () => {
    setStatus("Conectado", "status-success");
});

socket.addEventListener("close", () => {
    setStatus("Desconectado", "status-error");
});

socket.addEventListener("error", () => {
    setStatus("Erro de conexão", "status-error");
});

socket.addEventListener("message", (event) => {
    console.log("recebido:", event.data);
});

function setStatus(text, cssClass) {
    connectionStatus.textContent = text;
    connectionStatus.className = `status-badge ${cssClass}`;
}

function send(data) {
    if (socket.readyState !== WebSocket.OPEN) {
        console.warn("WebSocket não pronto:", data);
        return;
    }
    socket.send(JSON.stringify(data));
}

function flushMove() {
    const now = Date.now();
    if (now - lastSendTime < SEND_INTERVAL) {
        return;
    }

    // Aplicar filtro exponencial para suavizar tremores
    const smoothedDx = pendingDx * SMOOTHING;
    const smoothedDy = pendingDy * SMOOTHING;
    pendingDx -= smoothedDx;
    pendingDy -= smoothedDy;

    const dx = Math.round(smoothedDx);
    const dy = Math.round(smoothedDy);

    if (Math.abs(dx) >= MOVE_THRESHOLD || Math.abs(dy) >= MOVE_THRESHOLD) {
        send({ type: "move", dx, dy });
        lastSendTime = now;
    }
}

function flushScroll() {
    const now = Date.now();
    if (now - lastSendTime < SEND_INTERVAL) {
        return;
    }

    const smoothedDx = pendingScrollDx * SMOOTHING;
    const smoothedDy = pendingScrollDy * SMOOTHING;
    pendingScrollDx -= smoothedDx;
    pendingScrollDy -= smoothedDy;

    const dx = Math.round(smoothedDx);
    const dy = Math.round(smoothedDy);

    if (Math.abs(dx) >= SCROLL_THRESHOLD || Math.abs(dy) >= SCROLL_THRESHOLD) {
        send({ type: "scroll", dx, dy });
        lastSendTime = now;
    }
}

function handlePointerDown(event) {
    event.preventDefault();
    touchpad.setPointerCapture(event.pointerId);
    
    pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        startTime: Date.now(),
        moved: false
    });
    
    // Visual feedback
    touchpad.classList.add("touchpad-active");
    
    // Se é o primeiro dedo, resetar movimento acumulado
    if (pointers.size === 1) {
        pendingDx = 0;
        pendingDy = 0;
        lastSendTime = Date.now();
        twoFingerGesture = false;
        twoFingerRightClickCandidate = false;
    }

    // Se ativou o segundo dedo, iniciar gesto de dois dedos
    if (pointers.size === 2) {
        twoFingerGesture = true;
        twoFingerRightClickCandidate = true;
        pendingDx = 0;
        pendingDy = 0;
    }
}

function handlePointerMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    event.preventDefault();

    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    
    // Marcar que houve movimento (acima do threshold de clique)
    if (Math.abs(dx) > CLICK_THRESHOLD || Math.abs(dy) > CLICK_THRESHOLD) {
        pointer.moved = true;
    }

    // Se 1 dedo: mover mouse
    if (pointers.size === 1) {
        if (twoFingerGesture) {
            twoFingerRightClickCandidate = false;
        }

        const scaledDx = dx * MOVE_SCALE;
        const scaledDy = dy * MOVE_SCALE;
        pendingDx += scaledDx;
        pendingDy += scaledDy;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        flushMove();
    }
    // Se 2 dedos: scroll ou right-click
    else if (pointers.size === 2) {
        // RESET pendingDx/pendingDy quando passa de 1 para 2 dedos
        // (evita acumulação do movimento anterior)
        pendingDx = 0;
        pendingDy = 0;

        if (Math.abs(dx) > CLICK_THRESHOLD || Math.abs(dy) > CLICK_THRESHOLD) {
            twoFingerRightClickCandidate = false;
        }

        pendingScrollDx += dx * SCROLL_SCALE;
        pendingScrollDy += dy * SCROLL_SCALE;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        flushScroll();
    }
}

function handlePointerUp(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;

    const timeDelta = Date.now() - pointer.startTime;
    const isQuickTap = timeDelta < 200 && !pointer.moved;

    if (pointer.moved) {
        twoFingerRightClickCandidate = false;
    }

    const wasTwoFingerGesture = twoFingerGesture;
    pointers.delete(event.pointerId);
    const remainingCount = pointers.size;
    const allReleased = remainingCount === 0;

    if (wasTwoFingerGesture && allReleased && twoFingerRightClickCandidate) {
        send({ type: "rightClick" });
    } else if (!wasTwoFingerGesture && isQuickTap) {
        flushMove();
        send({ type: "click" });
    } else if (allReleased) {
        flushMove();
    }

    if (allReleased) {
        touchpad.classList.remove("touchpad-active");
        twoFingerGesture = false;
        twoFingerRightClickCandidate = false;
    }
}

touchpad.addEventListener("pointerdown", handlePointerDown);
touchpad.addEventListener("pointermove", handlePointerMove);
touchpad.addEventListener("pointerup", handlePointerUp);
touchpad.addEventListener("pointercancel", handlePointerUp);

clickBtn.addEventListener("click", () => {
    send({ type: "click" });
});