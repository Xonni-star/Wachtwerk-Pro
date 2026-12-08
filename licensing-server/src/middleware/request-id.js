'use strict';

const crypto = require('crypto');

function requestId() {
  return (req, res, next) => {
    const supplied = String(req.get('x-request-id') || '').slice(0, 128);
    req.requestId = supplied || crypto.randomUUID();
    res.setHeader('x-request-id', req.requestId);
    next();
  };
}

module.exports = { requestId };
