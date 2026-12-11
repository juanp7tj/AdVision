/**
 * Rotas de autenticação:
 * - POST /api/auth/register — sempre público; primeiro usuário vira admin, demais vira viewer
 * - POST /api/auth/login    — email + senha -> JWT (público)
 * - GET  /api/auth/me       — dados do usuário autenticado (requer JWT)
 * 
 * Phase 07: Auth routes are public endpoints as per requirements
 */

import express from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function usersTableExists(db) {
    return !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
}

function countUsers(db) {
    return db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
}

router.post('/register', (req, res) => {
    const db = req.app.get('db');
    const { email, password } = req.body || {};

    if (!usersTableExists(db)) {
      return res.status(503).json({ success: false, error: 'Tabela users inexistente. Rode npm run migrate:security.' });
    }
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ success: false, error: 'E-mail inválido' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ success: false, error: 'Senha deve ter no mínimo 8 caracteres' });
    }

    const isFirstUser = countUsers(db) === 0;
    
    // Public registration endpoint - first user gets admin role, subsequent users get viewer role
    // Security note: In production with multiple admins, consider requiring auth after bootstrap
    // For this implementation, registration is always public as per requirements
    const role = isFirstUser ? 'admin' : 'viewer';
    createUser(db, email, password, req, res, role);
});

function createUser(db, email, password, req, res, role) {
    const normalizedEmail = String(email).trim().toLowerCase();
    try {
        const hash = bcrypt.hashSync(String(password), 10);
        const result = db.prepare(
            'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)'
        ).run(normalizedEmail, hash, role);

        const user = { id: Number(result.lastInsertRowid), email: normalizedEmail, role };
        const token = signToken(user);
        res.status(201).json({ success: true, token, user });
    } catch (err) {
        if (String(err.message).includes('UNIQUE')) {
            return res.status(409).json({ success: false, error: 'E-mail já registrado' });
        }
        console.error('Erro ao registrar usuário:', err.message);
        res.status(500).json({ success: false, error: 'Erro ao registrar usuário' });
    }
}

router.post('/login', (req, res) => {
    const db = req.app.get('db');
    const { email, password } = req.body || {};

    if (!usersTableExists(db)) {
      return res.status(403).json({ success: false, error: 'Tabela users inexistente. Rode npm run migrate:security.', no_users: true });
    }
    if (countUsers(db) === 0) {
      return res.status(404).json({ success: false, error: 'Nenhum usuário registrado. Faça o cadastro inicial.', no_users: true });
    }
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'E-mail e senha são obrigatórios' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
    // Senha dummy para timing consistente quando o usuário não existe
    const hash = user ? user.password_hash : '$2a$10$C6UzMDM.H6dfI/f/IKcEeO7ZBpEbF1uV9m1C1P5eN7Wv1yZ1m0Q6O';
    const ok = bcrypt.compareSync(String(password), hash);

    if (!user || !ok) {
      return res.status(401).json({ success: false, error: 'E-mail ou senha incorretos' });
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });
    res.json({ success: true, token, user: { id: user.id, email: user.email, role: user.role } });
});

router.get('/me', requireAuth, (req, res) => {
    const db = req.app.get('db');
    const user = db.prepare('SELECT id, email, role, created_at FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(401).json({ success: false, error: 'Usuário não encontrado' });
    res.json({ success: true, user });
});

// POST /api/auth/users - Create user with specific role (admin only)
router.post('/users', requireAuth, async (req, res) => {
    const db = req.app.get('db');
    const { email, password, role } = req.body || {};
    
    // Only admin can create users with specific roles
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Apenas administradores podem criar usuários' });
    }
    
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ success: false, error: 'E-mail inválido' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ success: false, error: 'Senha deve ter no mínimo 8 caracteres' });
    }
    if (!role || !['admin', 'viewer', 'empresario', 'gestor'].includes(role)) {
      return res.status(400).json({ success: false, error: 'Role inválido. Use: admin, viewer, empresario ou gestor' });
    }

    createUser(db, email, password, req, res, role);
});

// GET /api/auth/users - List all users (admin only)
router.get('/users', requireAuth, (req, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Apenas administradores podem listar usuários' });
    }
    
    const db = req.app.get('db');
    const users = db.prepare('SELECT id, email, role, created_at FROM users ORDER BY created_at DESC').all();
    res.json({ success: true, users });
});

// DELETE /api/auth/users/:id - Delete user (admin only)
router.delete('/users/:id', requireAuth, (req, res) => {
    const db = req.app.get('db');
    const { id } = req.params;
    const userId = Number(id);
    
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Apenas administradores podem excluir usuários' });
    }
    
    // Prevent admin from deleting themselves
    if (req.user.id === userId) {
      return res.status(400).json({ success: false, error: 'Não é possível excluir sua própria conta' });
    }
    
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Usuário não encontrado' });
    }
    
    try {
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      res.json({ success: true, message: 'Usuário excluído com sucesso' });
    } catch (err) {
      console.error('Erro ao excluir usuário:', err.message);
      res.status(500).json({ success: false, error: 'Erro ao excluir usuário' });
    }
});

export default router;