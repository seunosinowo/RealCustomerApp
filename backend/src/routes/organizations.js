const express = require('express');
const { body, validationResult } = require('express-validator');
const { prisma } = require('../config/database');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// Create organization
router.post('/', protect, [
  body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Organization name must be 1-100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('slug').optional().trim().matches(/^[a-z0-9-]+$/).withMessage('Slug must contain only lowercase letters, numbers, and hyphens'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { name, description, slug } = req.body;

    // Generate slug if not provided
    const organizationSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    // Check if slug is already taken
    const existingOrg = await prisma.organization.findUnique({
      where: { slug: organizationSlug }
    });

    if (existingOrg) {
      return res.status(400).json({ 
        error: 'Organization with this slug already exists' 
      });
    }

    // Create organization
    const organization = await prisma.organization.create({
      data: {
        name,
        description,
        slug: organizationSlug,
        creatorId: req.user.id,
        members: {
          create: {
            userId: req.user.id,
            role: 'OWNER'
          }
        }
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatar: true
              }
            }
          }
        }
      }
    });

    res.status(201).json({
      message: 'Organization created successfully',
      organization
    });
  } catch (error) {
    console.error('Create organization error:', error);
    res.status(500).json({ error: 'Failed to create organization' });
  }
});

// Get user's organizations
router.get('/', protect, async (req, res) => {
  try {
    const organizations = await prisma.organization.findMany({
      where: {
        members: {
          some: {
            userId: req.user.id
          }
        }
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatar: true
              }
            }
          }
        },
        _count: {
          select: {
            contacts: true,
            tags: true,
            groups: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ organizations });
  } catch (error) {
    console.error('Get organizations error:', error);
    res.status(500).json({ error: 'Failed to fetch organizations' });
  }
});

// Get organization by ID
router.get('/:organizationId', protect, async (req, res) => {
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

    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatar: true
              }
            }
          },
          orderBy: {
            joinedAt: 'asc'
          }
        },
        _count: {
          select: {
            contacts: true,
            tags: true,
            groups: true
          }
        }
      }
    });

    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    res.json({ organization });
  } catch (error) {
    console.error('Get organization error:', error);
    res.status(500).json({ error: 'Failed to fetch organization' });
  }
});

// Update organization
router.put('/:organizationId', protect, [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Organization name must be 1-100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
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
    const { name, description } = req.body;

    // Check if user is admin or owner
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership || !['ADMIN', 'OWNER'].includes(membership.role)) {
      return res.status(403).json({ error: 'Access denied. Admin or owner role required.' });
    }

    // Update organization
    const organization = await prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description })
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatar: true
              }
            }
          }
        }
      }
    });

    res.json({
      message: 'Organization updated successfully',
      organization
    });
  } catch (error) {
    console.error('Update organization error:', error);
    res.status(500).json({ error: 'Failed to update organization' });
  }
});

// Delete organization
router.delete('/:organizationId', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;

    // Check if user is owner
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership || membership.role !== 'OWNER') {
      return res.status(403).json({ error: 'Access denied. Only owner can delete organization.' });
    }

    // Delete organization (cascade will handle related records)
    await prisma.organization.delete({
      where: { id: organizationId }
    });

    res.json({ message: 'Organization deleted successfully' });
  } catch (error) {
    console.error('Delete organization error:', error);
    res.status(500).json({ error: 'Failed to delete organization' });
  }
});

// Switch organization (set as active)
router.post('/:organizationId/switch', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;

    // Check if user is a member
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      },
      include: {
        organization: true
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied. Not a member of this organization.' });
    }

    // Update last active time
    await prisma.organizationMember.update({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      },
      data: {
        lastActiveAt: new Date()
      }
    });

    res.json({
      message: 'Switched to organization successfully',
      organization: membership.organization,
      role: membership.role
    });
  } catch (error) {
    console.error('Switch organization error:', error);
    res.status(500).json({ error: 'Failed to switch organization' });
  }
});

// Get organization statistics
router.get('/:organizationId/stats', protect, async (req, res) => {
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

    // Get statistics
    const [
      totalContacts,
      totalTags,
      totalGroups,
      recentActivity
    ] = await Promise.all([
      prisma.contact.count({
        where: { organizationId }
      }),
      prisma.tag.count({
        where: { organizationId }
      }),
      prisma.group.count({
        where: { organizationId }
      }),
      prisma.contact.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          createdAt: true
        }
      })
    ]);

    res.json({
      stats: {
        totalContacts,
        totalTags,
        totalGroups,
        recentActivity
      }
    });
  } catch (error) {
    console.error('Get organization stats error:', error);
    res.status(500).json({ error: 'Failed to fetch organization statistics' });
  }
});

module.exports = router;
