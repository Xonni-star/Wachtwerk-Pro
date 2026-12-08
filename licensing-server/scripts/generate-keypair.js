'use strict';

const crypto = require('crypto');

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

process.stdout.write('PRIVATE_KEY_PEM_BEGIN\n');
process.stdout.write(privatePem);
process.stdout.write('PRIVATE_KEY_PEM_END\n');
process.stdout.write('PUBLIC_KEY_PEM_BEGIN\n');
process.stdout.write(publicPem);
process.stdout.write('PUBLIC_KEY_PEM_END\n');
