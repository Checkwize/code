import express from 'express';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import jwt from 'jsonwebtoken';
import { authenticateToken } from '../middleware/auth.js';
import UserModel from '../models/User.js';

const router = express.Router();

// helper to generate token
const generateToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '24h' });

// Middleware to accept either full token or temp 2FA token
function authenticateTokenOrTwoFA(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Access token required' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.auth = decoded; // { userId, twofa? }
    return next();
  } catch (e) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

// Generate 2FA secret and QR code for admin setup
router.post('/setup', authenticateTokenOrTwoFA, async (req, res) => {
  try {
    const { userId } = req.body;

    // Only super admin with full token OR the same admin via temp 2FA token can initiate
    if (!req.auth) return res.status(401).json({ message: 'Unauthorized' });

    // If not twofa temp token, must be super_admin
    if (!req.auth.twofa) {
      // full token path
      const requester = await UserModel.findById(req.auth.userId);
      if (!requester || requester.role !== 'super_admin') {
        return res.status(403).json({ message: 'Only super admin can initiate 2FA setup' });
      }
    } else {
      // temp token path: must match target user
      if (req.auth.userId !== userId) {
        return res.status(403).json({ message: 'Not allowed' });
      }
    }

    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role !== 'admin' && user.role !== 'super_admin') return res.status(400).json({ message: '2FA can only be set up for admin and super admin users' });

    const secret = speakeasy.generateSecret({
      name: `HireShield ${user.role === 'super_admin' ? 'Super Admin' : 'Admin'} - ${user.email}`,
      issuer: 'HireShield',
      length: 20
    });

    const qrCode = await QRCode.toDataURL(secret.otpauth_url);

    await UserModel.updateById(userId, {
      twoFactorSecret: secret.base32,
      requires2FA: true,
      twoFactorEnabled: false,
      last2FASetup: new Date()
    });

    res.json({ success: true, secret: secret.base32, qrCode, message: '2FA setup initiated successfully' });
  } catch (error) {
    console.error('2FA setup error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Verify 2FA setup with a test code
router.post('/verify-setup', async (req, res) => {
  try {
    const { userId, token } = req.body;

    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.twoFactorSecret) return res.status(400).json({ message: '2FA not set up for this user' });

    const rawSecret = typeof user.twoFactorSecret === 'string' ? user.twoFactorSecret : String(user.twoFactorSecret || '');
    const cleanSecret = rawSecret.replace(/\s+/g, '').toUpperCase();
    const cleanToken = String(token || '').replace(/\D/g, '').slice(0, 6);

    const verified = speakeasy.totp.verify({
      secret: cleanSecret,
      encoding: 'base32',
      token: cleanToken,
      step: 30,
      window: 4
    });
    if (!verified) return res.status(400).json({ message: 'Invalid 2FA code' });

    const updated = await UserModel.updateById(userId, { twoFactorEnabled: true, last2FAVerification: new Date() });
    const jwtToken = generateToken(userId);

    res.json({ success: true, message: '2FA setup verified successfully', token: jwtToken, user: updated.toJSON() });
  } catch (error) {
    console.error('2FA verification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Verify 2FA code during login
router.post('/verify', async (req, res) => {
  try {
    const { userId, token } = req.body;

    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.twoFactorSecret || !user.twoFactorEnabled) return res.status(400).json({ message: '2FA not enabled for this user' });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const last2FA = user.last2FAVerification && typeof user.last2FAVerification.toDate === 'function'
      ? user.last2FAVerification.toDate()
      : user.last2FAVerification;
    if (last2FA && last2FA > thirtyDaysAgo) {
      const jwtToken = generateToken(user._id);
      return res.json({ success: true, message: '2FA verification not required yet', verificationRequired: false, token: jwtToken, user: user.toJSON() });
    }

    const rawSecret = typeof user.twoFactorSecret === 'string' ? user.twoFactorSecret : String(user.twoFactorSecret || '');
    const cleanSecret = rawSecret.replace(/\s+/g, '').toUpperCase();
    const cleanToken = String(token || '').replace(/\D/g, '').slice(0, 6);

    const verified = speakeasy.totp.verify({
      secret: cleanSecret,
      encoding: 'base32',
      token: cleanToken,
      step: 30,
      window: 4
    });
    if (!verified) return res.status(400).json({ message: 'Invalid 2FA code' });

    const updated = await UserModel.updateById(userId, { last2FAVerification: new Date() });
    const jwtToken = generateToken(userId);

    res.json({ success: true, message: '2FA verification successful', token: jwtToken, user: updated.toJSON() });
  } catch (error) {
    console.error('2FA verification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Check if 2FA verification is required for a user
router.get('/status/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.requires2FA || !user.twoFactorEnabled) {
      return res.json({ requires2FA: false, verificationRequired: false });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const verificationRequired = !user.last2FAVerification || user.last2FAVerification < thirtyDaysAgo;

    res.json({ requires2FA: true, verificationRequired, lastVerification: user.last2FAVerification });
  } catch (error) {
    console.error('2FA status check error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Disable 2FA for a user (superadmin only with full token)
router.post('/disable', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.body;
    const requester = await UserModel.findById(req.user._id);
    if (!requester || requester.role !== 'super_admin') return res.status(403).json({ message: 'Only super admin can disable 2FA' });

    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    await UserModel.updateById(userId, { twoFactorSecret: null, twoFactorEnabled: false, requires2FA: false, last2FASetup: null, last2FAVerification: null });

    res.json({ success: true, message: '2FA disabled successfully' });
  } catch (error) {
    console.error('2FA disable error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
