import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import { authenticationRouter } from './routes/authenticationRouter.js';
import { issueRouter } from './routes/issueRouter.js';
import { commentRouter } from './routes/commentRouter.js';
import { userRouter } from './routes/userRouter.js';
import { apiDocsRouter } from './utils/swaggerUI.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { authenticateToken } from './middlewares/authorization.js';

// Configurazione dotenv per variabili ambiente
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware per il logging delle richieste
app.use(morgan('dev'));

// Middleware di sicurezza
// Le immagini servite da /uploads devono poter essere caricate dal frontend Angular, che gira su un'origine diversa
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Authorization', 'Content-Type']
}));

// Middleware per il parsing del corpo delle richieste JSON
app.use(express.json());

// Serve i file statici dalla cartella uploads
app.use('/uploads', express.static('uploads'));

// Setup Swagger UI per la documentazione API in /api-docs
app.use(apiDocsRouter);

// Definizione delle routes
app.use('/api/auth', authenticationRouter);

app.use(authenticateToken); // Tutte le rotte successive richiedono autenticazione
app.use('/api/issues', issueRouter);
app.use('/api/issues/:issueId/comments', commentRouter);
app.use('/api/users', userRouter);

// Middleware per gestire gli errori
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
