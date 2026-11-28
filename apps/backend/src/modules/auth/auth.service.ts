import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { AuthTokenPayload, UserResponse, LoginResponse } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';
import { ConflictError, UnauthorizedError } from '../../errors/index.js';

const BCRYPT_ROUNDS = 12;

function toUserResponse(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
}): UserResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

function signToken(user: { id: string; email: string; role: string }): string {
  const secret = process.env.JWT_SECRET!;
  const expiresIn = process.env.JWT_EXPIRES_IN || '1h';

  // Fix 7: Runtime guards
  if (!user.id || typeof user.id !== 'string') {
    throw new Error('Invalid userId: must be a non-empty string');
  }
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }

  const payload: AuthTokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn,
    issuer: 'helpdesk-api',
    audience: 'helpdesk-client',
  } as jwt.SignOptions);
}

export async function register(data: {
  name: string;
  email: string;
  password: string;
}): Promise<LoginResponse> {
  // Check for existing user before hashing to give a fast, clear error
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw new ConflictError('An account with this email already exists');

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        // Role is always USER — admin provisioning is via CLI only
        role: 'USER',
      },
    });
  } catch (err: unknown) {
    // Handle race condition on unique email constraint
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code: string }).code === 'P2002'
    ) {
      throw new ConflictError('An account with this email already exists');
    }
    throw err;
  }

  const token = signToken(user);
  return { token, user: toUserResponse(user) };
}

export async function login(data: {
  email: string;
  password: string;
}): Promise<LoginResponse> {
  const user = await prisma.user.findUnique({ where: { email: data.email } });

  // Generic message prevents user enumeration
  if (!user) throw new UnauthorizedError('Invalid email or password');

  const valid = await bcrypt.compare(data.password, user.passwordHash);
  if (!valid) throw new UnauthorizedError('Invalid email or password');

  const token = signToken(user);
  return { token, user: toUserResponse(user) };
}

export async function getMe(userId: string): Promise<UserResponse> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new UnauthorizedError('User not found');
  return toUserResponse(user);
}
