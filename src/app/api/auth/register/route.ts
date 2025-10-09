import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { hashPassword, generateVerificationToken, validateEmail, validatePassword } from '@/lib/auth-utils';

export async function POST(request: NextRequest) {
  try {
    const { email, password, name } = await request.json();

    // Валидация входных данных
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Все поля обязательны для заполнения' },
        { status: 400 }
      );
    }

    if (!validateEmail(email)) {
      return NextResponse.json(
        { error: 'Некорректный формат email' },
        { status: 400 }
      );
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return NextResponse.json(
        { error: 'Ненадежный пароль', details: passwordValidation.errors },
        { status: 400 }
      );
    }

    // Проверяем существование пользователя
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return NextResponse.json(
        { error: 'Пользователь с таким email уже существует' },
        { status: 409 }
      );
    }

    // Хешируем пароль
    const hashedPassword = await hashPassword(password);
    
    // Генерируем токен верификации
    const verificationToken = generateVerificationToken();
    const verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 часа

    // Создаем пользователя
    const userId = crypto.randomUUID();
    
    await pool.query(
      `INSERT INTO users (id, email, password, name, verification_token) 
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, email, hashedPassword, name, verificationToken]
    );

    // TODO: Отправка email с токеном верификации
    console.log(`Verification token for ${email}: ${verificationToken}`);

    return NextResponse.json(
      { 
        message: 'Пользователь успешно зарегистрирован. Проверьте email для верификации.',
        userId 
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 }
    );
  }
}