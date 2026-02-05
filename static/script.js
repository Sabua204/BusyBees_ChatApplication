// Wait for page to load before setting up
document.addEventListener('DOMContentLoaded', function() {
    initializeChat();
});

function initializeChat() {
    // Connect to the server
    const socket = io();

    // Debug: Log connection events
    console.log('Attempting to connect to server...');

    // Get HTML elements
    const statusDiv = document.getElementById('status');
    const nicknameSection = document.getElementById('nickname-section');
    const chatSection = document.getElementById('chat-section');
    const nicknameInput = document.getElementById('nickname-input');
    const nicknameSubmit = document.getElementById('nickname-submit');
    const messageInput = document.getElementById('message-input');
    const sendButton = document.getElementById('send-button');
    const chatMessages = document.getElementById('chat-messages');
    const userCounter = document.getElementById('userCounter');

    let currentNickname = null;

// When connected to server
socket.on('connect', () => {
    console.log('Connected to server!');
    statusDiv.textContent = 'Status: Connected';
    statusDiv.className = 'connected';
});

// Handle connection errors
socket.on('connect_error', (error) => {
    console.error('Connection error:', error);
    statusDiv.textContent = 'Status: Connection Error';
    statusDiv.className = '';
});

// When disconnected from server
socket.on('disconnect', () => {
    statusDiv.textContent = 'Status: Disconnected';
    statusDiv.className = '';
    addMessage('Disconnected from server', true);
});

// When server sends a status message
socket.on('status', (data) => {
    addMessage(data.msg, true);
});

// When server sends a chat message
socket.on('message', (data) => {
    const messageText = data.msg;
    const isOwn = currentNickname && messageText.startsWith(`${currentNickname}:`);
    addMessageWithTimestamp(messageText, false, null, isOwn);
});

// When nickname is successfully set
socket.on('nickname_set', (data) => {
    console.log('Nickname set successfully:', data.nickname);
    currentNickname = data.nickname;
    
    // Show existing users if any
    if (data.existing_users && data.existing_users.length > 0) {
        const usersList = data.existing_users.join(', ');
        addMessage(`Users already in chat: ${usersList}`, true);
    }
    
    nicknameSection.style.display = 'none';
    chatSection.style.display = 'block';
    messageInput.disabled = false;
    sendButton.disabled = false;
    messageInput.focus();
});

socket.on('message_history', (data) => {
    console.log('Loading message history: ', data.messages.length, ' messages');

    chatMessages.innerHTML = '';

    if(data.messages && data.messages.length > 0){
        data.messages.forEach((msg) => {
            const [content, nickname, timestamp, messageType] = msg;

            const isSystem = (messageType === 'system_join' || messageType === 'system_leave');

            let displayText;

            if(isSystem){
                displayText = content;
            }else{
                displayText = `${nickname}: ${content}`;
            }

            addMessageWithTimestamp(displayText, isSystem, timestamp);
        });
    }
});

// When there's an error
socket.on('error', (data) => {
    addMessage('Error: ' + data.msg, true);
});

//real time user counter
socket.on('users_list', (data) =>{
    if(data.users){
        userCounter.textContent = 'Users Online: ' + data.users.length;
    }
});

// Function to get current time in 12-hour format (e.g., 4:14PM)
function getTimestamp() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutesStr}${ampm}`;
}


 function formatTimestamp(isoString) {
     if (!isoString)
         return getTimestamp();
     try {
        const date = new Date(isoString);
         
        let hours = date.getHours();
        let minutes = date.getMinutes();

        let amPM;

        if( hours >= 12){
            amPM = 'PM'
        }else{
            amPM = 'AM'
        }
        
        hours = hours % 12;

        if(hours === 0)
            hours = 12;

        const minutesStr = minutes.toString().padStart(2,"0");

        return `${hours}:${minutesStr}${amPM}`;

     } catch (e) {
         return getTimestamp();
     }
}



// Function to add a message to the chat
function addMessage(text, isSystem) {
    addMessageWithTimestamp(text, isSystem, null);
}

function addMessageWithTimestamp(text, isSystem, timestamp, isOwnMessage = false) {
   
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';

    let timestampStr;

    if(timestamp)
        timestampStr = formatTimestamp(timestamp);
    else
        timestampStr = getTimestamp();

    const sysKeys = ['joined', 'left', 'Connected', 'Disconnected'];

    if(isSystem || sysKeys.some(kw => text.includes(kw)))
        messageDiv.classList.add('system');

    const timestampSpan = document.createElement('span');
    timestampSpan.className = 'timestamp';
    timestampSpan.textContent = timestampStr + ' ';

    const messSpan = document.createElement('span');
    messSpan.textContent = text;

    messageDiv.appendChild(timestampSpan);
    messageDiv.appendChild(messSpan);

    chatMessages.appendChild(messageDiv);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    if(!isSystem && !isOwnMessage){
        const audio = document.getElementById('notification');
        audio.play().catch(() => {
            console.log("notif unable to sound");
        });
    }    

}

// When user clicks "Join Chat" button
nicknameSubmit.addEventListener('click', () => {
    const nickname = nicknameInput.value.trim();
    console.log('Join Chat clicked, nickname:', nickname);
    console.log('Socket connected:', socket.connected);
    
    if (nickname) {
        if (socket.connected) {
            console.log('Sending set_nickname event');
            socket.emit('set_nickname', { nickname: nickname });
        } else {
            alert('Not connected to server. Please wait for connection.');
            console.error('Socket not connected!');
        }
    } else {
        alert('Please enter a nickname');
    }
});

// When user presses Enter in nickname field
nicknameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        nicknameSubmit.click();
    }
});

// When user clicks "Send" button
sendButton.addEventListener('click', sendMessage);

// When user presses Enter in message field
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

// Function to send a message
function sendMessage() {
    const message = messageInput.value.trim();
    if (message) {
        socket.emit('message', { message: message });
        // Don't play sound for own messages - they're already displayed immediately
        messageInput.value = '';
    }
}

    // When page is closing, disconnect from server
    window.addEventListener('beforeunload', () => {
        socket.disconnect();
    });
}