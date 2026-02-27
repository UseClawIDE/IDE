import { PrivyClient } from "@privy-io/server-auth";
import type { Request, Response, NextFunction } from "express";
import { db } from "./db";
import { users } from "@shared/models/auth";
import { eq, and } from "drizzle-orm";

const privyAppId = process.env.VITE_PRIVY_APP_ID || "";
const privyAppSecret = process.env.PRIVY_APP_SECRET || "";

let privyClient: PrivyClient | null = null;
if (privyAppId && privyAppSecret) {
  privyClient = new PrivyClient(privyAppId, privyAppSecret);
  console.log("[Privy] Initialized with app:", privyAppId.substring(0, 8) + "...");
} else {
  console.warn("[Privy] Missing VITE_PRIVY_APP_ID or PRIVY_APP_SECRET");
}

async function getOrCreateUser(privyUserId: string, email: string | null, name: string | null): Promise<{ id: string; email: string | null; firstName: string | null }> {
  const existing = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.authProvider, "privy"),
        eq(users.providerUserId, privyUserId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    const user = existing[0];
    if ((email && user.email !== email) || (name && user.firstName !== name)) {
      await db
        .update(users)
        .set({
          ...(email && { email }),
          ...(name && { firstName: name }),
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
    }
    return { id: user.id, email: email || user.email, firstName: name || user.firstName };
  }

  const [newUser] = await db
    .insert(users)
    .values({
      email,
      firstName: name,
      authProvider: "privy",
      providerUserId: privyUserId,
    })
    .returning();

  return { id: newUser.id, email, firstName: name };
}

export async function privyAuthMiddleware(req: Request & { privyUser?: any }, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized: No token provided" });
  }

  const token = authHeader.substring(7);

  if (!privyClient) {
    return res.status(500).json({ message: "Auth not configured" });
  }

  try {
    const verifiedClaims = await privyClient.verifyAuthToken(token);
    const privyUserId = verifiedClaims.userId;

    let email: string | null = null;
    let name: string | null = null;

    try {
      const privyUserData = await privyClient.getUser(privyUserId);
      email = privyUserData.email?.address ||
        privyUserData.google?.email ||
        privyUserData.github?.email ||
        null;
      name = privyUserData.google?.name ||
        privyUserData.github?.username ||
        (email ? email.split("@")[0] : null);
    } catch {
    }

    const user = await getOrCreateUser(privyUserId, email, name);

    req.privyUser = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      privyUserId,
    };

    next();
  } catch (err: any) {
    console.error("[Privy] Token verification failed:", err.message);
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function getPrivyUserId(req: any): string {
  return req.privyUser?.id;
}

export async function getPrivyUserInfo(req: any) {
  return req.privyUser;
}
