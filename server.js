const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve frontend files from the 'public' directory
app.use(express.static('public'));

io.on('connection', (socket) => {
    // Handle user joining a specific room (IP address)
    socket.on('joinRoom', ({ username, room }) => {
        socket.join(room);
        socket.to(room).emit('message', { 
            user: 'System', 
            text: `${username} joined the room` 
        });
    });

    // Broadcast messages only to users in that specific room
    socket.on('chatMessage', ({ room, username, text }) => {
        socket.to(room).emit('message', { user: username, text });
    });

    socket.on('disconnect', () => {
        // Ephemeral by nature: on disconnect, nothing is saved.
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));