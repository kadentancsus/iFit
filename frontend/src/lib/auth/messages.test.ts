import { describe, expect, it } from 'vitest';

import { authErrorMessage, NETWORK_MESSAGE, usernameToEmail, validateCredentials } from './messages';

describe('usernameToEmail', () => {
  it('normalizes case and whitespace for signup and login', () => {
    expect(usernameToEmail(' ADMIN ')).toBe('admin@ifit.test');
    expect(usernameToEmail('Test_User-1')).toBe('test_user-1@ifit.test');
  });
});

describe('validateCredentials', () => {
  it('accepts a valid sign-in and sign-up', () => {
    expect(validateCredentials({ username: ' admin ', password: 'admin' }, 'login')).toEqual({});
    expect(
      validateCredentials({ username: 'sam', password: 'longenough', displayName: 'Sam' }, 'signup'),
    ).toEqual({});
  });

  it('names each missing or malformed field', () => {
    expect(validateCredentials({ username: '', password: '' }, 'login')).toEqual({
      username: 'Enter your username.',
      password: 'Enter your password.',
    });
    expect(validateCredentials({ username: 'not a username', password: 'x' }, 'login').username).toMatch(
      /letters, numbers/,
    );
  });

  it('applies password and name rules only when creating an account', () => {
    expect(validateCredentials({ username: 'admin', password: 'short' }, 'login')).toEqual({});
    expect(validateCredentials({ username: 'admin', password: 'short' }, 'signup').password).toBe(
      'Use at least 8 characters.',
    );
    expect(
      validateCredentials({ username: 'admin', password: 'x'.repeat(73) }, 'signup').password,
    ).toBe('Use at most 72 characters.');
    expect(
      validateCredentials(
        { username: 'admin', password: 'longenough', displayName: 'n'.repeat(51) },
        'signup',
      ).displayName,
    ).toBe('Use at most 50 characters.');
  });
});

describe('authErrorMessage', () => {
  it('explains known Supabase errors in plain language', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', status: 400 })).toMatch(/don't match/);
    expect(authErrorMessage({ code: 'email_not_confirmed', status: 400 })).toMatch(/Confirm your email/);
    expect(authErrorMessage({ code: 'user_already_exists', status: 422 })).toMatch(/already exists/);
    expect(authErrorMessage({ code: 'weak_password', status: 422 })).toMatch(/stronger password/);
    expect(authErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
  });

  it('recognises network failures', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', status: 0 })).toBe(NETWORK_MESSAGE);
  });

  it('never shows raw server text', () => {
    const message = authErrorMessage({ status: 500, message: 'pq: relation "auth.users" broke' });
    expect(message).not.toContain('auth.users');
    expect(authErrorMessage(null)).toMatch(/Something went wrong/);
    expect(authErrorMessage('boom')).toMatch(/Something went wrong/);
  });
});
