const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const csv = require('csv-parser');
const { Readable } = require('stream');
const { prisma } = require('../config/database');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file upload
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});

// Get contacts for organization
router.get('/:organizationId', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;
    const { 
      page = 1, 
      limit = 20, 
      search = '', 
      tags = '', 
      groups = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    // Build filters
    const where = { organizationId };
    
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } }
      ];
    }

    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : tags.split(',');
      where.tags = { hasSome: tagArray };
    }

    // Parse pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // Get contacts and total count
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        skip,
        take,
        orderBy: { [sortBy]: sortOrder },
        include: {
          tags: {
            include: {
              tag: true
            }
          },
          groupMemberships: {
            include: {
              group: true
            }
          }
        }
      }),
      prisma.contact.count({ where })
    ]);

    // Transform the response
    const transformedContacts = contacts.map(contact => ({
      ...contact,
      tags: contact.tags.map(ct => ct.tag),
      groups: contact.groupMemberships.map(gm => gm.group)
    }));

    res.json({
      contacts: transformedContacts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get contacts error:', error);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
});

// Get single contact
router.get('/:organizationId/:contactId', protect, async (req, res) => {
  try {
    const { organizationId, contactId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    const contact = await prisma.contact.findFirst({
      where: {
        id: contactId,
        organizationId
      },
      include: {
        tags: {
          include: {
            tag: true
          }
        },
        groupMemberships: {
          include: {
            group: true
          }
        }
      }
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    // Transform the response
    const transformedContact = {
      ...contact,
      tags: contact.tags.map(ct => ct.tag),
      groups: contact.groupMemberships.map(gm => gm.group)
    };

    res.json({ contact: transformedContact });
  } catch (error) {
    console.error('Get contact error:', error);
    res.status(500).json({ error: 'Failed to fetch contact' });
  }
});

// Create contact
router.post('/:organizationId', protect, [
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('firstName').optional().trim(),
  body('lastName').optional().trim(),
  body('tags').optional().isArray(),
  body('groups').optional().isArray(),
  body('metadata').optional().isObject(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { organizationId } = req.params;
    const { email, phone, firstName, lastName, tags = [], groups = [], metadata } = req.body;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    // Check if contact with email already exists
    if (email) {
      const existingContact = await prisma.contact.findFirst({
        where: {
          email,
          organizationId
        }
      });

      if (existingContact) {
        return res.status(400).json({ error: 'Contact with this email already exists' });
      }
    }

    // Create contact
    const contact = await prisma.contact.create({
      data: {
        email,
        phone,
        firstName,
        lastName,
        tags: tags.filter(tag => typeof tag === 'string'), // Store tag names directly
        metadata,
        organizationId
      }
    });

    // Handle tags
    if (tags.length > 0) {
      for (const tagName of tags) {
        if (typeof tagName === 'string') {
          // Find or create tag
          const tag = await prisma.tag.upsert({
            where: {
              organizationId_name: {
                organizationId,
                name: tagName
              }
            },
            update: {},
            create: {
              name: tagName,
              organizationId
            }
          });

          // Create contact-tag relationship
          await prisma.contactTag.create({
            data: {
              contactId: contact.id,
              tagId: tag.id
            }
          });
        }
      }
    }

    // Handle groups
    if (groups.length > 0) {
      for (const groupName of groups) {
        if (typeof groupName === 'string') {
          // Find or create group
          const group = await prisma.group.upsert({
            where: {
              organizationId_name: {
                organizationId,
                name: groupName
              }
            },
            update: {},
            create: {
              name: groupName,
              organizationId
            }
          });

          // Create contact-group relationship
          await prisma.groupMember.create({
            data: {
              contactId: contact.id,
              groupId: group.id
            }
          });
        }
      }
    }

    // Fetch the complete contact with relations
    const completeContact = await prisma.contact.findUnique({
      where: { id: contact.id },
      include: {
        tags: {
          include: {
            tag: true
          }
        },
        groupMemberships: {
          include: {
            group: true
          }
        }
      }
    });

    // Transform response
    const transformedContact = {
      ...completeContact,
      tags: completeContact.tags.map(ct => ct.tag),
      groups: completeContact.groupMemberships.map(gm => gm.group)
    };

    res.status(201).json({
      message: 'Contact created successfully',
      contact: transformedContact
    });
  } catch (error) {
    console.error('Create contact error:', error);
    res.status(500).json({ error: 'Failed to create contact' });
  }
});

// Update contact
router.put('/:organizationId/:contactId', protect, [
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('firstName').optional().trim(),
  body('lastName').optional().trim(),
  body('tags').optional().isArray(),
  body('groups').optional().isArray(),
  body('metadata').optional().isObject(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { organizationId, contactId } = req.params;
    const { email, phone, firstName, lastName, tags, groups, metadata } = req.body;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    // Check if contact exists
    const existingContact = await prisma.contact.findFirst({
      where: {
        id: contactId,
        organizationId
      }
    });

    if (!existingContact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    // Check if email conflicts with another contact
    if (email && email !== existingContact.email) {
      const conflictingContact = await prisma.contact.findFirst({
        where: {
          email,
          organizationId,
          id: { not: contactId }
        }
      });

      if (conflictingContact) {
        return res.status(400).json({ error: 'Contact with this email already exists' });
      }
    }

    // Update contact
    const updateData = {
      ...(email !== undefined && { email }),
      ...(phone !== undefined && { phone }),
      ...(firstName !== undefined && { firstName }),
      ...(lastName !== undefined && { lastName }),
      ...(tags !== undefined && { tags: tags.filter(tag => typeof tag === 'string') }),
      ...(metadata !== undefined && { metadata })
    };

    const contact = await prisma.contact.update({
      where: { id: contactId },
      data: updateData
    });

    // Handle tags update
    if (tags !== undefined) {
      // Remove existing tag relationships
      await prisma.contactTag.deleteMany({
        where: { contactId }
      });

      // Add new tag relationships
      for (const tagName of tags) {
        if (typeof tagName === 'string') {
          const tag = await prisma.tag.upsert({
            where: {
              organizationId_name: {
                organizationId,
                name: tagName
              }
            },
            update: {},
            create: {
              name: tagName,
              organizationId
            }
          });

          await prisma.contactTag.create({
            data: {
              contactId,
              tagId: tag.id
            }
          });
        }
      }
    }

    // Handle groups update
    if (groups !== undefined) {
      // Remove existing group relationships
      await prisma.groupMember.deleteMany({
        where: { contactId }
      });

      // Add new group relationships
      for (const groupName of groups) {
        if (typeof groupName === 'string') {
          const group = await prisma.group.upsert({
            where: {
              organizationId_name: {
                organizationId,
                name: groupName
              }
            },
            update: {},
            create: {
              name: groupName,
              organizationId
            }
          });

          await prisma.groupMember.create({
            data: {
              contactId,
              groupId: group.id
            }
          });
        }
      }
    }

    // Fetch the updated contact with relations
    const updatedContact = await prisma.contact.findUnique({
      where: { id: contactId },
      include: {
        tags: {
          include: {
            tag: true
          }
        },
        groupMemberships: {
          include: {
            group: true
          }
        }
      }
    });

    // Transform response
    const transformedContact = {
      ...updatedContact,
      tags: updatedContact.tags.map(ct => ct.tag),
      groups: updatedContact.groupMemberships.map(gm => gm.group)
    };

    res.json({
      message: 'Contact updated successfully',
      contact: transformedContact
    });
  } catch (error) {
    console.error('Update contact error:', error);
    res.status(500).json({ error: 'Failed to update contact' });
  }
});

// Delete contact
router.delete('/:organizationId/:contactId', protect, async (req, res) => {
  try {
    const { organizationId, contactId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    // Check if contact exists
    const contact = await prisma.contact.findFirst({
      where: {
        id: contactId,
        organizationId
      }
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    // Delete contact (cascade will handle related records)
    await prisma.contact.delete({
      where: { id: contactId }
    });

    res.json({ message: 'Contact deleted successfully' });
  } catch (error) {
    console.error('Delete contact error:', error);
    res.status(500).json({ error: 'Failed to delete contact' });
  }
});

// Import contacts from CSV
router.post('/:organizationId/import', protect, upload.single('file'), async (req, res) => {
  try {
    const { organizationId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const results = [];
    const errors = [];
    let processedCount = 0;
    let successCount = 0;

    // Create readable stream from buffer
    const readableStream = new Readable();
    readableStream.push(req.file.buffer);
    readableStream.push(null);

    // Process CSV
    readableStream
      .pipe(csv())
      .on('data', async (data) => {
        processedCount++;
        
        try {
          const { email, phone, firstName, lastName, tags, groups } = data;
          
          // Validate required fields
          if (!email && !phone) {
            errors.push({
              row: processedCount,
              error: 'Either email or phone is required',
              data
            });
            return;
          }

          // Check if contact already exists
          const existingContact = await prisma.contact.findFirst({
            where: {
              organizationId,
              OR: [
                ...(email ? [{ email }] : []),
                ...(phone ? [{ phone }] : [])
              ]
            }
          });

          if (existingContact) {
            errors.push({
              row: processedCount,
              error: 'Contact with this email or phone already exists',
              data
            });
            return;
          }

          // Parse tags and groups if they exist
          const parsedTags = tags ? tags.split(',').map(t => t.trim()).filter(t => t) : [];
          const parsedGroups = groups ? groups.split(',').map(g => g.trim()).filter(g => g) : [];

          // Create contact
          const contact = await prisma.contact.create({
            data: {
              email: email || null,
              phone: phone || null,
              firstName: firstName || null,
              lastName: lastName || null,
              tags: parsedTags,
              organizationId
            }
          });

          // Handle tags
          for (const tagName of parsedTags) {
            const tag = await prisma.tag.upsert({
              where: {
                organizationId_name: {
                  organizationId,
                  name: tagName
                }
              },
              update: {},
              create: {
                name: tagName,
                organizationId
              }
            });

            await prisma.contactTag.create({
              data: {
                contactId: contact.id,
                tagId: tag.id
              }
            });
          }

          // Handle groups
          for (const groupName of parsedGroups) {
            const group = await prisma.group.upsert({
              where: {
                organizationId_name: {
                  organizationId,
                  name: groupName
                }
              },
              update: {},
              create: {
                name: groupName,
                organizationId
              }
            });

            await prisma.groupMember.create({
              data: {
                contactId: contact.id,
                groupId: group.id
              }
            });
          }

          successCount++;
          results.push({
            row: processedCount,
            contactId: contact.id,
            status: 'success'
          });

        } catch (error) {
          errors.push({
            row: processedCount,
            error: error.message,
            data
          });
        }
      })
      .on('end', () => {
        res.json({
          message: 'CSV import completed',
          summary: {
            total: processedCount,
            success: successCount,
            errors: errors.length
          },
          results,
          errors
        });
      })
      .on('error', (error) => {
        console.error('CSV processing error:', error);
        res.status(500).json({ error: 'Failed to process CSV file' });
      });

  } catch (error) {
    console.error('Import contacts error:', error);
    res.status(500).json({ error: 'Failed to import contacts' });
  }
});

// Get tags for organization
router.get('/:organizationId/tags', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    const tags = await prisma.tag.findMany({
      where: { organizationId },
      include: {
        _count: {
          select: {
            contacts: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json({ tags });
  } catch (error) {
    console.error('Get tags error:', error);
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

// Get groups for organization
router.get('/:organizationId/groups', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    const groups = await prisma.group.findMany({
      where: { organizationId },
      include: {
        _count: {
          select: {
            contacts: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json({ groups });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

module.exports = router;
