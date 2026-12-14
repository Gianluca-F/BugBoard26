import swaggerUI from 'swagger-ui-express';
import swaggerJSDoc from 'swagger-jsdoc';
import express from 'express';

// Standard error response: same Error body, only the description changes
const errorResponse = (description) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
    },
  },
});

//generate OpenAPI spec and show swagger ui
// Initialize swagger-jsdoc -> returns validated swagger spec in json format
const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: '3.1.0',
    info: {
      title: 'BugBoard26 API',
      description: 'API documentation for BugBoard26 project',
      version: '1.0.0',
    },
    // Reusable pieces referenced by the route annotations through $ref
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        IssueUser: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string', example: 'Roberto' },
            surname: { type: 'string', example: 'Esposito' },
          },
        },
        Issue: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: '3f6c1a2e-8b4d-4c1e-9a7f-2d5e6b8c9a01' },
            title: { type: 'string', example: 'Incorrect list' },
            description: {
              type: 'string',
              example: 'The issue list is not sorted by priority after a refresh',
            },
            priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            status: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE', 'REJECTED'] },
            type: { type: 'string', enum: ['BUG', 'FEATURE', 'DOCUMENTATION', 'QUESTION'] },
            pathImg: {
              type: ['string', 'null'],
              description: 'Path of the attached image, to be appended to the server URL',
              example: 'uploads/0b7e4a52-6f1d-4a8e-b3c2-9d4f1e2a7c55.png',
            },
            version: {
              type: 'integer',
              description: 'Incremented at every modification; must be sent back with PUT',
              example: 0,
            },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
            reporter: { $ref: '#/components/schemas/IssueUser' },
            updater: { $ref: '#/components/schemas/IssueUser' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            code: { type: 'integer', example: 400 },
            error: { type: 'string', example: 'Title and description are required' },
          },
        },
      },
      responses: {
        BadRequest: errorResponse('Invalid input data'),
        Unauthorized: errorResponse('Missing, invalid or expired token'),
        Forbidden: errorResponse(
          "The user's role is not allowed to perform the operation (e.g. a Stakeholder)"
        ),
        NotFound: errorResponse('The issue does not exist'),
      },
    },
  },
  apis: ['./routes/*Router.js'], // files containing annotations
});

export const apiDocsRouter = express.Router();

apiDocsRouter.use('/api-docs', swaggerUI.serve, swaggerUI.setup(swaggerSpec, { swaggerOptions: { tagsSorter: 'alpha' } }));