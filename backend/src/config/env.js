import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri:
    process.env.MONGO_URI ||
    'mongodb://admin:changeme123@localhost:27017/interview-simulator?authSource=admin',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_change_this_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  groqApiKey: process.env.GROQ_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  devMockAi: process.env.DEV_MOCK_AI === 'true',
};

if (env.nodeEnv === 'production' && env.jwtSecret === 'dev_only_change_this_secret') {
  throw new Error('JWT_SECRET must be set to a real secret in production.');
}