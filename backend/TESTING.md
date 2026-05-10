# End-to-End Backend Testing Guide

This guide helps you test the complete backend API flow without any pre-seeded data or frontend connection.

## 🚀 Quick Start

### 1. Setup Database
```bash
cd backend
npm install

# Set up your .env file (copy from .env example)
# Make sure DATABASE_URL is correct

# Generate Prisma client
npm run prisma:generate

# Run database migrations (creates clean database)
npm run prisma:migrate

# Start server
npm run dev
```

Server will start on `http://localhost:5000`

### 2. Test Health Check
```bash
curl http://localhost:5000/api/health
```
Expected response:
```json
{"status":"OK","timestamp":"2024-01-01T00:00:00.000Z"}
```

## 🧪 Complete Testing Flow

### **Step 1: User Registration**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User"
  }'
```

Expected response:
```json
{
  "message": "User registered successfully. Please check your email to verify your account.",
  "user": {
    "id": "user_id_here",
    "email": "test@example.com",
    "firstName": "Test",
    "lastName": "User",
    "emailVerified": false,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### **Step 2: Email Verification (Optional for Testing)**
Since you might not have email configured, you can skip verification for testing by manually updating the database:

```sql
-- Connect to your PostgreSQL database
UPDATE users SET email_verified = true, email_token = null WHERE email = 'test@example.com';
```

### **Step 3: User Login**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

Expected response:
```json
{
  "message": "Login successful",
  "user": {
    "id": "user_id_here",
    "email": "test@example.com",
    "firstName": "Test",
    "lastName": "User",
    "emailVerified": true,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "organizationMemberships": []
  },
  "tokens": {
    "accessToken": "jwt_access_token_here",
    "refreshToken": "jwt_refresh_token_here"
  }
}
```

**Save the accessToken for subsequent requests!**

### **Step 4: Create Organization**
```bash
curl -X POST http://localhost:5000/api/organizations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "name": "Test Organization",
    "description": "A test organization for API testing"
  }'
```

Expected response:
```json
{
  "message": "Organization created successfully",
  "organization": {
    "id": "org_id_here",
    "name": "Test Organization",
    "description": "A test organization for API testing",
    "slug": "test-organization",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "members": [
      {
        "id": "member_id_here",
        "role": "OWNER",
        "joinedAt": "2024-01-01T00:00:00.000Z",
        "user": {
          "id": "user_id_here",
          "email": "test@example.com",
          "firstName": "Test",
          "lastName": "User"
        }
      }
    ]
  }
}
```

**Save the organizationId for subsequent requests!**

### **Step 5: Get Organizations**
```bash
curl -X GET http://localhost:5000/api/organizations \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### **Step 6: Create Contacts**
```bash
curl -X POST http://localhost:5000/api/contacts/YOUR_ORG_ID \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "email": "contact1@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "phone": "+1234567890",
    "tags": ["VIP", "Customer"],
    "groups": ["Customers"],
    "metadata": {
      "source": "website",
      "leadScore": 85
    }
  }'
```

### **Step 7: Get Contacts**
```bash
curl -X GET http://localhost:5000/api/contacts/YOUR_ORG_ID \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### **Step 8: Invite Team Member**
```bash
curl -X POST http://localhost:5000/api/team/invite \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "email": "teammate@example.com",
    "organizationId": "YOUR_ORG_ID",
    "role": "ADMIN"
  }'
```

### **Step 9: Get Team Members**
```bash
curl -X GET http://localhost:5000/api/team/members/YOUR_ORG_ID \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### **Step 10: Test CSV Import**
Create a test CSV file `contacts.csv`:
```csv
email,firstName,lastName,phone,tags,groups
jane@example.com,Jane,Smith,+0987654321,Newsletter,Customer
mike@example.com,Mike,Johnson,+1122334455,VIP,Lead
```

```bash
curl -X POST http://localhost:5000/api/contacts/YOUR_ORG_ID/import \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -F "file=@contacts.csv"
```

## 🔧 Testing Tools

### **Using Postman/Insomnia**
1. Import this collection:
```json
{
  "info": {
    "name": "Real Customer App API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    {
      "key": "baseUrl",
      "value": "http://localhost:5000/api"
    },
    {
      "key": "accessToken",
      "value": ""
    },
    {
      "key": "organizationId",
      "value": ""
    }
  ]
}
```

### **Using curl Scripts**
Create a test script `test-api.sh`:
```bash
#!/bin/bash

BASE_URL="http://localhost:5000/api"

# Test variables
EMAIL="test@example.com"
PASSWORD="password123"
FIRST_NAME="Test"
LAST_NAME="User"

echo "🧪 Starting API Tests..."

# 1. Register
echo "1. Registering user..."
REGISTER_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"firstName\":\"$FIRST_NAME\",\"lastName\":\"$LAST_NAME\"}")

echo $REGISTER_RESPONSE

# 2. Login
echo "2. Logging in..."
LOGIN_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

ACCESS_TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.tokens.accessToken')
echo "Access Token: $ACCESS_TOKEN"

# 3. Create Organization
echo "3. Creating organization..."
ORG_RESPONSE=$(curl -s -X POST "$BASE_URL/organizations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -d '{"name":"Test Org","description":"Test organization"}')

ORG_ID=$(echo $ORG_RESPONSE | jq -r '.organization.id')
echo "Organization ID: $ORG_ID"

# 4. Create Contact
echo "4. Creating contact..."
CONTACT_RESPONSE=$(curl -s -X POST "$BASE_URL/contacts/$ORG_ID" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -d '{"email":"contact@example.com","firstName":"Contact","lastName":"Test"}')

echo $CONTACT_RESPONSE

echo "✅ API Tests Complete!"
```

## 🐛 Common Issues & Solutions

### **Database Connection Issues**
- Ensure PostgreSQL is running
- Check DATABASE_URL in .env
- Run `npm run prisma:migrate`

### **Email Verification Issues**
- For testing, skip email verification by updating database directly
- Or configure SMTP settings in .env

### **Authentication Issues**
- Ensure you're using the correct access token
- Check token hasn't expired (7 days default)
- Verify Authorization header format: `Bearer TOKEN`

### **CORS Issues**
- Ensure FRONTEND_URL in .env matches your testing tool
- For curl, CORS shouldn't be an issue

### **Permission Issues**
- Ensure user is organization member
- Check role permissions (OWNER > ADMIN > MEMBER)

## 📊 Expected Database State After Testing

After running the complete flow, your database should contain:

1. **Users Table**: 1 user (test@example.com)
2. **Organizations Table**: 1 organization (Test Organization)
3. **OrganizationMembers Table**: 1 record (OWNER role)
4. **Contacts Table**: Multiple contacts
5. **Tags Table**: Tags created from contacts
6. **Groups Table**: Groups created from contacts
7. **TeamInvites Table**: Pending invitations

## 🔄 Reset for Fresh Testing

To reset everything and start fresh:
```bash
# Reset database (deletes all data)
npx prisma migrate reset

# Restart server
npm run dev
```

## 📝 Test Checklist

- [ ] User registration works
- [ ] User login returns tokens
- [ ] Protected routes require authentication
- [ ] Organization creation works
- [ ] Contact CRUD operations work
- [ ] CSV import processes correctly
- [ ] Team invitation system works
- [ ] Role-based permissions work
- [ ] Error handling is appropriate
- [ ] Rate limiting is functional

This setup allows you to test the complete backend functionality without any frontend or pre-seeded data!
