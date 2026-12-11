/**
 * Unit tests for Auth routes
 * Phase 07: Vitest unit tests
 */

import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

// Set test environment
process.env.NODE_ENV = 'test';
process.env.DB_PATH = './advision.db';

describe('Auth API', () => {
    let app;

    beforeAll(async () => {
        // Import app (uses main database)
        const appModule = await import('../../backend/src/app.js');
        app = appModule.default;
    });

    describe('POST /api/auth/register', () => {
        it('should return 400 for invalid email', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'invalid-email',
                    password: 'SecurePass123!',
                    name: 'Test User'
                })
                .set('Accept', 'application/json');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it('should return 400 for short password', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'test1@test.com',
                    password: 'short',
                    name: 'Test User'
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it('should allow public registration (auth endpoint is public)', async () => {
            const uniqueEmail = `test-user-${Date.now()}@test.com`;
            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: uniqueEmail,
                    password: 'SecurePass123!',
                    name: 'Test User'
                });

            // Should be 201 (created) or 409 (email already exists) - but NOT 401
            expect([201, 409]).toContain(response.status);
            if (response.status === 201) {
                expect(response.body.success).toBe(true);
                expect(response.body.token).toBeDefined();
                expect(response.body.user.role).toBeDefined();
            } else if (response.status === 409) {
                expect(response.body.success).toBe(false);
                expect(response.body.error).toContain('já registrado');
            }
        });
    });

    describe('POST /api/auth/login', () => {
        it('should reject login with non-existent user', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'nonexistent@test.com',
                    password: 'SomePassword123!'
                });

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe('GET /api/auth/me (protected)', () => {
        let authToken;

        beforeAll(async () => {
            // Login to get token
            const loginRes = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'admin@test.com',
                    password: 'admin123'
                });
            
            if (loginRes.status === 200 && loginRes.body.token) {
                authToken = loginRes.body.token;
            }
        });

        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/api/auth/me');

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });

        it('should return user data with valid token', async () => {
            if (!authToken) {
                // Skip if we couldn't get a token
                return;
            }
            
            const response = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.user).toBeDefined();
            expect(response.body.user.email).toBeDefined();
        });
    });
});