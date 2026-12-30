const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createApp } = require("../server");

const transcript = "Our project meeting will take place on Sunday at ten.";
const payload = { transcript, language: "en-US", consent: true };
const exampleResult = {
  summary: "The meeting is on Sunday at ten.",
  keyPoints: ["Meeting on Sunday", "Time: ten"],
};

const successfulAI = async () => ({ text: JSON.stringify(exampleResult) });

async function setup(t, options = {}) {
  const app = createApp({ generateContent: successfulAI, ...options });
  const server = app.listen(0, "127.0.0.1");

  await once(server, "listening");

  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });

  return "http://127.0.0.1:" + server.address().port;
}

function post(base, body = payload, headers = {}) {
  return fetch(base + "/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

test("Dashboard loads with local security and privacy headers", async (t) => {
  const base = await setup(t);
  const response = await fetch(base);

  assert.equal(response.status, 200);
  assert.match(await response.text(), /SignBridge v0\.5/);
  assert.match(response.headers.get("content-security-policy"), /script-src 'self'/);
  assert.match(response.headers.get("content-security-policy"), /style-src-attr 'none'/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match(response.headers.get("permissions-policy"), /microphone=\(self\)/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-powered-by"), null);
});

test("Private files and server source cannot be fetched", async (t) => {
  const base = await setup(t);

  for (const file of [".env", ".env.example", ".gitignore", "server.js", "package.json", "package-lock.json"]) {
    const response = await fetch(base + "/" + file);
    assert.equal(response.status, 404);
  }
});

test("Host spoofing and cross-origin requests are rejected", async (t) => {
  let generated = false;
  const base = await setup(t, {
    generateContent: async () => {
      generated = true;
      return successfulAI();
    },
  });

  assert.equal((await post(base, payload, { Origin: "https://example.test" })).status, 403);
  assert.equal((await post(base, payload, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  const rebinding = await new Promise((resolve, reject) => {
    require("node:http").get(base, { headers: { Host: "example.test" } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on("error", reject);
  });
  assert.equal(rebinding, 403);
  assert.equal(generated, false);
});

test("Missing consent, invalid inputs and unsupported languages are rejected", async (t) => {
  const base = await setup(t);

  for (const invalid of [
    { ...payload, consent: false },
    { transcript, language: "en-US" },
    { ...payload, transcript: 42 },
    { ...payload, transcript: "short" },
    { ...payload, transcript: "a".repeat(20001) },
    { ...payload, language: "fr-FR" },
  ]) {
    const response = await post(base, invalid);
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, "string");
  }
});

test("Invalid JSON, unsupported content type and oversized bodies return JSON errors", async (t) => {
  const base = await setup(t);

  const invalidJson = await fetch(base + "/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(invalidJson.status, 400);
  assert.equal(typeof (await invalidJson.json()).error, "string");

  const wrongType = await fetch(base + "/api/insights", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "not JSON",
  });
  assert.equal(wrongType.status, 415);

  const big = await post(base, { ...payload, transcript: "a".repeat(140000) });
  assert.equal(big.status, 413);
  assert.equal(typeof (await big.json()).error, "string");
});

test("English and Arabic requests send structured conversation data to the configured model", async (t) => {
  const requests = [];

  const base = await setup(t, {
    generateContent: async (request) => {
      requests.push(request);
      return successfulAI();
    },
  });

  const response = await post(base, payload, { Origin: base });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), exampleResult);

  const arabic = "اجتماع الفريق يوم الأحد الساعة العاشرة صباحاً.";
  const second = await post(base, { transcript: arabic, language: "ar-EG", consent: true });
  assert.equal(second.status, 200);

  assert.equal(requests[0].model, "gemini-3.1-flash-lite");
  assert.deepEqual(JSON.parse(requests[0].contents), { transcript, outputLanguage: "English" });
  assert.deepEqual(JSON.parse(requests[1].contents), { transcript: arabic, outputLanguage: "Arabic" });
  assert.match(requests[0].config.systemInstruction, /untrusted conversation data/);
  assert.equal(requests[0].config.responseMimeType, "application/json");
});

test("Invalid AI output does not expose the provider response", async (t) => {
  const base = await setup(t, {
    generateContent: async () => ({ text: "Invalid result with sensitive details" }),
  });

  const response = await post(base);
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /sensitive details/);
});

test("Gemini quota failures return a clear 429 response", async (t) => {
  const base = await setup(t, {
    generateContent: async () => {
      throw Object.assign(new Error("private provider details"), { status: 429 });
    },
  });

  const response = await post(base);
  assert.equal(response.status, 429);
  assert.doesNotMatch(await response.text(), /private provider details/);
});

test("Rate limiter rejects excess requests", async (t) => {
  const base = await setup(t, { perMinuteLimit: 2 });

  assert.equal((await post(base)).status, 200);
  assert.equal((await post(base)).status, 200);
  assert.equal((await post(base)).status, 429);
});

test("Global limit controls total API requests", async (t) => {
  const base = await setup(t, { globalLimit: 1 });

  assert.equal((await post(base)).status, 200);
  assert.equal((await post(base)).status, 429);
});

test("Concurrent generation is blocked and capacity is released afterwards", async (t) => {
  let notify;
  let release;
  const started = new Promise((resolve) => { notify = resolve; });
  const finished = new Promise((resolve) => { release = resolve; });
  let calls = 0;

  const base = await setup(t, {
    generateContent: async () => {
      calls++;
      if (calls === 1) {
        notify();
        await finished;
      }
      return successfulAI();
    },
  });

  const first = post(base);
  await started;
  assert.equal((await post(base)).status, 429);

  release();
  assert.equal((await first).status, 200);
  assert.equal((await post(base)).status, 200);
});

test("Timeout aborts the generation and lets the next request proceed", async (t) => {
  let signal;
  let calls = 0;
  const base = await setup(t, {
    timeoutMs: 40,
    generateContent: (request) => {
      signal = request.config.abortSignal;
      calls++;
      if (calls === 1) {
        return new Promise(() => {});
      }
      return successfulAI();
    },
  });

  const response = await post(base);
  assert.equal(response.status, 504);
  assert.equal(signal.aborted, true);
  assert.equal((await post(base)).status, 200);
});

test("Client disconnect sends an abort signal to AI processing", async (t) => {
  let notify;
  let signal;
  const started = new Promise((resolve) => { notify = resolve; });

  const base = await setup(t, {
    generateContent: (request) => {
      signal = request.config.abortSignal;
      notify();
      return new Promise(() => {});
    },
  });

  const controller = new AbortController();
  const pending = fetch(base + "/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: controller.signal,
  }).catch(() => null);

  await started;
  controller.abort();
  await pending;

  for (let i = 0; i < 50 && !signal.aborted; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  assert.equal(signal.aborted, true);
});
