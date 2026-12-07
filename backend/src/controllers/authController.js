import jwt from 'jsonwebtoken';
import Candidate from '../models/Candidate.js';
import { env } from '../config/env.js';

const generateToken = (id) => {
  return jwt.sign({ id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
};

// @desc    Register a new candidate
// @route   POST /api/auth/register
export const registerCandidate = async (req, res) => {
  try {
    const { name, email, password, targetRole, experienceLevel } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ status: 'error', message: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingCandidate = await Candidate.findOne({ email: normalizedEmail });

    if (existingCandidate) {
      return res.status(400).json({ status: 'error', message: 'An account already exists with this email' });
    }

    // Candidate.js pre('save') hook hashes the password automatically
    const candidate = await Candidate.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      targetRole: targetRole?.trim() || 'Full Stack Developer',
      experienceLevel: experienceLevel || 'fresher',
    });

    return res.status(201).json({
      token: generateToken(candidate._id),
      candidate,
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Registration failed', detail: error.message });
  }
};

// @desc    Authenticate candidate & return JWT
// @route   POST /api/auth/login
export const loginCandidate = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ status: 'error', message: 'Email and password are required' });
    }

    const candidate = await Candidate.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!candidate) {
      return res.status(401).json({ status: 'error', message: 'Invalid email or password' });
    }

    const isMatch = await candidate.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ status: 'error', message: 'Invalid email or password' });
    }

    candidate.lastLoginAt = new Date();
    await candidate.save();

    return res.status(200).json({
      token: generateToken(candidate._id),
      candidate,
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Login failed', detail: error.message });
  }
};

// @desc    Get logged-in candidate profile
// @route   GET /api/auth/me
export const getProfile = async (req, res) => {
  try {
    const candidate = await Candidate.findById(req.user.id);
    if (!candidate) {
      return res.status(404).json({ status: 'error', message: 'Candidate not found' });
    }
    return res.status(200).json({ candidate });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Failed to fetch profile', detail: error.message });
  }
};