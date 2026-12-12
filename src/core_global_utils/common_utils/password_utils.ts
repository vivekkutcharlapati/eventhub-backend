import { BadRequestException } from '@nestjs/common';
import * as argon2 from 'argon2';

const PASSWORD_MEMORY_COST = 65536;
const PASSWORD_TIME_COST = 3;
const PASSWORD_PARALLELISM = 4;

const PASSWORD_HASH_OPTIONS: argon2.Options & {
  raw?: false;
} = {
  type: argon2.argon2id,
  memoryCost: PASSWORD_MEMORY_COST,
  timeCost: PASSWORD_TIME_COST,
  parallelism: PASSWORD_PARALLELISM,
};

// Password Methods
export const password_hash_create = async (
  password: string,
): Promise<string> => {
  if (typeof password !== 'string' || password.length === 0) {
    throw new BadRequestException('Password is required');
  }

  return argon2.hash(password, PASSWORD_HASH_OPTIONS);
};

export const password_hash_verify = async (
  password_hash: string | null | undefined,
  password: string | null | undefined,
): Promise<boolean> => {
  if (
    typeof password_hash !== 'string' ||
    password_hash.length === 0 ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    return false;
  }

  try {
    return await argon2.verify(password_hash, password);
  } catch {
    return false;
  }
};

export const password_needs_rehash = (
  password_hash: string | null | undefined,
): boolean => {
  if (typeof password_hash !== 'string' || password_hash.length === 0) {
    return false;
  }

  try {
    return argon2.needsRehash(password_hash, PASSWORD_HASH_OPTIONS);
  } catch {
    return false;
  }
};
