#!/usr/bin/env node
/**
 * Secure initial administrator setup.
 *
 * Usage:
 *   npm run create-admin                 (interactive prompts; password hidden)
 *
 * Or non-interactively through environment variables (never commit them):
 *   ADMIN_NAME="System Administrator" ADMIN_EMAIL="admin@example.com" \
 *   ADMIN_PASSWORD="..." npm run create-admin
 *
 * The password is hashed with bcrypt before it is stored; nothing is hardcoded.
 */
const readline = require('readline/promises');
const bcrypt = require('bcrypt');
const env = require('../config/env');
const { pool } = require('../config/db');

function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 100;
}

function validatePassword(value) {
  if (value.length < 8 || value.length > 72) return 'Password must be between 8 and 72 characters.';
  if (!/[A-Za-z]/.test(value)) return 'Password must include at least one letter.';
  if (!/[0-9]/.test(value)) return 'Password must include at least one number.';
  return null;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';

    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\u0003') {
          cleanup();
          stdout.write('\n');
          process.exit(130);
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
        } else if (char >= ' ') {
          value += char;
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function main() {
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

  let fullName = (process.env.ADMIN_NAME || '').trim();
  let email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD || '';

  if ((!fullName || !email || !password) && !interactive) {
    console.error(
      'Missing administrator details. Provide ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD\n' +
        'environment variables, or run this command in an interactive terminal.'
    );
    process.exitCode = 1;
    return;
  }

  if (interactive) {
    if (!fullName) fullName = await ask('Administrator full name: ');
    if (!email) email = (await ask('Administrator email: ')).toLowerCase();
    if (!password) {
      password = await promptHidden('Administrator password (input hidden): ');
      const confirm = await promptHidden('Confirm password: ');
      if (password !== confirm) {
        console.error('Passwords do not match.');
        process.exitCode = 1;
        return;
      }
    }
  }

  if (fullName.length < 2 || fullName.length > 100) {
    console.error('Full name must be between 2 and 100 characters.');
    process.exitCode = 1;
    return;
  }
  if (!validateEmail(email)) {
    console.error('Please provide a valid email address.');
    process.exitCode = 1;
    return;
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    console.error(passwordError);
    process.exitCode = 1;
    return;
  }

  const [existing] = await pool.execute(
    'SELECT user_id, role FROM APP_USERS WHERE email = ? LIMIT 1',
    [email]
  );
  if (existing[0]) {
    console.error(
      `A user with email ${email} already exists (role: ${existing[0].role}). ` +
        'Use a different email or manage this account from User Management.'
    );
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  const [result] = await pool.execute(
    `INSERT INTO APP_USERS (full_name, email, password_hash, role, is_active)
     VALUES (?, ?, ?, 'ADMIN', 1)`,
    [fullName, email, passwordHash]
  );

  console.log(`Administrator created successfully (user_id: ${result.insertId}, email: ${email}).`);
  console.log('You can now sign in with these credentials. The password is not stored anywhere in plain text.');
}

main()
  .catch((error) => {
    if (error.code === 'ER_DUP_ENTRY') {
      console.error('A user with this email already exists.');
    } else {
      console.error('Failed to create administrator:', error.message);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => {});
  });
