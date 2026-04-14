/**
 * MCP SSE Client Demo
 * 
 * This client demonstrates how to communicate with an MCP server using SSE.
 * It combines:
 * - EventSource API for receiving server messages (SSE)
 * - Fetch API for sending requests to the server (HTTP POST)
 */

let eventSource = null;
let messageCounter = 0;
let sessionId = null;

// DOM elements
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const eventsContainer = document.getElementById('eventsContainer');
const messagesContainer = document.getElementById('messagesContainer');
const autoScrollCheckbox = document.getElementById('autoScroll');

/**
 * Initialize SSE connection when page loads
 */
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Initializing MCP SSE Client');
    connectSSE();
});

/**
 * Establish SSE connection to the server
 * 
 * The EventSource API:
 * - Opens a persistent HTTP connection to the server
 * - Automatically handles reconnection on disconnect
 * - Fires 'message' events when server sends data
 * - Fires 'error' events on connection issues
 */
function connectSSE() {
    console.log('🔌 Connecting to SSE endpoint: /sse');
    
    // Create new EventSource connection
    eventSource = new EventSource('/sse');
    sessionId = Date.now();

    /**
     * Connection opened successfully
     */
    eventSource.addEventListener('open', () => {
        console.log('✅ SSE connection established');
        updateConnectionStatus('connected', 'Connected');
        addEvent('Connection', 'SSE connection established', 'endpoint');
    });

    /**
     * Receive messages from server
     * 
     * SSE messages arrive with format:
     * event: <event-type>
     * data: <payload>
     */
    eventSource.addEventListener('message', (event) => {
        console.log('📨 Received SSE message:', event.data);
        handleSSEMessage(event);
    });

    /**
     * Handle specific event types
     * MCP SDK sends events with type 'message'
     */
    eventSource.addEventListener('message', (event) => {
        console.log('📬 MCP message received');
        addEvent('SSE Event', event.data);
        
        try {
            const data = JSON.parse(event.data);
            addMessage('incoming', data);
        } catch (e) {
            console.error('Failed to parse message:', e);
        }
    });

    /**
     * Handle endpoint event (sent by MCP SDK on connection)
     */
    eventSource.addEventListener('endpoint', (event) => {
        console.log('🎯 Endpoint event:', event.data);
        addEvent('Endpoint', event.data, 'endpoint');
        
        // After receiving endpoint, initialize by getting tool list
        setTimeout(() => {
            console.log('📋 Requesting tool list...');
            sendMessage({
                jsonrpc: '2.0',
                id: generateId(),
                method: 'initialize',
                params: {
                    protocolVersion: '2024-11-05',
                    capabilities: {},
                    clientInfo: {
                        name: 'sse-demo-client',
                        version: '1.0.0',
                    },
                },
            });
        }, 100);
    });

    /**
     * Handle errors and disconnections
     */
    eventSource.addEventListener('error', (event) => {
        console.error('❌ SSE error:', event);
        
        if (eventSource.readyState === EventSource.CLOSED) {
            console.log('🔌 Connection closed');
            updateConnectionStatus('disconnected', 'Disconnected');
            addEvent('Connection', 'SSE connection closed', 'error');
        } else if (eventSource.readyState === EventSource.CONNECTING) {
            console.log('🔄 Reconnecting...');
            updateConnectionStatus('error', 'Reconnecting...');
            addEvent('Connection', 'Reconnecting to server...', 'warning');
        }
    });
}

/**
 * Handle incoming SSE messages
 */
function handleSSEMessage(event) {
    const data = event.data;
    console.log('Processing message:', data);
}

/**
 * Send a message to the server via HTTP POST
 * 
 * Since SSE is unidirectional (server → client), we use regular
 * HTTP POST to send messages from client → server.
 */
