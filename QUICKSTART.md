# Quick Start Guide

## Installation & Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Build the project**:
   ```bash
   npm run build
   ```

3. **Start the server**:
   ```bash
   npm start
   ```

4. **Open your browser**:
   Navigate to `http://localhost:3000`

## What to Expect

When you open the web UI, you'll see:

1. **Connection Status** - Shows when the SSE connection is established
2. **SSE Protocol Info** - Left sidebar explaining how SSE works
3. **Tool Panel** - Three interactive tools to test
4. **Live Event Stream** - Shows all SSE events in real-time
5. **Message Inspector** - Displays formatted JSON-RPC messages

## Try It Out

### Test the Echo Tool
1. Type a message in the Echo tool input
2. Click "Call Echo"
3. Watch the event log show:
   - Your POST request to `/message`
   - The SSE response from the server
4. See the formatted JSON-RPC in the message inspector

### Test the Calculator
1. Enter two numbers and select an operation
2. Click "Calculate"
3. Observe the parameter handling in action

### Test the Timestamp
1. Simply click "Get Timestamp"
2. See the server return current time

## Understanding the Flow

Each tool invocation follows this pattern:

```
Client                          Server
  |                               |
  |------ POST /message --------->|  (1) Client sends JSON-RPC request
  |                               |
  |                               |  (2) Server processes request
  |                               |
  |<----- SSE event -------------|  (3) Server sends response via SSE
  |                               |
```

## Server Console

Check your terminal where the server is running. You'll see detailed logs:

- `🔌 [SSE]` - SSE connection events
- `📨 [POST]` - HTTP POST requests
- `🔧 [MCP]` - Tool invocations
- `📋 [MCP]` - Protocol messages

## Browser DevTools

Open DevTools (F12) and:

1. **Console Tab**: See client-side logging
2. **Network Tab**: 
   - Filter by "EventSource" to see the SSE connection
   - Look for `/sse` (persistent connection)
   - Look for `/message` (POST requests)

## Troubleshooting

### Port Already in Use
If port 3000 is busy, edit `src/server.ts`:
```typescript
const port = 3001; // Change to any available port
```

### Connection Issues
- Ensure the server is running
- Check browser console for errors
- Verify firewall isn't blocking localhost:3000

### Build Errors
- Run `npm install` again
- Delete `node_modules` and `dist` folders, then reinstall
- Ensure you have Node.js 18+ installed

## Next Steps

After trying the demo:

1. **Read the code**: Start with `src/server.ts` to see how SSE transport works
2. **Modify tools**: Add your own MCP tools
3. **Enhance UI**: Customize the web interface
4. **Experiment**: Try breaking the connection, sending malformed messages, etc.

## Learning Resources

- Check out the detailed comments in `src/server.ts`
- Read `README.md` for more in-depth explanation
- Visit [MCP Documentation](https://modelcontextprotocol.io)
- Explore the [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)

---

**Have fun exploring SSE and MCP! 🚀**