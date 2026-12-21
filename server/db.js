import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Admin } from './models.js';

let ready; // reused across warm serverless invocations

export function connectDB() {
  ready ??= (async () => {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      // create the first admin once
      await Admin.updateOne(
        { email: ADMIN_EMAIL.toLowerCase() },
        { $setOnInsert: { passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10) } },
        { upsert: true }
      );
    }
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
