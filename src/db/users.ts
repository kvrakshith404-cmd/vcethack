import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, fullName?: string) {
  const safeEmail = email || `${uid}@users.knowflow.local`;
  const resolvedName = (fullName || safeEmail.split('@')[0] || 'Researcher').trim();
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        fullName: resolvedName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function updateUserFullName(uid: string, fullName: string) {
  try {
    const result = await db
      .update(users)
      .set({
        fullName: fullName.trim(),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return result[0] || null;
  } catch (error) {
    console.error('Database query failed in updateUserFullName:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}
