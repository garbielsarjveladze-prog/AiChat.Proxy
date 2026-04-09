// AiChat Proxy Server — Gemini Edition
// Deploy FREE on Render.com
// Set environment variable: API_KEY = your Gemini API key (AIza...)

const http  = require("http");
const https = require("https");

const PORT    = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || "AIzaSyAmaM9sJXlSJmV6WpEjpI_BXOIXSNGmnzU";

const BAD_WORDS = [
  "fuck","shit","bitch","ass","damn","crap","piss","cock","dick","pussy",
  "bastard","whore","slut","nigger","nigga","faggot","retard","cunt","twat",
  "kys","rape","molest","pedophile","porn","sex","nude","naked","suicide",
  "self harm","drugs","weed","cocaine","kill yourself","terrorist","bomb"
];

function containsBadWord(text) {
  const lower = text.toLowerCase();
  return BAD_WORDS.some(w => lower.includes(w));
}

function setCORS(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

const server = http.createServer((req, res) => {
  setCORS(res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  if (req.method === "POST" && req.url === "/chat") {
    let body = "";
    req.on("data", chunk => { body += chunk.toString(); });
    req.on("end", () => {
      let parsed;
      try { parsed = JSON.parse(body); }
      catch { res.writeHead(400, {"Content-Type":"application/json"}); return res.end(JSON.stringify({error:"Invalid JSON"})); }

      const { message, history, username } = parsed;

      if (!message || containsBadWord(message)) {
        res.writeHead(200, {"Content-Type":"application/json"});
        return res.end(JSON.stringify({ reply: "Please keep things friendly! I cannot respond to that.", flagged: true }));
      }

      const contents = [];
      if (Array.isArray(history)) {
        for (const h of history.slice(-10)) {
          if (h.role && h.content) {
            contents.push({ role: h.role === "assistant" ? "model" : "user", parts: [{text: h.content}] });
          }
        }
      }
      contents.push({ role: "user", parts: [{text: message}] });

      const payload = JSON.stringify({
        contents: contents,
        systemInstruction: {
          parts: [{ text: `You are AiChat, a smart friendly AI assistant inside a Roblox game. The player username is: ${username || "Player"}. Keep replies SHORT (2-4 sentences). Be warm and fun. NEVER say anything inappropriate, violent, sexual, or related to self-harm. Never pretend to be human.` }]
        },
        generationConfig: { maxOutputTokens: 200, temperature: 0.85 }
      });

      const options = {
        hostname: "generativelanguage.googleapis.com",
        path: `/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`,
        method: "POST",
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }
      };

      const apiReq = https.request(options, apiRes => {
        let data = "";
        apiRes.on("data", chunk => { data += chunk; });
        apiRes.on("end", () => {
          try {
            const json = JSON.parse(data);
            let reply = json?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I could not respond right now.";
            if (containsBadWord(reply)) reply = "I cannot say that! Ask me something else.";
            res.writeHead(200, {"Content-Type":"application/json"});
            res.end(JSON.stringify({ reply, flagged: false }));
          } catch(e) {
            res.writeHead(500, {"Content-Type":"application/json"});
            res.end(JSON.stringify({ error: "Failed to parse Gemini response" }));
          }
        });
      });

      apiReq.on("error", err => { res.writeHead(500, {"Content-Type":"application/json"}); res.end(JSON.stringify({error: err.message})); });
      apiReq.write(payload);
      apiReq.end();
    });
  } else {
    res.writeHead(404); res.end("Not found");
  }
});

server.listen(PORT, () => console.log(`AiChat Gemini proxy running on port ${PORT}`));
