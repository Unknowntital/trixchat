const socket = io();

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username');
const roomcodeInput = document.getElementById('roomcode');
const connectBtn = document.getElementById('connect-btn');
const displayRoom = document.getElementById('display-room');
const displayUser = document.getElementById('display-user');
const chatBox = document.getElementById('chat-box');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const clearBtn = document.getElementById('clear-btn');

let currentUsername = '';
let currentRoom = '';

// Handle Connect
connectBtn.addEventListener('click', () => {
    currentUsername = usernameInput.value.trim();
    currentRoom = roomcodeInput.value.trim();

    if (currentUsername && currentRoom) {
        // Emit join event to server
        socket.emit('joinRoom', { username: currentUsername, room: currentRoom });
        
        // Update UI
        displayRoom.textContent = currentRoom;
        displayUser.textContent = currentUsername;
        
        // Switch screens
        loginScreen.classList.add('hidden');
        chatScreen.classList.remove('hidden');
    }
});

// Handle Sending Messages
const sendMessage = () => {
    const text = chatInput.value.trim();
    if (text) {
        socket.emit('chatMessage', { room: currentRoom, username: currentUsername, text });
        appendMessage(currentUsername, text, 'sent');
        chatInput.value = '';
    }
};

sendBtn.addEventListener('click', sendMessage);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// Handle "Clear" button (Local UI clear)
clearBtn.addEventListener('click', () => {
    chatBox.innerHTML = '<div class="system-message">- Start of conversation -</div>';
    
    const sysMsg = document.createElement('div');
    sysMsg.className = 'system-message';
    sysMsg.textContent = `${currentUsername} cleared the chat`;
    chatBox.appendChild(sysMsg);
});

// Listen for incoming messages from others
socket.on('message', (msg) => {
    if (msg.user === 'System') {
        const sysMsg = document.createElement('div');
        sysMsg.className = 'system-message';
        sysMsg.textContent = msg.text;
        chatBox.appendChild(sysMsg);
        chatBox.scrollTop = chatBox.scrollHeight;
    } else {
        appendMessage(msg.user, msg.text, 'received');
    }
});

// Helper function to render messages
function appendMessage(user, text, type) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('msg', type);
    
    if (type === 'received') {
        const senderDiv = document.createElement('div');
        senderDiv.classList.add('sender');
        senderDiv.textContent = user;
        msgDiv.appendChild(senderDiv);
    }
    
    const textDiv = document.createElement('div');
    textDiv.textContent = text;
    msgDiv.appendChild(textDiv);
    
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight; // Auto-scroll to bottom
}