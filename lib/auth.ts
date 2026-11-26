
import type { NextAuthOptions } from "next-auth";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const isGoogleAuthConfigured = Boolean(
  googleClientId && googleClientSecret
);

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export const authOptions: NextAuthOptions = {
  providers: isGoogleAuthConfigured
    ? [
        GoogleProvider({
          clientId: googleClientId!,
          clientSecret: googleClientSecret!,
          allowDangerousEmailAccountLinking: false,
        }),
      ]
    : [],

  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },

  useSecureCookies: process.env.NODE_ENV === "production",

  pages: {
    signIn: "/login",
  },

  callbacks: {
    async signIn({ account, profile }) {
      if (!isGoogleAuthConfigured || account?.provider !== "google") {
        return false;
      }

      const googleProfile = profile as GoogleProfile | undefined;
      if (!googleProfile?.email || googleProfile.email_verified !== true) {
        return false;
      }

      const email = normalizeEmail(googleProfile.email);
      const existingUsers = await prisma.orm.User.all();
      let user = existingUsers.find(
        (candidate) => normalizeEmail(candidate.email) === email
      );

      if (!user) {
        user = await prisma.orm.User.create({
          email,
          name: googleProfile.name?.trim().slice(0, 120) || null,
        });
      }

      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        const email = user.email ? normalizeEmail(user.email) : null;
        if (!email) return token;

        const users = await prisma.orm.User.all();
        const databaseUser = users.find(
          (candidate) => normalizeEmail(candidate.email) === email
        );
        if (databaseUser) token.id = String(databaseUser.id);
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        (session.user as typeof session.user & { id: string }).id =
          token.id as string;
      }
      return session;
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
};

type SessionResult =
  | { session: Awaited<ReturnType<typeof getServerSession>>; userId: number; error: null }
  | { session: null; userId: null; error: NextResponse };

/**
 * Require an authenticated session. Returns the session and userId,
 * or a 401 NextResponse if the user is not authenticated.
 */
export async function requireSession(): Promise<SessionResult> {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      session: null,
      userId: null,
      error: NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const userId = Number((session.user as { id?: string }).id);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      session: null,
      userId: null,
      error: NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { session, userId, error: null };
}

/**
 * Strict ownership check.
 * Unassigned legacy documents remain stored but are inaccessible
 * until they are explicitly assigned to an authorized owner.
 */
export function canAccessDocument(
  documentUserId: number | null,
  requestingUserId: number
): boolean {
  return documentUserId !== null && documentUserId === requestingUserId;
}
