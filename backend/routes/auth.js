import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticateToken, requireSuperAdmin, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

const generateToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '24h' });

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    const byEmail = await User.findOne({ email });
    const byUsername = await User.findOne({ username });
    if (byEmail || byUsername) {
      return res.status(400).json({ message: 'User with this email or username already exists' });
    }

    const user = new User({ username, email, password, firstName, lastName });
    await user.save();
    const token = generateToken(user.data._id);

    res.status(201).json({ message: 'User registered successfully', token, user: user.toJSON() });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    // Add mobile-friendly headers
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(401).json({ message: 'Account is deactivated' });

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) return res.status(401).json({ message: 'Invalid credentials' });

    // Enforce 2FA for admins and superadmins
    if (user.role === 'admin' && user.requires2FA) {
      if (!user.twoFactorEnabled) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA setup required',
          requires2FASetup: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const last2FA = user.last2FAVerification && typeof user.last2FAVerification.toDate === 'function'
        ? user.last2FAVerification.toDate()
        : user.last2FAVerification;
      if (!last2FA || last2FA < thirtyDaysAgo) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA verification required',
          requires2FAVerification: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
    }

    // Enforce 2FA for superadmins (always required)
    if (user.role === 'super_admin') {
      if (!user.twoFactorEnabled) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA setup required',
          requires2FASetup: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const last2FA = user.last2FAVerification && typeof user.last2FAVerification.toDate === 'function'
        ? user.last2FAVerification.toDate()
        : user.last2FAVerification;
      if (!last2FA || last2FA < thirtyDaysAgo) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA verification required',
          requires2FAVerification: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
    }

    const updated = await User.updateById(user._id, { lastLogin: new Date() });
    const token = generateToken(user._id);
    res.json({ message: 'Login successful', token, user: updated.toJSON() });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

router.post('/google', async (req, res) => {
  try {
    const { email, googleId, firstName, lastName, username } = req.body;
    if (!email || !googleId) return res.status(400).json({ message: 'Missing Google credentials' });

    let user = await User.findOne({ email });
    if (!user) {
      const newUser = new User({ email, username, firstName, lastName, authProvider: 'google', googleId });
      await newUser.save();
      user = await User.findById(newUser.data._id);
    } else if (!user.googleId) {
      user = await User.updateById(user._id, { googleId, authProvider: user.authProvider || 'local' });
    }

    if (!user.isActive) return res.status(401).json({ message: 'Account is deactivated' });

    // Check if 2FA is required for admin users
    if (user.role === 'admin' && user.requires2FA) {
      if (!user.twoFactorEnabled) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA setup required',
          requires2FASetup: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const last2FA = user.last2FAVerification && typeof user.last2FAVerification.toDate === 'function'
        ? user.last2FAVerification.toDate()
        : user.last2FAVerification;
      if (!last2FA || last2FA < thirtyDaysAgo) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA verification required',
          requires2FAVerification: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
    }

    // Check if 2FA is required for superadmin users (always required)
    if (user.role === 'super_admin') {
      if (!user.twoFactorEnabled) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA setup required',
          requires2FASetup: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const last2FA = user.last2FAVerification && typeof user.last2FAVerification.toDate === 'function'
        ? user.last2FAVerification.toDate()
        : user.last2FAVerification;
      if (!last2FA || last2FA < thirtyDaysAgo) {
        const tempToken = jwt.sign({ userId: user._id, twofa: true }, process.env.JWT_SECRET, { expiresIn: '10m' });
        return res.status(200).json({
          message: '2FA verification required',
          requires2FAVerification: true,
          userId: user._id,
          user: user.toJSON(),
          tempToken
        });
      }
    }

    user = await User.updateById(user._id, { lastLogin: new Date() });
    const token = generateToken(user._id);
    res.json({ message: 'Google auth successful', token, user: user.toJSON() });
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(500).json({ message: 'Google authentication failed' });
  }
});

