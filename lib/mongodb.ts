import mongoose from 'mongoose';

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI. Set it in Vercel Project Settings -> Environment Variables.');
  }
  return uri;
}

// Reuse connection across hot-reloads in dev
const globalWithMongoose = global as typeof globalThis & {
  mongoose?: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
};

let cached = globalWithMongoose.mongoose;

if (!cached) {
  cached = globalWithMongoose.mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached!.conn) return cached!.conn;

  if (!cached!.promise) {
    const uri = getMongoUri();
    cached!.promise = mongoose.connect(uri).then((m) => m);
  }

  cached!.conn = await cached!.promise;
  return cached!.conn;
}
