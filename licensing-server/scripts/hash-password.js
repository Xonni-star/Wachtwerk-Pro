'use strict';

const crypto = require('crypto');
const readline = require('readline');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64, {
    N: 2 ** 15,
    r: 8,
    p: 1,
    maxmem: 96 * 1024 * 1024
  }).toString('hex');
  return `scrypt$32768$8$1$${salt}${'$'}${hash}`;
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true
});

console.log('Die Eingabe wird nicht als Klartext gespeichert oder ausgegeben.');
rl.question('Neues Administratorpasswort: ', (password) => {
  rl.close();
  if (String(password).length < 16) {
    console.error('Das Administratorpasswort muss mindestens 16 Zeichen lang sein.');
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`${hashPassword(password)}\n`);
});
