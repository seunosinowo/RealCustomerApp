// Seed file disabled for end-to-end testing
// Use this file only if you want to populate the database with sample data
// For pure end-to-end testing, start with a clean database

const { prisma } = require('./config/database');
const { hashPassword } = require('./utils/auth');

const seedData = async () => {
  console.log('🚫 Seeding is disabled for end-to-end testing');
  console.log('💡 To enable seeding, uncomment the code in this file');
  console.log('📝 For testing, create users and organizations via the API');
  
  // Uncomment below to enable seeding:
  /*
  try {
    console.log('🌱 Starting database seeding...');

    // Clean up existing data
    await prisma.contactTag.deleteMany();
    await prisma.groupMember.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.group.deleteMany();
    await prisma.teamInvite.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.session.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();

    console.log('🧹 Cleaned existing data');

    // Create demo user
    const hashedPassword = await hashPassword('password123');
    const demoUser = await prisma.user.create({
      data: {
        email: 'demo@realcustomerapp.com',
        password: hashedPassword,
        firstName: 'Demo',
        lastName: 'User',
        emailVerified: true
      }
    });

    console.log('👤 Created demo user');

    // Create demo organization
    const demoOrg = await prisma.organization.create({
      data: {
        name: 'Demo Company',
        slug: 'demo-company',
        description: 'A demo organization for testing',
        creatorId: demoUser.id,
        members: {
          create: {
            userId: demoUser.id,
            role: 'OWNER'
          }
        }
      }
    });

    console.log('🏢 Created demo organization');

    // Create some tags
    const tags = await Promise.all([
      prisma.tag.create({
        data: {
          name: 'VIP',
          color: '#FF6B6B',
          organizationId: demoOrg.id
        }
      }),
      prisma.tag.create({
        data: {
          name: 'Newsletter',
          color: '#4ECDC4',
          organizationId: demoOrg.id
        }
      }),
      prisma.tag.create({
        data: {
          name: 'Active',
          color: '#45B7D1',
          organizationId: demoOrg.id
        }
      })
    ]);

    console.log('🏷️ Created tags');

    // Create some groups
    const groups = await Promise.all([
      prisma.group.create({
        data: {
          name: 'Customers',
          color: '#96CEB4',
          organizationId: demoOrg.id
        }
      }),
      prisma.group.create({
        data: {
          name: 'Leads',
          color: '#FFEAA7',
          organizationId: demoOrg.id
        }
      })
    ]);

    console.log('👥 Created groups');

    // Create sample contacts
    const contacts = await Promise.all([
      prisma.contact.create({
        data: {
          email: 'john.doe@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '+1234567890',
          tags: ['VIP', 'Active'],
          metadata: {
            source: 'website',
            lastPurchase: '2024-01-15'
          },
          organizationId: demoOrg.id
        }
      }),
      prisma.contact.create({
        data: {
          email: 'jane.smith@example.com',
          firstName: 'Jane',
          lastName: 'Smith',
          phone: '+0987654321',
          tags: ['Newsletter'],
          metadata: {
            source: 'social-media',
            signupDate: '2024-02-01'
          },
          organizationId: demoOrg.id
        }
      }),
      prisma.contact.create({
        data: {
          email: 'mike.wilson@example.com',
          firstName: 'Mike',
          lastName: 'Wilson',
          tags: ['Leads'],
          metadata: {
            source: 'referral',
            leadScore: 85
          },
          organizationId: demoOrg.id
        }
      })
    ]);

    console.log('📇 Created sample contacts');

    // Create contact-tag relationships
    await Promise.all([
      prisma.contactTag.createMany({
        data: [
          { contactId: contacts[0].id, tagId: tags[0].id }, // John - VIP
          { contactId: contacts[0].id, tagId: tags[2].id }, // John - Active
          { contactId: contacts[1].id, tagId: tags[1].id }, // Jane - Newsletter
        ]
      })
    ]);

    // Create contact-group relationships
    await Promise.all([
      prisma.groupMember.createMany({
        data: [
          { contactId: contacts[0].id, groupId: groups[0].id }, // John - Customers
          { contactId: contacts[1].id, groupId: groups[0].id }, // Jane - Customers
          { contactId: contacts[2].id, groupId: groups[1].id }, // Mike - Leads
        ]
      })
    ]);

    console.log('🔗 Created relationships');

    console.log('✅ Database seeding completed successfully!');
    console.log('\n📋 Login credentials:');
    console.log('Email: demo@realcustomerapp.com');
    console.log('Password: password123');
    console.log('\n🌐 Organization: Demo Company (demo-company)');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
  */
};

// Run seed if called directly
if (require.main === module) {
  seedData()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = seedData;
