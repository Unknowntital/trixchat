const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
// We wrap Express in an HTTP server so Socket.io can attach to it
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve the static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// --- REAL-TIME WEBSOCKET LOGIC ---
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // 1. When a user joins a specific room code
  socket.on('join_room', (roomCode) => {
    socket.join(roomCode);
    
    // Count how many people are in this room and tell everyone
    const clients = io.sockets.adapter.rooms.get(roomCode);
    const numClients = clients ? clients.size : 0;
    io.to(roomCode).emit('room_update', { online: numClients });
  });

  // 2. When a user sends a message
  socket.on('send_message', (data) => {
    // Broadcast it to everyone ELSE in that specific room
    socket.to(data.roomCode).emit('receive_message', data);
  });

  // 3. When a user disconnects or closes the tab
  socket.on('disconnecting', () => {
    for (const room of socket.rooms) {
      if (room !== socket.id) {
        const clients = io.sockets.adapter.rooms.get(room);
        const numClients = clients ? clients.size - 1 : 0;
        io.to(room).emit('room_update', { online: numClients });
      }
    }
  });
});

// Fallback route
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log(`Live Server running on http://localhost:${PORT}`);
});