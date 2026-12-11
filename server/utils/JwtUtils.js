import Jwt from 'jsonwebtoken';

const TOKEN_TTL = '2h';

export function issueToken(user) {
    const payload = {
        sub: user.id,   // claim standard per l'identificativo del soggetto
        name: user.name,
        email: user.email,
        role: user.role,
    };

    return Jwt.sign(payload, process.env.TOKEN_SECRET, { expiresIn: TOKEN_TTL });
}

export function isTokenValid(token, callback) {
    Jwt.verify(token, process.env.TOKEN_SECRET, callback);
}
