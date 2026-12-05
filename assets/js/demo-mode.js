/*
 * Demo mode for the static frontend.
 *
 * The pages in this repo are snapshots of the real Flask templates rendered with
 * synthetic data. This script stands in for the backend: it intercepts the
 * fetch() calls the pages make and answers them in the browser, so every button
 * works on GitHub Pages with no server. Nothing leaves the browser.
 *
 * Endpoints mocked (same contract as the Flask app):
 *   POST /chatbot/message              rule-based support bot
 *   POST /api/predict                  voice complaint -> emotion (simulated)
 *   DELETE /withdraw_complaint/:id     student withdraws a complaint
 *   POST /admin/update_status/:id      admin changes complaint status
 *   POST /send_reply/:id               admin replies to a student
 *   POST /update_alert_status/:id      admin marks an alert as read
 */
(function () {
  "use strict";

  const FULLSTACK_URL = "https://github.com/Rania-k/voice-emotion-complaints-fullstack";
  const EMOTIONS = ["angry", "fear", "happy", "neutral", "sad"];
  const STATUSES = ["open", "in_progress", "resolved", "closed"];

  // ---------- helpers ----------
  const json = (body, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), {
      status, headers: { "Content-Type": "application/json" },
    }));
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const priorityFor = (e) => (["angry", "fear", "sad"].includes(e) ? "high" : e === "neutral" ? "medium" : "low");

  // Same rules as chatbot_message() in app/routes/main_routes.py
  function botReply(text) {
    const m = (text || "").toLowerCase();
    const any = (words) => words.some((w) => m.includes(w));
    if (any(["hi", "hello", "hey", "salam", "good morning", "good evening", "assalamualaikum"]))
      return "👋 **Hi there!** I'm here to support your emotional wellbeing and help you raise voice complaints to Student Affairs (SA).\n\n**Quick guide to start:**\n🎤 Tap the **microphone** to record your message (max 3 minutes).\n📤 It'll be automatically submitted once you stop recording.\n\nNeed help? Just type *'how'* or *'guide'*.";
    if (any(["i submitted", "i recorded", "i sent", "done recording"]))
      return "✅ **Awesome! Your voice recording has been received.**\n\n📌 Our Student Affairs (SA) team will review it shortly.\n🕒 You can track the progress under the **Complaint Status** tab.";
    if (any(["status", "check my complaint", "update", "progress", "case status", "resolved"]))
      return "📍 **To check your complaint status:**\n1. Go to the **Complaint Status** tab on the sidebar.\n2. Find your complaint ID to see updates like *In Progress*, *Resolved*, or *Closed*.";
    if (any(["help", "how", "guide", "instructions", "steps", "support"]))
      return "🧭 **Need help? Here's how to submit a voice complaint:**\n\n🔴 Tap the **mic** button.\n🎙️ Record your voice clearly (max 3 minutes).\n📤 When you stop, it's auto-submitted to SA.";
    if (any(["thank", "appreciate", "grateful"]))
      return "🤗 **You're most welcome!**\n\nI'm always here if you need help or have something to share 💙";
    if (any(["no reply", "waiting", "ignored", "not solved", "no response", "too long", "no update"]))
      return "😟 I'm really sorry you're feeling that way.\n\nYour concern matters. The SA team reviews each complaint carefully.\nYou can check updates under the **Complaint Status** tab.";
    return "🤖 I'm here to support you with submitting complaints and emotional wellbeing.\n\nTry saying:\n- *Hi* or *Hello*\n- *How do I check my case status?*\n- *Help me record a message*";
  }

  // Simulated model output. The real app runs the 1D-CNN on the server.
  function fakePrediction() {
    const primary = EMOTIONS[Math.floor(Math.random() * EMOTIONS.length)];
    const raw = Object.fromEntries(EMOTIONS.map((e) => [e, Math.random() * 0.25]));
    raw[primary] = 0.6 + Math.random() * 0.35;
    const total = Object.values(raw).reduce((a, b) => a + b, 0);
    const probs = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, +(v / total).toFixed(4)]));
    return { primary, probs };
  }

  // ---------- fetch interceptor ----------
  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init = {}) {
    const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
    const path = url.pathname.replace(/^.*?(\/(?:chatbot|api|withdraw_complaint|admin|send_reply|update_alert_status)\b)/, "$1");
    const method = (init.method || "GET").toUpperCase();
    const body = () => { try { return JSON.parse(init.body || "{}"); } catch { return {}; } };
    let m;

    if (path === "/chatbot/message" && method === "POST") {
      await delay(500);
      return json({ reply: botReply(body().message) });
    }
    if (path === "/api/predict" && method === "POST") {
      await delay(1800); // feels like upload + inference
      const { primary, probs } = fakePrediction();
      return json({ status: "success", emotion: primary, confidence_scores: probs,
                    priority: priorityFor(primary), complaint_id: 1000 + Math.floor(Math.random() * 900),
                    demo: true });
    }
    if ((m = path.match(/^\/withdraw_complaint\/(\d+)$/)) && method === "DELETE") {
      await delay(300);
      return json({ message: "Complaint withdrawn successfully" });
    }
    if ((m = path.match(/^\/admin\/update_status\/(\d+)$/))) {
      const status = body().status;
      if (!STATUSES.includes(status)) return json({ error: "Invalid status" }, 400);
      await delay(300);
      return json({ message: "Status updated successfully" });
    }
    if ((m = path.match(/^\/send_reply\/(\d+)$/))) {
      if (!(body().reply || "").trim()) return json({ error: "Reply text cannot be empty" }, 400);
      await delay(300);
      return json({ message: "Reply saved" });
    }
    if ((m = path.match(/^\/update_alert_status\/(\d+)$/))) {
      await delay(200);
      return json({ success: true, message: "Alert status updated." });
    }
    return realFetch(input, init);
  };

  // ---------- forms (no server to post to) ----------
  document.addEventListener("submit", (e) => {
    const form = e.target;
    const kind = form.dataset.demoForm || form.id;
    const email = (form.querySelector('[name="email"]') || {}).value || "";
    if (kind === "login" || kind === "loginForm") {
      e.preventDefault(); e.stopImmediatePropagation();
      const isAdmin = /admin/i.test(email) || /admin-login/.test(location.pathname);
      location.href = isAdmin ? "admin-dashboard.html" : "dashboard.html";
    } else if (kind === "registerForm") {
      e.preventDefault(); e.stopImmediatePropagation();
      toast("Demo: account not really created. Taking you to the login page.");
      setTimeout(() => (location.href = "login.html"), 1400);
    } else if (kind === "profile") {
      e.preventDefault(); e.stopImmediatePropagation();
      toast("Demo: profile changes are not saved.");
    }
  }, true);

  // ---------- demo banner ----------
  function toast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;" +
      "background:#1f2937;color:#fff;padding:10px 16px;border-radius:10px;font:14px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.25)";
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  window.demoToast = toast;

  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("a");
    bar.href = FULLSTACK_URL;
    bar.target = "_blank";
    bar.rel = "noopener";
    bar.innerHTML = "🧪 <b>Demo mode</b>: synthetic data, simulated model, nothing is stored. " +
      "<u>See the full-stack app →</u>";
    bar.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99998;max-width:340px;" +
      "background:rgba(17,24,39,.92);color:#f9fafb;padding:8px 12px;border-radius:10px;" +
      "font:12px/1.4 system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.2)";
    document.body.appendChild(bar);
  });
})();