router.get('/profile', authenticateToken, async (req, res) => {
  try {
    // Add mobile-friendly headers
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    res.json({ user: req.user.toJSON() });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ message: 'Failed to get profile' });
  }
});

router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { username, firstName, lastName, email } = req.body;
    const current = await User.findById(req.user._id);

    if (username && username !== current.username) {
      const existingUser = await User.findOne({ username });
      if (existingUser) return res.status(400).json({ message: 'Username already exists' });
    }
    if (email && email !== current.email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) return res.status(400).json({ message: 'Email already exists' });
    }

    // Track email changes for superadmin users
    const updateData = {
      ...(username ? { username } : {}),
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(email ? { email } : {}),
    };

    // If email is being changed and user is superadmin, reset 2FA and track the change
    if (email && email !== current.email && current.role === 'super_admin') {
      updateData.lastEmailChange = new Date();
      updateData.emailChangeCount = (current.emailChangeCount || 0) + 1;
      // Reset 2FA for superadmin after email change
      updateData.twoFactorSecret = null;
      updateData.twoFactorEnabled = false;
      updateData.requires2FA = true;
      updateData.last2FASetup = null;
      updateData.last2FAVerification = null;
    }

    const updated = await User.updateById(current._id, updateData);

    res.json({ 
      message: 'Profile updated successfully', 
      user: updated.toJSON(),
      ...(email && email !== current.email && current.role === 'super_admin' ? {
        requires2FASetup: true,
        message: 'Profile updated successfully. 2FA setup will be required on next login due to email change.'
      } : {})
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// Super admin profile update endpoint (same as regular profile but with explicit super admin check)
router.put('/super-admin/profile', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { username, firstName, lastName, email } = req.body;
    const current = await User.findById(req.user._id);

    if (username && username !== current.username) {
      const existingUser = await User.findOne({ username });
      if (existingUser) return res.status(400).json({ message: 'Username already exists' });
    }
    if (email && email !== current.email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) return res.status(400).json({ message: 'Email already exists' });
    }

    // Track email changes for superadmin users
    const updateData = {
      ...(username ? { username } : {}),
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(email ? { email } : {}),
    };

    // If email is being changed and user is superadmin, reset 2FA and track the change
    if (email && email !== current.email && current.role === 'super_admin') {
      updateData.lastEmailChange = new Date();
      updateData.emailChangeCount = (current.emailChangeCount || 0) + 1;
      // Reset 2FA for superadmin after email change
      updateData.twoFactorSecret = null;
      updateData.twoFactorEnabled = false;
      updateData.requires2FA = true;
      updateData.last2FASetup = null;
      updateData.last2FAVerification = null;
    }

    const updated = await User.updateById(current._id, updateData);

    res.json({ 
      message: 'Profile updated successfully', 
      user: updated.toJSON(),
      ...(email && email !== current.email && current.role === 'super_admin' ? {
        requires2FASetup: true,
        message: 'Profile updated successfully. 2FA setup will be required on next login due to email change.'
      } : {})
    });
  } catch (error) {
    console.error('Super admin profile update error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

router.put('/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const current = await User.findById(req.user._id);

    if (current.googleId || current.authProvider === 'google') {
      return res.status(400).json({ message: 'Password cannot be changed for Google accounts. Please change your password through your Google Account settings.' });
    }
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current password and new password are required' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters long' });

    const isCurrentPasswordValid = await current.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) return res.status(400).json({ message: 'Current password is incorrect' });

    await User.updateById(current._id, { password: newPassword });
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ message: 'Failed to change password' });
  }
});

router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await User.find({});
    res.json({ users: users.map((u) => ({ ...u.toJSON() })) });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Failed to get users' });
  }
});

