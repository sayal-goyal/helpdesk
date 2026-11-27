/**
 * Admin account provisioning CLI.
 *
 * Usage:
 *   bun run admin:create
 *
 * Requirements:
 *   - DATABASE_URL must be set in the environment.
 *   - Requires a live database connection.
 *   - Never silently promotes existing USER accounts to ADMIN.
 *   - Never logs passwords or tokens.
 *
 * Run from the monorepo root or apps/backend directory.
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import readline from 'readline';

const BCRYPT_ROUNDS = 12;

async function readLine(prompt: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function readPassword(prompt: string): Promise<string> {
  // Use readline with TTY raw mode for echo suppression when in a terminal
  if (process.stdin.isTTY) {
    return new Promise((resolve) => {
      process.stdout.write(prompt);
      let password = '';

      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.setEncoding('utf8');

      const handler = (char: string) => {
        if (char === '\n' || char === '\r' || char === '\u0004') {
          // Enter / Ctrl+D
          process.stdin.setRawMode(false);
          process.stdin.removeListener('data', handler);
          process.stdin.pause();
          process.stdout.write('\n');
          resolve(password);
        } else if (char === '\u0003') {
          // Ctrl+C
          process.stdout.write('\n');
          process.exit(1);
        } else if (char === '\u007F' || char === '\b') {
          // Backspace
          password = password.slice(0, -1);
        } else {
          password += char;
        }
      };

      process.stdin.on('data', handler);
    });
  }

  // Non-TTY fallback (e.g., piped input in scripts)
  return readLine(prompt);
}

async function main(): Promise<void> {
  console.log('🔐 Helpdesk Admin Account Creator\n');

  const name = (await readLine('Admin name: ')).trim();
  if (!name) {
    console.error('❌ Name is required');
    process.exit(1);
  }

  const email = (await readLine('Admin email: ')).trim().toLowerCase();
  if (!email) {
    console.error('❌ Email is required');
    process.exit(1);
  }

  const password = await readPassword('Admin password: ');
  if (password.length < 8) {
    console.error('❌ Password must be at least 8 characters');
    process.exit(1);
  }
  if (password.length > 72) {
    console.error('❌ Password must be at most 72 characters (bcrypt input limit)');
    process.exit(1);
  }

  const confirm = await readPassword('Confirm password: ');
  if (password !== confirm) {
    console.error('❌ Passwords do not match');
    process.exit(1);
  }

  const prisma = new PrismaClient();

  try {
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      if (existing.role === 'ADMIN') {
        console.error('❌ An admin account with this email already exists');
      } else {
        console.error(
          '❌ A user account with this email already exists.\n' +
            '   Will not silently promote a USER to ADMIN. Create a new account.',
        );
      }
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const admin = await prisma.user.create({
      data: { name, email, passwordHash, role: 'ADMIN' },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    console.log('\n✅ Admin account created successfully');
    console.log(`   ID:      ${admin.id}`);
    console.log(`   Name:    ${admin.name}`);
    console.log(`   Email:   ${admin.email}`);
    console.log(`   Role:    ${admin.role}`);
    console.log(`   Created: ${admin.createdAt.toISOString()}`);
  } catch (err) {
    console.error('❌ Failed to create admin account:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
