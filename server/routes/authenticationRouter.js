import express from 'express';
import { AuthController } from '../controllers/AuthController.js';
import { issueToken } from '../utils/JwtUtils.js';

export const authenticationRouter = express.Router();

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Authenticate user
 *     description: >
 *       Checks the user's email and password and returns a signed JWT with limited validity.
 *       The client must send the token in the `Authorization: Bearer <token>` header of every
 *       following request. Accounts are created only by an Admin (`POST /api/users`), so
 *       there is no signup endpoint.
 *     tags: [Authentication]
 *     requestBody:
 *       description: User credentials for authentication
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "roberto.esposito@bugboard.it"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "SeCurePa55"
 *     responses:
 *       200:
 *         description: User authenticated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwicm9sZSI6IkFETUlOIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
 *       400:
 *         description: Missing email or password
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Email and password are required"
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Invalid email or password"
 *       403:
 *         description: The account has been deactivated by an Admin
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Account deactivated"
 */
authenticationRouter.post('/login', async (req, res, next) => {
  try {
    const user = await AuthController.checkCredentials(req.body);
    const token = issueToken(user);
    res.json({ token });
  } catch (err) {
    next(err);
  }
});
