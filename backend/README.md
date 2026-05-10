# Real Customer App Backend

A Node.js/Express API for the Real Customer App with authentication, organization management, team collaboration, and contact management features.

## Features

### Authentication
- User registration and login
- Email verification
- Password reset
- Session management with JWT tokens
- Protected routes

### Organizations
- Create and manage organizations
- Organization switching
- Member management
- Role-based permissions (Owner, Admin, Member)

### Team Management
- Invite team members via email
- Accept/reject invitations
- Role management
- Member removal

### Contacts
- CRUD operations for contacts
- CSV import functionality
- Tag and group management
- Advanced filtering and search

## Tech Stack

- **Node.js** with Express.js
- **PostgreSQL** with Prisma ORM
- **JWT** for authentication
- **Nodemailer** for email sending
- **Multer** for file uploads
- **bcryptjs** for password hashing

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- PostgreSQL database
- SMTP server for emails (Gmail recommended)

### Installation

1. Clone the repository and navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

4. Configure your `.env` file:
```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/real_customer_app?schema=public"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="7d"

# Server
PORT=5000
NODE_ENV="development"

# Email (Nodemailer)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"
FROM_EMAIL="noreply@realcustomerapp.com"
FROM_NAME="Real Customer App"

# Frontend URL (for CORS)
FRONTEND_URL="http://localhost:3000"

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

5. Set up the database:
```bash
# Generate Prisma client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# (Optional) Seed the database with sample data
npm run prisma:seed
```

### Running the Server

Development mode (with auto-restart):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/verify-email` - Verify email address
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password
- `GET /api/auth/me` - Get current user info

### Organizations
- `POST /api/organizations` - Create organization
- `GET /api/organizations` - Get user's organizations
- `GET /api/organizations/:id` - Get organization details
- `PUT /api/organizations/:id` - Update organization
- `DELETE /api/organizations/:id` - Delete organization
- `POST /api/organizations/:id/switch` - Switch to organization
- `GET /api/organizations/:id/stats` - Get organization stats

### Team Management
- `POST /api/team/invite` - Invite team member
- `POST /api/team/accept` - Accept invitation
- `GET /api/team/invites/:organizationId` - Get pending invites
- `GET /api/team/members/:organizationId` - Get team members
- `DELETE /api/team/members/:userId` - Remove team member
- `PUT /api/team/members/:userId/role` - Update member role
- `DELETE /api/team/invites/:inviteId` - Cancel invite

### Contacts
- `GET /api/contacts/:organizationId` - Get contacts (with pagination, search, filters)
- `GET /api/contacts/:organizationId/:contactId` - Get single contact
- `POST /api/contacts/:organizationId` - Create contact
- `PUT /api/contacts/:organizationId/:contactId` - Update contact
- `DELETE /api/contacts/:organizationId/:contactId` - Delete contact
- `POST /api/contacts/:organizationId/import` - Import contacts from CSV
- `GET /api/contacts/:organizationId/tags` - Get organization tags
- `GET /api/contacts/:organizationId/groups` - Get organization groups

## Database Schema

The application uses the following main models:

- **User** - User accounts and authentication
- **Organization** - Organization/tenant data
- **OrganizationMember** - User-organization relationships with roles
- **TeamInvite** - Team invitation system
- **Session** - User session management
- **Contact** - Contact records
- **Tag** - Contact tags
- **Group** - Contact groups
- **ContactTag** - Many-to-many relationship between contacts and tags
- **GroupMember** - Many-to-many relationship between contacts and groups

## Authentication Flow

1. **Registration**: User signs up → receives verification email
2. **Login**: User provides credentials → receives JWT tokens
3. **Protected Routes**: Include `Authorization: Bearer <token>` header
4. **Token Refresh**: Use refresh token to get new access token
5. **Logout**: Invalidate session token

## Email Templates

The system includes email templates for:
- Welcome/Email verification
- Password reset
- Team invitations

## Security Features

- Password hashing with bcrypt
- JWT token authentication
- Rate limiting
- CORS protection
- Input validation
- SQL injection prevention (via Prisma)
- Session management

## Development

### Database Management
```bash
# View database
npm run prisma:studio

# Reset database
npx prisma migrate reset

# Generate new migration
npx prisma migrate dev --name <migration-name>
```

### Testing
The API includes comprehensive validation and error handling. Test endpoints using tools like Postman or Insomnia.

### Demo Data
Run the seed script to populate the database with sample data:
```bash
npm run prisma:seed
```

This creates:
- Demo user: `demo@realcustomerapp.com` / `password123`
- Demo organization: "Demo Company"
- Sample contacts, tags, and groups

## Environment Variables

Make sure to set these important variables in production:

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Strong secret for JWT signing
- `SMTP_*` - Email server configuration
- `FRONTEND_URL` - Your frontend URL for CORS
- `NODE_ENV=production`

## License

MIT
