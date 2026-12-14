import express from 'express';
import { UserController } from '../controllers/UserController.js';
import { authorizeRoles } from '../middlewares/authorization.js';
import { RoleType } from '../data/enums/RoleType.js';

export const userRouter = express.Router();

// User management is reserved to Admins; every user can only change their own password
const isAdmin = authorizeRoles(RoleType.ADMIN);

/**
 * @swagger
 * /api/users/me/password:
 *   put:
 *     summary: Change own password
 *     description: >
 *       Changes the password of the authenticated user. The current password must be sent
 *       together with the new one, which must have at least 8 characters, an uppercase letter,
 *       a lowercase letter and a digit. The token already issued stays valid.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 format: password
 *                 example: "SeCurePa55"
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 example: "N3wSeCurePa55"
 *     responses:
 *       204:
 *         description: Password changed
 *       400:
 *         description: Missing fields, wrong current password or new password not valid
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: The account has been deactivated by an Admin
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
userRouter.put('/me/password', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const passwordData = {
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    };
    await UserController.changePassword(req.user.sub, passwordData);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List users
 *     description: >
 *       Returns the users with optional keyword search, filters and pagination, sorted by
 *       surname and name. The role filter accepts a single value or a comma-separated list
 *       (e.g. `?role=DEVELOPER,ADMIN`). Available to Admins only.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Keyword searched in name, surname and email (case insensitive)
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           example: "DEVELOPER,ADMIN"
 *         description: Filter by role (ADMIN, DEVELOPER, STAKEHOLDER)
 *       - in: query
 *         name: active
 *         schema:
 *           type: boolean
 *         description: Filter by active or deactivated users
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Maximum users per page
 *     responses:
 *       200:
 *         description: A page of users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 10
 *                     totalItems:
 *                       type: integer
 *                       example: 11
 *                     totalPages:
 *                       type: integer
 *                       example: 2
 *                     hasNextPage:
 *                       type: boolean
 *                       example: true
 *                     hasPreviousPage:
 *                       type: boolean
 *                       example: false
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           example: "7a1d3c5e-2b4f-4e6a-8c9d-0f1e2d3c4b5a"
 *         name:
 *           type: string
 *           example: "Roberto"
 *         surname:
 *           type: string
 *           example: "Esposito"
 *         email:
 *           type: string
 *           format: email
 *           example: "roberto.esposito@bugboard.it"
 *         role:
 *           type: string
 *           enum: [ADMIN, DEVELOPER, STAKEHOLDER]
 *         active:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */
userRouter.get('/', isAdmin, async (req, res, next) => {
  try {
    const users = await UserController.getAllUsers(req.query);
    res.json(users);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create a user
 *     description: >
 *       Creates a new active user. Name, surname, email and password are required; the role
 *       is optional (default DEVELOPER). Name and surname can contain only letters, apostrophes
 *       and spaces (2-30 characters); the password must have at least 8 characters, an uppercase
 *       letter, a lowercase letter and a digit. Available to Admins only.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NewUser'
 *     responses:
 *       201:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       409:
 *         description: A user with the same email already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 * components:
 *   schemas:
 *     NewUser:
 *       type: object
 *       required: [name, surname, email, password]
 *       properties:
 *         name:
 *           type: string
 *           minLength: 2
 *           maxLength: 30
 *           example: "Luigi"
 *         surname:
 *           type: string
 *           minLength: 2
 *           maxLength: 30
 *           example: "D'Amato"
 *         email:
 *           type: string
 *           format: email
 *           example: "luigi.damato@bugboard.it"
 *         password:
 *           type: string
 *           format: password
 *           minLength: 8
 *           example: "SeCurePa55"
 *         role:
 *           type: string
 *           enum: [ADMIN, DEVELOPER, STAKEHOLDER]
 */
userRouter.post('/', isAdmin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const userData = {
      name: body.name,
      surname: body.surname,
      email: body.email,
      password: body.password,
      role: body.role,
    };
    const newUser = await UserController.createUser(userData, req.user.sub);
    res.status(201).json(newUser);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/users/{userId}:
 *   put:
 *     summary: Deactivate or reactivate a user
 *     description: >
 *       Sets the `active` flag of a user. Users are never deleted: a deactivated user can no
 *       longer log in, but the issues and comments they wrote remain available. At least one
 *       Admin must always remain active. Available to Admins only.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [active]
 *             properties:
 *               active:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: User updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Invalid input data, or the user is the last active Admin
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         description: The user does not exist
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
userRouter.put('/:userId', isAdmin, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const userData = {
      active: body.active,
    };
    const updatedUser = await UserController.updateUser(req.params.userId, userData);
    res.json(updatedUser);
  } catch (err) {
    next(err);
  }
});
