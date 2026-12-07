import mongoose from 'mongoose';
import { env } from './env.js';

const MAX_RETRIES = 10;
const RETRY_DELAY_MS = 3000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function connectDB() {
  mongoose.set('strictQuery', true);

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
      console.log(`[db] MongoDB connected (attempt ${attempt})`);
      return;
    } catch (err) {
      console.error(`[db] Connection attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt === MAX_RETRIES) {
        throw new Error('Could not connect to MongoDB after maximum retries.');
      }
      await sleep(RETRY_DELAY_MS);
    }
  }
}