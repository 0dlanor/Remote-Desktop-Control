const { exec } = require("child_process");
const { mouse, Point, Button } = require("@nut-tree-fork/nut-js");

// configurar delay mínimo entre operações
mouse.config.autoDelayMs = 10;

async function handleAction(data) {
    switch (data.type) {
        case "move":
            await moveMouse(data.dx, data.dy);
            break;

        case "click":
            await clickMouse();
            break;

        case "rightClick":
            await rightClickMouse();
            break;

        case "scroll":
            await scrollMouse(data.dx, data.dy);
            break;

        case "open_notepad":
            exec("notepad");
            break;

        default:
            console.log("ação:", data);
    }
}

async function moveMouse(dx, dy) {
    if (!dx && !dy) {
        return;
    }

    const currentPos = await mouse.getPosition();
    const target = new Point(currentPos.x + dx, currentPos.y + dy);
    await mouse.setPosition(target);
}

async function clickMouse() {
    await mouse.click(Button.LEFT);
}

async function rightClickMouse() {
    await mouse.click(Button.RIGHT);
}

async function scrollMouse(dx, dy) {
    // Scroll vertical com multiplicador para sensibilidade
    if (dy !== 0) {
        if (dy > 0) {
            await mouse.scrollUp(Math.abs(dy) * 3);
        } else {
            await mouse.scrollDown(Math.abs(dy) * 3);
        }
    }
    // Nota: scroll horizontal pode não estar suportado nativamente
    // dx seria tratado aqui se disponível
}

module.exports = { handleAction };