import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';

describe('Auth — password hashing', () => {
    it('should hash and verify a password correctly', async () => {
        const password = 'test_password_123';
        const hash = await bcrypt.hash(password, 12);
        expect(hash).not.toBe(password);
        expect(await bcrypt.compare(password, hash)).toBe(true);
        expect(await bcrypt.compare('wrong_password', hash)).toBe(false);
    });

    it('should produce different hashes for same password', async () => {
        const h1 = await bcrypt.hash('same', 12);
        const h2 = await bcrypt.hash('same', 12);
        expect(h1).not.toBe(h2); // different salts
    });
});

describe('Auth — schema validation', () => {
    it('should validate login input', async () => {
        const { loginSchema } = await import('./auth.schema.js');
        const good = loginSchema.safeParse({ username: 'admin', password: '12345678' });
        expect(good.success).toBe(true);
        const bad = loginSchema.safeParse({ username: '', password: '123' });
        expect(bad.success).toBe(false);
    });

    it('should validate user creation input', async () => {
        const { createUserSchema } = await import('./auth.schema.js');
        const good = createUserSchema.safeParse({
            username: 'newuser', email: 'new@test.com', password: '12345678',
            role: 'receptionist', full_name: 'Test User',
        });
        expect(good.success).toBe(true);
        const bad = createUserSchema.safeParse({ username: 'a', email: 'invalid', password: '123', role: 'fake', full_name: '' });
        expect(bad.success).toBe(false);
    });
});