async function sendMessage(message) {
    console.log('📤 Sending message to server:', message);
    
    try {
        // Add to message inspector
        addMessage('outgoing', message);
        
        // Send via POST to /message endpoint
        const response = await fetch('/message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message),
        });

        console.log(`✅ Message sent, response: ${response.status}`);
        addEvent('POST Request', JSON.stringify(message, null, 2));
        
    } catch (error) {
        console.error('❌ Failed to send message:', error);
        addEvent('Error', `Failed to send message: ${error.message}`, 'error');
    }
}

/**
 * Tool invocation functions
 */

function callEcho() {
    const message = document.getElementById('echoInput').value;
    console.log('🔧 Calling echo tool with:', message);
    
    sendMessage({
        jsonrpc: '2.0',
        id: generateId(),
        method: 'tools/call',
        params: {
            name: 'echo',
            arguments: {
                message: message,
            },
        },
    });
}

function callCalculate() {
    const a = parseFloat(document.getElementById('calcA').value);
    const b = parseFloat(document.getElementById('calcB').value);
    const operation = document.getElementById('calcOp').value;
    
    console.log(`🔧 Calling calculate tool: ${a} ${operation} ${b}`);
    
    sendMessage({
        jsonrpc: '2.0',
        id: generateId(),
        method: 'tools/call',
        params: {
            name: 'calculate',
            arguments: {
                operation: operation,
                a: a,
                b: b,
            },
        },
    });
}

function callTimestamp() {
    console.log('🔧 Calling timestamp tool');
    
    sendMessage({
        jsonrpc: '2.0',
        id: generateId(),
        method: 'tools/call',
        params: {
            name: 'timestamp',
            arguments: {},
        },
    });
}

/**
 * UI Helper Functions
 */

function updateConnectionStatus(status, text) {
    statusIndicator.className = `status-indicator ${status}`;
    statusText.textContent = text;
}

function addEvent(type, data, className = '') {
    // Remove placeholder if it exists
    const placeholder = eventsContainer.querySelector('.event-placeholder');
    if (placeholder) {
        placeholder.remove();
    }

    const eventDiv = document.createElement('div');
    eventDiv.className = `event ${className}`;
    
    const time = new Date().toLocaleTimeString();
    
    eventDiv.innerHTML = `
        <div class="event-header">
            <span class="event-type">${type}</span>
            <span class="event-time">${time}</span>
        </div>
        <div class="event-data">${escapeHtml(data)}</div>
    `;
    
    eventsContainer.appendChild(eventDiv);
    
    if (autoScrollCheckbox.checked) {
        eventsContainer.scrollTop = eventsContainer.scrollHeight;
    }
}

function addMessage(direction, data) {
    // Remove placeholder if it exists
    const placeholder = messagesContainer.querySelector('.message-placeholder');
    if (placeholder) {
        placeholder.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    
    const time = new Date().toLocaleTimeString();
    const directionLabel = direction === 'outgoing' ? '→ Outgoing (POST)' : '← Incoming (SSE)';
    
    messageDiv.innerHTML = `
        <div class="message-header">
            <span class="message-direction ${direction}">${directionLabel}</span>
            <span class="message-time">${time}</span>
        </div>
        <div class="message-content">
            <pre>${JSON.stringify(data, null, 2)}</pre>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    
    if (autoScrollCheckbox.checked) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

function clearEvents() {
    eventsContainer.innerHTML = `
        <div class="event-placeholder">
            <p>Events cleared</p>
            <p class="hint">Try calling a tool to see SSE messages</p>
        </div>
    `;
}

function clearMessages() {
    messagesContainer.innerHTML = `
        <div class="message-placeholder">
            <p>Messages cleared</p>
        </div>
    `;
}

function generateId() {
    return `msg-${++messageCounter}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Cleanup on page unload
 */
window.addEventListener('beforeunload', () => {
    if (eventSource) {
        console.log('🔌 Closing SSE connection');
        eventSource.close();
    }
});

// Make functions available globally for inline onclick handlers
window.callEcho = callEcho;
window.callCalculate = callCalculate;
window.callTimestamp = callTimestamp;
window.clearEvents = clearEvents;
window.clearMessages = clearMessages;