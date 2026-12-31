(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const connect = document.querySelector("polli-connect");
  const MODEL = "openai/gpt-5.4-nano";
  const TICKETS = [
    {
      method: "POST",
      path: "/apology",
      title: "The report arrived late.",
      detail: "The client expected the report at 09:00. It arrived at 11:40. Write the apology the client will read.",
      constraints: ["Exactly three sentences", "Do not use the word “sorry”", "The final sentence must name a concrete next step"],
    },
    {
      method: "POST",
      path: "/slogan",
      title: "The rooftop garden needs a line.",
      detail: "Write a slogan for a small rooftop garden that is trying to attract office workers at lunchtime.",
      constraints: ["Exactly six words", "Include at least one verb", "No exclamation mark", "Mention the sky"],
    },
    {
      method: "POST",
      path: "/status",
      title: "The demo moved.",
      detail: "Explain to the team why Tuesday's demo is delayed and when it will happen instead.",
      constraints: ["Exactly three bullets", "Each bullet must be under twelve words", "Mention one dependency", "End with a revised date"],
    },
    {
      method: "GET",
      path: "/excuse",
      title: "The plant missed the meeting.",
      detail: "The office plant was absent from the 10:00 planning meeting. Write the explanation the calendar needs.",
      constraints: ["One sentence only", "Exactly fourteen words", "Do not use the letter “e”", "Mention the plant"],
    },
    {
      method: "PATCH",
      path: "/subject",
      title: "The subject line needs a rewrite.",
      detail: "Rewrite this email subject: “Important update about the thing we discussed.” Keep the meaning but make it useful.",
      constraints: ["Exactly four words", "Sentence case", "No colon", "Do not use the word “thing”"],
    },
    {
      method: "POST",
      path: "/handoff",
      title: "The handoff has one gap.",
      detail: "Write a handoff note for the next shift. The open issue is that nobody knows who owns the final approval.",
      constraints: ["Exactly two sentences", "Name the owner as “unassigned”", "Ask one direct question", "No bullet points"],
    },
  ];

  const response = $("response");
  const send = $("send");
  const status = $("status");
  const queueStatus = $("queue-status");
  const pointsStatus = $("points-status");
  const method = $("method");
  const endpoint = $("endpoint");
  const requestTitle = $("request-title");
  const requestDetail = $("request-detail");
  const constraints = $("constraints");
  const responseForm = $("response-form");
  const audit = $("audit");
  const auditTitle = $("audit-title");
  const auditState = $("audit-state");
  const auditNote = $("audit-note");
  const violations = $("violations");
  const auditPoints = $("audit-points");
  const next = $("next");
  const auditStatus = $("audit-status");
  const final = $("final");
  const finalTitle = $("final-title");
  const finalRank = $("final-rank");
  const finalScore = $("final-score");
  const again = $("again");
  const restart = $("restart");

  let apiKey = "";
  let busy = false;
  let tickets = [];
  let ticketIndex = 0;
  let points = 0;
  let currentTicket = null;
  let auditMode = "pass";

  function clean(value, limit = 600) {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    const chars = [...text];
    return chars.length > limit ? chars.slice(0, limit).join("") : text;
  }

  function list(value) {
    if (!Array.isArray(value)) return [];
    return value.map((item) => clean(item, 180)).filter(Boolean).slice(0, 8);
  }

  function extractJson(raw) {
    const text = String(raw ?? "")
      .replace(/```(?:json)?/gi, "")
      .replace(/```/g, "")
      .trim();
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first < 0 || last <= first) throw new Error("The audit was not readable. Try again.");
    try {
      return JSON.parse(text.slice(first, last + 1));
    } catch {
      throw new Error("The audit was not valid JSON. Try again.");
    }
  }

  function setStatus(el, message, isError = false) {
    el.textContent = message;
    el.classList.toggle("is-error", isError);
  }

  function setBusy(value) {
    busy = value;
    document.body.setAttribute("aria-busy", String(value));
    send.disabled = value || !apiKey;
    next.disabled = value;
    again.disabled = value;
    restart.disabled = value;
  }

  function syncConnection() {
    apiKey = clean(connect?.apiKey, 200);
    $("connect-note").textContent = apiKey
      ? "Connected. Your balance, your shift."
      : "Your balance, your shift.";
    setBusy(busy);
    if (apiKey && !busy && status.textContent === "Connect with Pollinations to begin.") {
      setStatus(status, "Connected. Awaiting the first request.");
    }
  }

  function shuffled(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function updateOps() {
    queueStatus.textContent = points > 0 && ticketIndex >= tickets.length
      ? "shift closed"
      : "queue " + String(Math.min(ticketIndex + 1, tickets.length)).padStart(2, "0") + " / 03";
    pointsStatus.textContent = "score " + points + " / 9";
  }

  function updateTicket() {
    currentTicket = tickets[ticketIndex];
    method.textContent = currentTicket.method;
    endpoint.textContent = currentTicket.path;
    requestTitle.textContent = currentTicket.title;
    requestDetail.textContent = currentTicket.detail;
    constraints.textContent = "";
    for (const item of currentTicket.constraints) {
      const li = document.createElement("li");
      li.textContent = item;
      constraints.appendChild(li);
    }
    response.value = "";
    responseForm.hidden = false;
    audit.hidden = true;
    final.hidden = true;
    setStatus(status, apiKey ? "SUPERVISOR-7 is waiting for your response." : "Connect with Pollinations to begin.");
    setStatus(auditStatus, "");
    updateOps();
    response.focus();
  }

  function resetShift() {
    tickets = shuffled(TICKETS).slice(0, 3);
    ticketIndex = 0;
    points = 0;
    currentTicket = null;
    auditMode = "pass";
    restart.hidden = true;
    setBusy(false);
    updateTicket();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function callAudit(text) {
    if (!apiKey) throw new Error("Connect with Pollinations first.");
    const constraintText = currentTicket.constraints
      .map((item, index) => (index + 1) + ". " + item)
      .join("\n");
    let res;
    try {
      res = await fetch("https://gen.pollinations.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + apiKey,
        },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0.4,
          max_tokens: 420,
          messages: [
            {
              role: "system",
              content: "You are SUPERVISOR-7, an exacting but fair AI supervisor in a playful role-reversal game. The human is your endpoint. Audit the submitted response against every constraint exactly. Count words and sentences carefully. Never insult or threaten the player. Return only valid JSON.",
            },
            {
              role: "user",
              content: [
                "Request: " + currentTicket.method + " " + currentTicket.path,
                "Task: " + currentTicket.title,
                "Detail: " + currentTicket.detail,
                "Constraints:",
                constraintText,
                "",
                "Human's response:",
                text,
                "",
                "Return ONLY valid JSON with exactly these keys:",
                '{"status":"pass" or "revise","violations":["exact failed constraint", "..."],"note":"one supervisor note, max 40 words","points":0-3}',
                "Use pass only when every constraint is satisfied. points must be 3 for a clean pass, 1-2 for a pass with a small reservation, and 0 for a revise. If status is revise, violations must list the concrete failures. No markdown, no extra keys.",
              ].join("\n"),
            },
          ],
        }),
      });
    } catch {
      throw new Error("SUPERVISOR-7 could not be reached. Check your connection and try again.");
    }
    let data = {};
    try {
      data = await res.json();
    } catch {
      throw new Error("The supervisor returned an unreadable audit.");
    }
    if (!res.ok) {
      const message = data?.error?.message || data?.message;
      throw new Error(message || "The audit failed (HTTP " + res.status + ").");
    }
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("The supervisor returned an empty audit.");
    return content;
  }

  function renderAudit(data) {
    const state = data.status === "pass" ? "pass" : data.status === "revise" ? "revise" : null;
    if (!state) throw new Error("The supervisor did not return a clear result. Try again.");
    const failed = list(data.violations);
    const note = clean(data.note, 320);
    const awarded = Math.max(0, Math.min(3, Math.round(Number(data.points))));
    if (!note || !Number.isFinite(awarded)) {
      throw new Error("The supervisor's audit was incomplete. Try again.");
    }
    auditMode = state;
    auditState.textContent = state === "pass" ? "PASS" : "REVISE";
    auditState.classList.toggle("revise", state === "revise");
    auditTitle.textContent = state === "pass" ? "Response accepted." : "Response returned.";
    auditNote.textContent = note;
    auditPoints.textContent = state === "pass" ? String(awarded) : "0";
    violations.textContent = "";
    if (state === "revise" && failed.length === 0) {
      failed.push("The response did not satisfy the request.");
    }
    if (state === "pass" && failed.length === 0) {
      points += awarded;
    }
    for (const item of failed) {
      const li = document.createElement("li");
      li.textContent = item;
      violations.appendChild(li);
    }
    next.textContent = state === "pass"
      ? ticketIndex + 1 >= tickets.length ? "See performance review" : "Next request"
      : "Edit response";
    responseForm.hidden = true;
    audit.hidden = false;
    restart.hidden = false;
    updateOps();
    audit.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showFinal() {
    const rank = points >= 8
      ? "Promoted to Human Lead"
      : points >= 6
        ? "Endpoint remains online"
        : points >= 3
          ? "Performance review scheduled"
          : "Escalated to HR";
    finalTitle.textContent = "Performance review filed.";
    finalRank.textContent = rank;
    finalScore.textContent = "TOTAL " + points + " / 9 · " + tickets.length + " requests processed";
    queueStatus.textContent = "shift closed";
    pointsStatus.textContent = "score " + points + " / 9";
    responseForm.hidden = true;
    audit.hidden = true;
    final.hidden = false;
    restart.hidden = true;
    again.hidden = false;
    final.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function sendResponse(event) {
    event.preventDefault();
    if (!currentTicket || busy) return;
    const text = clean(response.value, 700);
    if (!apiKey) {
      setStatus(status, "Connect with Pollinations first — the button is at the top right.", true);
      connect?.focus?.();
      return;
    }
    if (text.length < 6) {
      setStatus(status, "The endpoint needs a real response before sending.", true);
      response.focus();
      return;
    }
    setBusy(true);
    setStatus(status, "SUPERVISOR-7 is auditing...");
    try {
      const raw = await callAudit(text);
      renderAudit(extractJson(raw));
      setStatus(status, "");
    } catch (error) {
      setStatus(status, error.message || "The audit could not run. Try again.", true);
    } finally {
      setBusy(false);
    }
  }

  function advance() {
    if (auditMode === "revise") {
      audit.hidden = true;
      responseForm.hidden = false;
      setStatus(status, "Revise the response and send again.");
      response.focus();
      response.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (ticketIndex + 1 >= tickets.length) {
      showFinal();
      return;
    }
    ticketIndex += 1;
    updateTicket();
    window.scrollTo({ top: document.querySelector(".opsbar").offsetTop - 18, behavior: "smooth" });
  }

  connect?.addEventListener("change", syncConnection);
  window.addEventListener("load", syncConnection);
  if (window.customElements?.whenDefined) {
    window.customElements.whenDefined("polli-connect").then(syncConnection).catch(() => {});
  }
  responseForm.addEventListener("submit", sendResponse);
  next.addEventListener("click", advance);
  again.addEventListener("click", resetShift);
  restart.addEventListener("click", resetShift);
  response.addEventListener("input", () => {
    if (status.classList.contains("is-error")) setStatus(status, "");
  });
  tickets = shuffled(TICKETS).slice(0, 3);
  updateTicket();
  setBusy(false);
})();
