const path = require("path");
const net = require("net");
const express = require("express");
const { ENABLE_VULN_CMDI, PUBLIC_DIR } = require("../config");

const router = express.Router();

const BASIC_AUTH_USER = "admin";
const BASIC_AUTH_PASS = "admin";

const SERVICE_TARGETS = {
  app: {
    label: "Node App",
    host: "app",
    port: 3000,
    description: "Main Express application container"
  },
  proxy: {
    label: "Nginx Proxy",
    host: "proxy",
    port: 443,
    description: "HTTPS reverse proxy container"
  },
  localhost_http: {
    label: "Local HTTP",
    host: "127.0.0.1",
    port: 80,
    description: "Local host port 80 binding"
  },
  localhost_https: {
    label: "Local HTTPS",
    host: "127.0.0.1",
    port: 443,
    description: "Local host port 443 binding"
  }
};

function requireBasicAuth(req, res, next) {
  const header = String(req.headers.authorization || "");
  if (!header.startsWith("Basic ")) {
    res.set("WWW-Authenticate", 'Basic realm="CYA Ping Console"');
    res.status(401).send("Authentication required.");
    return;
  }

  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const separatorIndex = decoded.indexOf(":");
  const username = separatorIndex >= 0 ? decoded.slice(0, separatorIndex) : "";
  const password = separatorIndex >= 0 ? decoded.slice(separatorIndex + 1) : "";

  if (username !== BASIC_AUTH_USER || password !== BASIC_AUTH_PASS) {
    res.set("WWW-Authenticate", 'Basic realm="CYA Ping Console"');
    res.status(401).send("Invalid credentials.");
    return;
  }

  next();
}

function testTcpConnection(host, port, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const socket = net.createConnection({ host, port });
    let settled = false;

    function finish(result) {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      resolve(result);
    }

    socket.setTimeout(timeoutMs);

    socket.on("connect", () => {
      finish({
        ok: true,
        latencyMs: Date.now() - startedAt
      });
    });

    socket.on("timeout", () => {
      finish({
        ok: false,
        error: "Connection timed out."
      });
    });

    socket.on("error", (error) => {
      finish({
        ok: false,
        error: error.message || "Connection failed."
      });
    });
  });
}

function simulateCommandInjection(input) {
  const rawTarget = String(input || "").trim();
  const simulatedCommand = `ping -c 1 ${rawTarget}`;
  const hasMetachar = /[;&|`$()<>]/.test(rawTarget);
  const normalized = rawTarget.toLowerCase();

  if (!rawTarget) {
    return {
      ok: false,
      simulatedCommand,
      output: "ping: missing target",
      note: "No target supplied."
    };
  }

  if (hasMetachar) {
    if (normalized.includes("whoami")) {
      return {
        ok: true,
        simulatedCommand,
        output: "cya-app\n",
        note: "Training-only simulated command output for injected token `whoami`."
      };
    }

    if (normalized.includes("id")) {
      return {
        ok: true,
        simulatedCommand,
        output: "uid=1000(node) gid=1000(node) groups=1000(node)\n",
        note: "Training-only simulated command output for injected token `id`."
      };
    }

    if (normalized.includes("cat /etc/passwd")) {
      return {
        ok: true,
        simulatedCommand,
        output: "root:x:0:0:root:/root:/bin/sh\nnode:x:1000:1000:node:/home/node:/bin/sh\n",
        note: "Training-only simulated file disclosure output."
      };
    }

    return {
      ok: true,
      simulatedCommand,
      output: "sh: injected payload executed (simulated)\n",
      note: "Unsafe shell metacharacters detected and handled in simulation mode."
    };
  }

  return {
    ok: true,
    simulatedCommand,
    output: `PING ${rawTarget}: host reachable (simulated)\n64 bytes from ${rawTarget}: icmp_seq=1 ttl=57 time=4.2 ms\n`,
    note: "Normal simulated ping output."
  };
}

router.get("/tools/ping", requireBasicAuth, (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "ping.html"));
});

router.get("/tools/ping/services", requireBasicAuth, (_req, res) => {
  const services = Object.entries(SERVICE_TARGETS).map(([key, value]) => ({
    key,
    ...value
  }));
  res.json({
    services,
    cmdiLabEnabled: ENABLE_VULN_CMDI
  });
});

router.post("/tools/ping", requireBasicAuth, async (req, res) => {
  if (ENABLE_VULN_CMDI && req.body && Object.prototype.hasOwnProperty.call(req.body, "target")) {
    const target = String(req.body.target || "");
    const result = simulateCommandInjection(target);
    res.json({
      mode: "cmdi-lab",
      result
    });
    return;
  }

  const serviceKey = String(req.body.serviceKey || "").trim();
  const target = SERVICE_TARGETS[serviceKey];

  if (!target) {
    res.status(400).json({ error: "Unknown service target." });
    return;
  }

  try {
    const result = await testTcpConnection(target.host, target.port);
    res.json({
      service: {
        key: serviceKey,
        ...target
      },
      result
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to test service." });
  }
});

module.exports = router;
