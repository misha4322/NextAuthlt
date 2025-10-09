import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import CredentialsProvider from "next-auth/providers/credentials";
import pool from '@/lib/db';
import { verifyPassword } from '@/lib/auth-utils';

// ... Yandex provider и другие провайдеры ...

const credentialsProvider = CredentialsProvider({
  name: "Email и пароль",
  credentials: {
    email: { label: "Email", type: "email" },
    password: { label: "Пароль", type: "password" }
  },
  async authorize(credentials) {
    if (!credentials?.email || !credentials?.password) {
      throw new Error("Email и пароль обязательны");
    }

    try {
      // Ищем пользователя в базе
      const result = await pool.query(
        'SELECT id, email, password, name FROM users WHERE email = $1',
        [credentials.email]
      );

      if (result.rows.length === 0) {
        throw new Error("Пользователь не найден");
      }

      const user = result.rows[0];

      // Проверяем пароль
      const isValidPassword = await verifyPassword(credentials.password, user.password);

      if (!isValidPassword) {
        throw new Error("Неверный пароль");
      }

      // Возвращаем данные пользователя без пароля
      return {
        id: user.id,
        email: user.email,
        name: user.name,
      };
    } catch (error) {
      console.error('Auth error:', error);
      throw new Error("Ошибка аутентификации");
    }
  }
});

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
    yandexProvider,
    credentialsProvider, // Добавляем Credentials provider
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 дней
  },
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.provider = account?.provider || 'credentials';
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.provider = token.provider as string;
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
    signUp: '/auth/register',
  },
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };S