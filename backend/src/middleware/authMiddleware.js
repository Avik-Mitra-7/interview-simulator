import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ status: 'error', message: 'Not authorized: missing Bearer token' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.jwtSecret);
    req.user = { id: decoded.id };
    next();
  } catch (error) {
    return res.status(401).json({ status: 'error', message: 'Not authorized: invalid or expired token' });
  }
};