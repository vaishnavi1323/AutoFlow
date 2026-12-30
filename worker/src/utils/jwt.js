import { SignJWT, jwtVerify } from 'jose';

const encoder = new TextEncoder();

export async function signToken(userId, secret, expiresIn = '7d') {
  return new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(encoder.encode(secret));
}

export async function verifyToken(token, secret) {
  const { payload } = await jwtVerify(token, encoder.encode(secret), {
    algorithms: ['HS256'],
  });
  return payload;
}
