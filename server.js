const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();

// 1. Enable CORS for Express HTTP routes
// Replace with your actual Netlify URL once deployed (or '*' during testing)
const ALLOWED_ORIGIN = "https://skycommunity-net.netlify.app/login.html"; 

app.use(cors({
    origin: ALLOWED_ORIGIN,
    methods: ["GET", "POST"]
}));

const server = http.createServer(app);

// 2. Enable CORS for Socket.io connections
const io = new Server(server, {
    maxHttpBufferSize: 2e7,
    cors: {
        origin: ALLOWED_ORIGIN,
        methods: ["GET", "POST"]
    }
});

const MESSAGES_FILE = path.join(__dirname, 'messages.json');

if (!fs.existsSync(MESSAGES_FILE)) {
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify([]));
}

let onlineCount = 0;

setInterval(() => {
    fs.writeFile(MESSAGES_FILE, JSON.stringify([]), (err) => {
        if (!err) {
            io.emit('load_messages', []);
        }
    });
}, 3600000);

io.on('connection', (socket) => {
    onlineCount++;
    io.emit('online_count', onlineCount);

    fs.readFile(MESSAGES_FILE, 'utf8', (err, data) => {
        if (!err && data) {
            socket.emit('load_messages', JSON.parse(data));
        }
    });

    socket.on('send_message', (msgData) => {
        fs.readFile(MESSAGES_FILE, 'utf8', (err, data) => {
            let messages = [];
            if (!err && data) {
                messages = JSON.parse(data);
            }
            messages.push(msgData);

            fs.writeFile(MESSAGES_FILE, JSON.stringify(messages, null, 2), (err) => {
                if (!err) {
                    io.emit('receive_message', msgData);
                }
            });
        });
    });

    socket.on('delete_message_by_id', (msgId) => {
        fs.readFile(MESSAGES_FILE, 'utf8', (err, data) => {
            if (!err && data) {
                let messages = JSON.parse(data);
                messages = messages.filter(m => m.id !== msgId);
                fs.writeFile(MESSAGES_FILE, JSON.stringify(messages, null, 2), (err) => {
                    if (!err) {
                        io.emit('load_messages', messages);
                    }
                });
            }
        });
    });

    socket.on('disconnect', () => {
        onlineCount--;
        if (onlineCount < 0) onlineCount = 0;
        io.emit('online_count', onlineCount);

        if (onlineCount === 0) {
            fs.writeFile(MESSAGES_FILE, JSON.stringify([]), (err) => {
                if (!err) {
                    console.log('Zero active users. Database cleared.');
                }
            });
        }
    });
});

// Render automatically assigns a PORT via environment variables
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
