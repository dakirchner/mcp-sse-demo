import express, { Request, Response } from 'express';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Store active connections for logging
const connections = new Map<string, { transport: SSEServerTransport; startTime: Date }>();

/**
 * SSE PROTOCOL EXPLANATION:
 * 
 * Server-Sent Events (SSE) is a standard for pushing real-time updates from server to client.
 * Unlike WebSockets (bidirectional), SSE is unidirectional: server → client only.
 * 
 * How SSE works:
 * 1. Client opens persistent HTTP connection via EventSource API
 * 2. Server keeps connection alive and sends events as they occur
 * 3. Each event follows the format:
 *    event: <event-type>
 *    data: <payload>
 *    
 * 4. Client receives events in real-time
 * 
 * For bidirectional communication (like MCP), we combine:
 * - SSE for server → client messages
 * - Regular HTTP POST for client → server messages
 */

// Initialize MCP Server
const server = new Server(
  {
    name: 'sse-demo-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register sample tools to demonstrate MCP functionality
server.setRequestHandler(ListToolsRequestSchema, async () => {
  console.log('📋 [MCP] Client requested tool list');
  return {
    tools: [
      {
        name: 'echo',
        description: 'Echoes back the input text. Demonstrates basic request/response flow.',
        inputSchema: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'The message to echo back',
            },
          },
          required: ['message'],
        },
      },
      {
        name: 'calculate',
        description: 'Performs a simple calculation. Shows parameter handling in MCP.',
        inputSchema: {
          type: 'object',
          properties: {
            operation: {
              type: 'string',
              enum: ['add', 'subtract', 'multiply', 'divide'],
              description: 'The operation to perform',
            },
            a: {
              type: 'number',
              description: 'First number',
            },
            b: {
              type: 'number',
              description: 'Second number',
            },
          },
          required: ['operation', 'a', 'b'],
        },
      },
      {
        name: 'timestamp',
        description: 'Returns the current server timestamp. Demonstrates server-initiated data.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
  console.log(`🔧 [MCP] Tool called: ${request.params.name}`);
  
  const { name, arguments: args } = request.params;

  switch (name) {
    case 'echo': {
      const message = (args as { message: string }).message;
      return {
        content: [
          {
            type: 'text',
            text: `Echo: ${message}`,
          },
        ],
      };
    }

    case 'calculate': {
      const { operation, a, b } = args as {
        operation: 'add' | 'subtract' | 'multiply' | 'divide';
        a: number;
        b: number;
      };

      let result: number;
      switch (operation) {
        case 'add':
          result = a + b;
          break;
        case 'subtract':
          result = a - b;
          break;
        case 'multiply':
          result = a * b;
          break;
        case 'divide':
          if (b === 0) {
            throw new Error('Division by zero');
          }
          result = a / b;
          break;
      }

      return {
        content: [
          {
            type: 'text',
            text: `Result: ${a} ${operation} ${b} = ${result}`,
          },
        ],
      };
    }

    case 'timestamp': {
      const now = new Date();
      return {
        content: [
          {
            type: 'text',
            text: `Current server time: ${now.toISOString()}`,
          },
        ],
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

/**
 * SSE Endpoint: /sse
 * 
 * This endpoint establishes the SSE connection. The client uses EventSource to connect here.
 * The server keeps this connection open and pushes events as needed.
 * 
 * SSE Response Headers:
 * - Content-Type: text/event-stream (tells browser this is SSE)
 * - Cache-Control: no-cache (prevent caching)
 * - Connection: keep-alive (maintain persistent connection)
 */
app.get('/sse', async (req: Request, res: Response) => {
  const clientId = `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  console.log(`\n🔌 [SSE] New connection established: ${clientId}`);
  console.log('   → Setting up SSE transport...');

  /**
   * Create SSE Transport
   * 
   * The SSEServerTransport handles:
   * 1. Formatting JSON-RPC messages as SSE events
   * 2. Managing the response stream
   * 3. Handling connection lifecycle
   * 4. Setting appropriate SSE headers automatically
   * 
   * Note: SSEServerTransport sets these headers internally:
   * - Content-Type: text/event-stream
   * - Cache-Control: no-cache
   * - Connection: keep-alive
   */
  const transport = new SSEServerTransport('/message', res);
  connections.set(clientId, { transport, startTime: new Date() });

  console.log('   → SSE headers sent');
  console.log('   → MCP server connecting to transport...');

  // Connect MCP server to this SSE transport
  await server.connect(transport);

  console.log('   ✅ SSE connection fully established');
  console.log(`   → Client can now receive events via this connection`);
  console.log(`   → Client should POST to /message to send requests`);

  // Handle client disconnect
  req.on('close', () => {
    console.log(`\n❌ [SSE] Connection closed: ${clientId}`);
    const conn = connections.get(clientId);
    if (conn) {
      const duration = Date.now() - conn.startTime.getTime();
      console.log(`   → Connection duration: ${(duration / 1000).toFixed(2)}s`);
      connections.delete(clientId);
    }
  });
});

/**
 * Message Endpoint: POST /message
 * 
 * Since SSE is unidirectional (server → client), clients send messages via HTTP POST.
 * This is where the client sends JSON-RPC requests to the server.
 * 
 * The MCP SDK's SSEServerTransport expects a POST endpoint at the path specified
 * in its constructor ('/message' in this case).
 * 
 * We need to forward the message to the appropriate SSEServerTransport instance
 * so it can be processed by the MCP server.
 * 
 * Note: We use handleMessage() instead of handlePostMessage() because Express
 * has already parsed the body with express.json() middleware. handlePostMessage()
 * expects to read the raw body stream, which is already consumed by Express.
 */
app.post('/message', async (req: Request, res: Response) => {
  console.log('\n📨 [POST] Received message from client');
  console.log('   → Method: POST /message');
  console.log('   → Body:', JSON.stringify(req.body, null, 2));

  /**
   * Forward the message to all active transport instances.
   * In a production system, you would use a session ID to route to the correct transport.
   * For this demo, we forward to all connections (typically there's only one).
   */
  
  let handled = false;
  for (const [clientId, conn] of connections.entries()) {
    try {
      console.log(`   → Forwarding to transport: ${clientId}`);
      await conn.transport.handleMessage(req.body);
      handled = true;
      console.log('   ✅ Message processed successfully');
      res.status(202).end('Accepted');
      return;
    } catch (error) {
      console.error(`   ❌ Failed to process message: ${error}`);
      res.status(400).json({ error: String(error) });
      return;
    }
  }

  if (!handled) {
    console.log('   ⚠️ No active transport found');
    res.status(503).json({ error: 'No active connection' });
  }
});

// Status endpoint for monitoring
app.get('/status', (req: Request, res: Response) => {
  const activeConnections = Array.from(connections.entries()).map(([id, conn]) => ({
    id,
    connectedAt: conn.startTime.toISOString(),
    duration: `${((Date.now() - conn.startTime.getTime()) / 1000).toFixed(2)}s`,
  }));

  res.json({
    server: 'mcp-sse-demo',
    version: '1.0.0',
    uptime: process.uptime(),
    activeConnections: activeConnections.length,
    connections: activeConnections,
  });
});

// Start server
app.listen(port, () => {
  console.log('\n🚀 MCP SSE Demo Server Started');
  console.log('================================');
  console.log(`📍 Server URL: http://localhost:${port}`);
  console.log(`🌐 Web UI: http://localhost:${port}`);
  console.log(`📊 Status: http://localhost:${port}/status`);
  console.log(`\n🔍 SSE Protocol Flow:`);
  console.log(`   1. Client opens SSE connection → GET /sse`);
  console.log(`   2. Server keeps connection alive and sends events`);
  console.log(`   3. Client sends requests → POST /message`);
  console.log(`   4. Server responds via SSE connection`);
  console.log('\n✨ Ready to demonstrate SSE protocol!\n');
});