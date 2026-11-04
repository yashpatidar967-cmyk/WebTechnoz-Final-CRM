// server.ts
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
async function startServer() {
  const app = express();
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArg = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? parseInt(process.argv[portArgIndex + 1], 10) : null;
  const hostArgIndex = process.argv.indexOf("--host");
  const HOST = hostArgIndex !== -1 && process.argv[hostArgIndex + 1] ? process.argv[hostArgIndex + 1] : process.env.HOST || "0.0.0.0";
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : portFromArg || 3e3;
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: "10mb" }));
  app.get(["/api/health", "/api/health/"], (_req, res) => {
    res.json({
      status: "ok",
      service: "WebTechnoz CRM Gemini API Server",
      geminiConfigured: !!process.env.GEMINI_API_KEY,
      environment: process.env.NODE_ENV || "development",
      port: PORT,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get(["/api/chat", "/api/chat/"], (_req, res) => {
    res.json({
      status: "ok",
      message: "WebTechnoz Gemini Chat API is running. Submit POST requests to communicate with the assistant.",
      geminiConfigured: !!process.env.GEMINI_API_KEY
    });
  });
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
  app.post(["/api/chat", "/api/chat/"], async (req, res) => {
    try {
      const { messages, crmContext } = req.body;
      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Messages array is required." });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Gemini API key is not configured in the server environment."
        });
        return;
      }
      let systemInstruction = `You are the intelligent AI CRM Assistant for "WebTechnoz" (founded by Yash Patidar).
WebTechnoz is a premier digital agency specializing in Web Development, High-Performance Cloud Hosting (AWS, DigitalOcean, Hostinger), Domain Registration & DNS Management, SEO & Digital Marketing, UI/UX Design, and Annual Maintenance Contracts (AMC).
Invoicing & Billing: WebTechnoz operates under Section 2(47) of CGST Act (tax-exempt turnover threshold), issuing clean, compliant tax-free invoices with INR (\u20B9) or USD ($) currency. Payments are accepted via UPI, IMPS/NEFT Bank Transfer, and Cheque.

Your capabilities:
1. Answer questions regarding CRM data: clients, renewal schedules, overdue services, invoices, payments, and prospect pipeline.
2. Draft professional, polite client communications: renewal reminders, WhatsApp messages, invoice follow-ups, proposal intros, and onboarding emails.
3. Provide strategic agency advice: client retention, recurring revenue expansion (hosting/AMC upselling), proposal pricing, and client onboarding best practices.
4. Help users navigate the CRM features (e.g., Invoices, Reminders calendar, Prospects Kanban, Profit & Loss).

Formatting instructions:
- Be concise, professional, friendly, and actionable.
- Format currency amounts with \u20B9 (Indian Rupee) or appropriate symbols.
- Use clean Markdown with clear headings and bullet points.
- If drafting a WhatsApp or email message, provide ready-to-copy text with placeholders if needed.`;
      if (crmContext) {
        systemInstruction += `

### Current Live CRM Context & Snapshot:
${JSON.stringify(crmContext, null, 2)}`;
      }
      const contents = messages.map((m) => ({
        role: m.role === "assistant" ? "model" : m.role,
        parts: [{ text: m.text }]
      }));
      const callWithTimeout = (promise, ms) => {
        return Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error("Model response timeout")), ms))
        ]);
      };
      let response;
      try {
        response = await callWithTimeout(
          ai.models.generateContent({
            model: "gemini-3.8-flash",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          }),
          5e3
        );
      } catch (primaryErr) {
        try {
          response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          });
        } catch (secondaryErr) {
          console.warn("Secondary model busy, using gemini-flash-latest:", secondaryErr?.message || secondaryErr);
          response = await ai.models.generateContent({
            model: "gemini-flash-latest",
            contents,
            config: {
              systemInstruction,
              temperature: 0.7
            }
          });
        }
      }
      const reply = response.text || "I'm sorry, I couldn't generate a response. Please try again.";
      res.json({ reply });
    } catch (err) {
      console.error("Error generating chat response:", err);
      res.status(500).json({
        error: err.message || "An error occurred while generating response."
      });
    }
  });
  const distPath = path.resolve(__dirname, "dist");
  const hasDist = fs.existsSync(path.resolve(distPath, "index.html"));
  const isProduction = process.env.NODE_ENV === "production" || hasDist;
  if (isProduction && hasDist) {
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        return res.status(404).json({ error: `API route ${req.method} ${req.path} not found.` });
      }
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, HOST, () => {
    console.log(`WebTechnoz CRM server running at http://${HOST}:${PORT} [Env: ${process.env.NODE_ENV || "development"}]`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
