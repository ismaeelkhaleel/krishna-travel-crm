import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export async function login(req, res, next) {
  try {
    const identifier = req.body.username.trim().toLowerCase();
    const { password } = req.body;

    const user = await User.findOne({
      $or: [{ username: identifier }, { email: identifier }],
    }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError(
        'Your account has been deactivated. Please contact an administrator.',
        403,
        'ACCOUNT_INACTIVE'
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
}

export function getMe(req, res) {
  return res.json({ user: req.user.toSafeJSON() });
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    return res.json({
      users: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, username, email, password, role } = req.body;

    const existing = await User.findOne({
      $or: [
        { username: username.toLowerCase() },
        ...(email ? [{ email: email.toLowerCase() }] : []),
      ],
    });

    if (existing) {
      throw new AppError('A user with this username or email already exists.', 409, 'DUPLICATE_USER');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      username: username.toLowerCase(),
      ...(email ? { email: email.toLowerCase() } : {}),
      passwordHash,
      role,
      isActive: true,
    });

    return res.status(201).json({
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { name, email, role, isActive, password } = req.body;

    const user = await User.findById(id).select('+passwordHash');
    if (!user) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    if (String(user._id) === String(req.user._id)) {
      if (isActive === false) {
        throw new AppError('You cannot deactivate your own admin account.', 400, 'SELF_DEACTIVATE');
      }
      if (role && role !== 'ADMIN') {
        throw new AppError('You cannot remove your own ADMIN role.', 400, 'SELF_DEMOTE');
      }
    }

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email ? email.toLowerCase() : undefined;
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;
    if (password) {
      user.passwordHash = await bcrypt.hash(password, 12);
    }

    await user.save();

    return res.json({
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}
