const express = require("express");
const http = require("http");
const path = require("path");

const { setupWebSocket } = require("./ws");

const app = express();
const server = http.createServer(app);

// serve frontend
app.use(express.static(path.join(__dirname, "../public")));

// websocket
setupWebSocket(server);

server.listen(5080, () => {
    console.log("Servidor rodando em http://localhost:8080");
});