router.post('/create-admin', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    if (!username || !email || !password || !firstName || !lastName) {
      return res.status(400).json({ message: 'username, password, firstName, lastName and email are required' });
    }

    const byEmail = await User.findOne({ email });
    const byUsername = await User.findOne({ username });
    if (byEmail || byUsername) return res.status(400).json({ message: 'User with this email or username already exists' });

    const adminUser = new User({
      username,
      email,
      password,
      firstName,
      lastName,
      role: 'admin',
      requires2FA: true,
      twoFactorEnabled: false,
    });
    await adminUser.save();

    res.status(201).json({ message: 'Admin user created successfully', user: adminUser.toJSON() });
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ message: 'Failed to create admin user' });
  }
});

router.put('/users/:userId/role', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;
    if (!['user', 'admin', 'super_admin'].includes(role)) return res.status(400).json({ message: 'Invalid role' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const updated = await User.updateById(user._id, { role });
    res.json({ message: 'User role updated successfully', user: updated.toJSON() });
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ message: 'Failed to update user role' });
  }
});

router.put('/users/:userId/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (req.user.role === 'admin' && user.role === 'super_admin') return res.status(403).json({ message: 'Cannot modify super admin status' });

    const updated = await User.updateById(user._id, { isActive });
    res.json({ message: `User ${isActive ? 'activated' : 'deactivated'} successfully`, user: updated.toJSON() });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ message: 'Failed to update user status' });
  }
});

router.delete('/users/:userId', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (req.user._id.toString() === userId) return res.status(403).json({ message: 'Cannot delete your own account' });
    if (user.role === 'super_admin' && req.user._id.toString() !== userId) return res.status(403).json({ message: 'Cannot delete other super admin accounts' });

    // Delete all service requests and associated documents from Firebase Storage
    try {
      const { db } = await import('../firebaseAdmin.js');
      const serviceRequests = await db.collection('serviceRequests').where('userId', '==', userId).get();
      
      for (const doc of serviceRequests.docs) {
        const data = doc.data();
        
        // Extract all document URLs from the request data
        const documentUrls = [];
        Object.entries(data).forEach(([key, value]) => {
          if (key === 'userId' || key === 'notes' || key === 'remarks' || key === 'status' || key === 'serviceKey' || key === 'createdAt' || key === 'reviewedAt' || key === 'reviewedBy') return;
          if (Array.isArray(value)) {
            value.forEach((url) => {
              if (typeof url === 'string' && (url.startsWith('http') || url.includes('firebasestorage'))) {
                documentUrls.push(url);
              }
            });
          } else if (typeof value === 'string' && (value.startsWith('http') || value.includes('firebasestorage'))) {
            documentUrls.push(value);
          }
        });

        // Delete each document from Firebase Storage
        const { admin } = await import('../firebaseAdmin.js');
        for (const url of documentUrls) {
          try {
            // Extract the object path from the URL
            const urlObj = new URL(url);
            const pathMatch = urlObj.pathname.match(/\/o\/(.+?)\?/);
            if (pathMatch) {
              const objectPath = decodeURIComponent(pathMatch[1]);
              await admin.storage().bucket().file(objectPath).delete();
              console.log(`Deleted file: ${objectPath}`);
            }
          } catch (storageError) {
            console.error(`Failed to delete file ${url}:`, storageError);
            // Continue with other files even if one fails
          }
        }

        // Delete the service request document
        await doc.ref.delete();
        console.log(`Deleted service request: ${doc.id}`);
      }

      // Delete all contact submissions by this user
      const contacts = await db.collection('Contact').where('email', '==', user.email).get();
      for (const doc of contacts.docs) {
        await doc.ref.delete();
        console.log(`Deleted contact: ${doc.id}`);
      }

      console.log(`Successfully cleaned up all data for user: ${userId}`);
    } catch (storageError) {
      console.error('Error cleaning up Firebase Storage:', storageError);
      // Continue with user deletion even if storage cleanup fails
    }

    // Delete the user from the database
    await User.findByIdAndDelete(userId);
    res.json({ 
      message: 'User and all associated data deleted successfully', 
      deletedUser: { 
        id: userId, 
        email: user.email, 
        username: user.username, 
        role: user.role 
      } 
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

export default router;
