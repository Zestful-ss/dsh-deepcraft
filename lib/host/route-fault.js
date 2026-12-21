// packages/engine/node/http.ts
function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.byteLength),
    "cache-control": "no-store"
  });
  res.end(body);
}

// packages/host/src/route-fault.ts
function sendFault(res, error, payload) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  const message = error?.message ?? String(error);
  sendJson(res, 500, payload(String(message)));
}
export {
  sendFault
};
