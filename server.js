const http = require('http');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const P = require('pino');

const PORT = process.env.PORT || 3000;

// Front-end HTML interface
const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Baileys WhatsApp Pairing Code</title>
    <style>
        body { font-family: Arial, sans-serif; background: #f4f4f9; padding: 20px; color: #333; }
        .container { max-width: 500px; margin: auto; background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        input, button { width: 100%; padding: 10px; margin-top: 10px; margin-bottom: 15px; border-radius: 4px; border: 1px solid #ccc; box-sizing: border-box; }
        button { background: #25D366; color: white; border: none; font-weight: bold; cursor: pointer; }
        button:hover { background: #128C7E; }
        #pairingCode { font-size: 26px; font-weight: bold; text-align: center; letter-spacing: 3px; color: #075E54; margin-top: 15px; background: #e5ffed; padding: 10px; border-radius: 4px; word-break: break-all; }
    </style>
</head>
<body>
    <div class="container">
        <h2>WhatsApp Baileys Pair Code</h2>
        <p>Enter your WhatsApp phone number with country code (e.g., <code>1234567890</code> without the `+` sign):</p>
        
        <label for="phoneNumber"><strong>WhatsApp Number:</strong></label>
        <input type="text" id="phoneNumber" placeholder="1234567890">
        
        <button onclick="requestPairingCode()">Generate Pair Code</button>
        
        <div id="pairingCode"></div>
    </div>

    <script>
        async function requestPairingCode() {
            const phoneNumber = document.getElementById('phoneNumber').value.trim();
            const codeContainer = document.getElementById('pairingCode');
            
            if (!phoneNumber) {
                alert('Please enter a valid WhatsApp number.');
                return;
            }

            codeContainer.innerText = 'Requesting code from WhatsApp...';

            try {
                const response = await fetch('/pair', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phoneNumber })
                });
                const data = await response.json();
                if (data.success) {
                    codeContainer.innerText = data.code;
                } else {
                    codeContainer.innerText = 'Error: ' + data.message;
                }
            } catch (err) {
                codeContainer.innerText = 'Failed to connect to server.';
            }
        }
    </script>
</body>
</html>`;

// Function to handle real Baileys connection and pairing code generation
async function generateBaileysPairCode(phoneNumber, res) {
    try {
        const { state, saveCreds } = await useMultiFileAuthState('./auth_info');
        
        const sock = makeWASocket({
            auth: state,
            printQRInTerminal: false,
            logger: P({ level: 'silent' })
        });

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', (update) => {
            const { connection } = update;
            if (connection === 'open') {
                console.log('WhatsApp connection successfully opened!');
            }
        });

        // Ensure socket is ready before requesting the pairing code
        if (!sock.authState.creds.registered) {
            // Slight delay to allow socket initialization
            setTimeout(async () => {
                try {
                    const code = await sock.requestPairingCode(phoneNumber);
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true, code: code }));
                } catch (err) {
                    res.writeHead(500, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, message: err.message }));
                }
            }, 3000);
        } else {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Device is already registered/authenticated.' }));
        }

    } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: error.message }));
    }
}

// Create HTTP Server
const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(htmlContent);
    } 
    else if (req.method === 'POST' && req.url === '/pair') {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
        });
        req.on('end', () => {
            try {
                const { phoneNumber } = JSON.parse(body);
                
                if (!phoneNumber) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    return res.end(JSON.stringify({ success: false, message: 'Phone number is required.' }));
                }

                // Call real Baileys pairing code function
                generateBaileysPairCode(phoneNumber, res);

            } catch (error) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, message: 'Invalid JSON payload.' }));
            }
        });
    } 
    else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Route Not Found');
    }
});

server.listen(PORT, () => {
    console.log(`Baileys Server running at http://localhost:${PORT}`);
});
