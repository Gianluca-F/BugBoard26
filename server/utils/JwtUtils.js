import Jwt from 'jsonwebtoken';

const TOKEN_TTL = '2h';

export function issueToken(user) {
    const payload = {
        sub: user.id,   // claim standard per l'identificativo del soggetto
        name: user.name,
        surname: user.surname,
        email: user.email,
        role: user.role,
    };

    return Jwt.sign(payload, process.env.TOKEN_SECRET, { expiresIn: TOKEN_TTL });
}

export function verifyToken(token) {
    return Jwt.verify(token, process.env.TOKEN_SECRET);
}
