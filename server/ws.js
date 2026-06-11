const WebSocket = require("ws");
const { handleAction } = require("./actions");

function setupWebSocket(server) {
    const wss = new WebSocket.Server({ server });

    wss.on("connection", (ws) => {
        console.log("📱 Celular conectado");

        ws.on("message", async (message) => {
            console.log("📩 RAW:", message.toString());

            let data;

            try {
                data = JSON.parse(message.toString());
                console.log("📦 PARSED:", data);
            } catch (err) {
                console.log("❌ erro no JSON.parse:", err.message);
                return;
            }

            try {
                await handleAction(data);
            } catch (err) {
                console.log("❌ erro no handleAction:", err.message);
            }
        });

        ws.send(JSON.stringify({ status: "connected" }));
    });
}

module.exports = { setupWebSocket };