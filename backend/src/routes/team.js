const express = require('express');
const { body, validationResult } = require('express-validator');
const { prisma } = require('../config/database');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/auth');
const { sendEmail, emailTemplates } = require('../utils/email');
const { generateSecureToken } = require('../utils/auth');

const router = express.Router();

// Invite team member
router.post('/invite', protect, [
  body('email').isEmail().normalizeEmail(),
  body('organizationId').notEmpty().withMessage('Organization ID is required'),
  body('role').optional().isIn(['ADMIN', 'MEMBER']).withMessage('Role must be ADMIN or MEMBER'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { email, organizationId, role = 'MEMBER' } = req.body;

    // Check if user has permission (admin or owner)
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership || !['ADMIN', 'OWNER'].includes(membership.role)) {
      return res.status(403).json({ error: 'Access denied. Admin or owner role required to invite members.' });
    }

    // Check if user is already a member
    const existingMember = await prisma.user.findUnique({
      where: { email },
      include: {
        organizationMemberships: {
          where: { organizationId }
        }
      }
    });

    if (existingMember && existingMember.organizationMemberships.length > 0) {
      return res.status(400).json({ error: 'User is already a member of this organization.' });
    }

    // Check if there's already a pending invite
    const existingInvite = await prisma.teamInvite.findFirst({
      where: {
        email,
        organizationId,
        acceptedAt: null,
        expiresAt: {
          gt: new Date()
        }
      }
    });

    if (existingInvite) {
      return res.status(400).json({ error: 'An invitation has already been sent to this email.' });
    }

    // Create invite
    const token = generateSecureToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invite = await prisma.teamInvite.create({
      data: {
        email,
        role,
        token,
        expiresAt,
        senderId: req.user.id,
        organizationId,
        receiverId: existingMember?.id || null
      },
      include: {
        sender: {
          select: {
            firstName: true,
            lastName: true
          }
        },
        organization: {
          select: {
            name: true
          }
        }
      }
    });

    // Send invite email
    const inviteUrl = `${process.env.FRONTEND_URL}/invite?token=${token}`;
    try {
      await sendEmail({
        to: email,
        ...emailTemplates.teamInvite(
          `${invite.sender.firstName} ${invite.sender.lastName}`,
          invite.organization.name,
          inviteUrl
        )
      });
    } catch (emailError) {
      console.error('Failed to send invite email:', emailError);
      // Don't fail the invite creation if email fails
    }

    res.status(201).json({
      message: 'Invitation sent successfully',
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        organization: invite.organization
      }
    });
  } catch (error) {
    console.error('Team invite error:', error);
    res.status(500).json({ error: 'Failed to send invitation' });
  }
});

// Accept invitation
router.post('/accept', [
  body('token').notEmpty().withMessage('Invite token is required'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { token } = req.body;

    // Find valid invite
    const invite = await prisma.teamInvite.findFirst({
      where: {
        token,
        acceptedAt: null,
        expiresAt: {
          gt: new Date()
        }
      },
      include: {
        organization: true,
        sender: {
          select: {
            firstName: true,
            lastName: true
          }
        }
      }
    });

    if (!invite) {
      return res.status(400).json({ error: 'Invalid or expired invitation' });
    }

    // Find or create user
    let user = await prisma.user.findUnique({
      where: { email: invite.email }
    });

    if (!user) {
      return res.status(400).json({ 
        error: 'No account found with this email. Please sign up first.' 
      });
    }

    // Check if user is already a member
    const existingMembership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invite.organizationId
        }
      }
    });

    if (existingMembership) {
      return res.status(400).json({ error: 'You are already a member of this organization.' });
    }

    // Create organization membership
    await prisma.organizationMember.create({
      data: {
        userId: user.id,
        organizationId: invite.organizationId,
        role: invite.role
      }
    });

    // Mark invite as accepted
    await prisma.teamInvite.update({
      where: { id: invite.id },
      data: {
        acceptedAt: new Date(),
        receiverId: user.id
      }
    });

    res.json({
      message: 'Invitation accepted successfully',
      organization: {
        id: invite.organization.id,
        name: invite.organization.name,
        slug: invite.organization.slug
      }
    });
  } catch (error) {
    console.error('Accept invite error:', error);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
});

// Get pending invites for organization
router.get('/invites/:organizationId', protect, async (req, res) => {
  try {
    const { organizationId } = req.params;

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

    // Get pending invites
    const invites = await prisma.teamInvite.findMany({
      where: {
        organizationId,
        acceptedAt: null,
        expiresAt: {
          gt: new Date()
        }
      },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ invites });
  } catch (error) {
    console.error('Get invites error:', error);
    res.status(500).json({ error: 'Failed to fetch invitations' });
  }
});

// Remove team member
router.delete('/members/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const { organizationId } = req.body;

    if (!organizationId) {
      return res.status(400).json({ error: 'Organization ID is required' });
    }

    // Check if user has permission (admin or owner)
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

    // Don't allow removing the owner
    const targetMembership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (!targetMembership) {
      return res.status(404).json({ error: 'Member not found' });
    }

    if (targetMembership.role === 'OWNER') {
      return res.status(400).json({ error: 'Cannot remove organization owner.' });
    }

    // Remove member
    await prisma.organizationMember.delete({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    res.json({ message: 'Team member removed successfully' });
  } catch (error) {
    console.error('Remove team member error:', error);
    res.status(500).json({ error: 'Failed to remove team member' });
  }
});

// Update member role
router.put('/members/:userId/role', protect, [
  body('organizationId').notEmpty().withMessage('Organization ID is required'),
  body('role').isIn(['ADMIN', 'MEMBER']).withMessage('Role must be ADMIN or MEMBER'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { userId } = req.params;
    const { organizationId, role } = req.body;

    // Check if user has permission (owner only)
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId
        }
      }
    });

    if (!membership || membership.role !== 'OWNER') {
      return res.status(403).json({ error: 'Access denied. Only owner can change member roles.' });
    }

    // Don't allow changing owner role
    const targetMembership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      }
    });

    if (!targetMembership) {
      return res.status(404).json({ error: 'Member not found' });
    }

    if (targetMembership.role === 'OWNER') {
      return res.status(400).json({ error: 'Cannot change owner role.' });
    }

    // Update member role
    await prisma.organizationMember.update({
      where: {
        userId_organizationId: {
          userId,
          organizationId
        }
      },
      data: { role }
    });

    res.json({ message: 'Member role updated successfully' });
  } catch (error) {
    console.error('Update member role error:', error);
    res.status(500).json({ error: 'Failed to update member role' });
  }
});

// Get team members for organization
router.get('/members/:organizationId', protect, async (req, res) => {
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

    // Get team members
    const members = await prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatar: true,
            emailVerified: true,
            createdAt: true
          }
        }
      },
      orderBy: [
        { role: 'asc' }, // OWNER first, then ADMIN, then MEMBER
        { joinedAt: 'asc' }
      ]
    });

    res.json({ members });
  } catch (error) {
    console.error('Get team members error:', error);
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

// Cancel pending invite
router.delete('/invites/:inviteId', protect, async (req, res) => {
  try {
    const { inviteId } = req.params;

    // Find invite and check permissions
    const invite = await prisma.teamInvite.findUnique({
      where: { id: inviteId },
      include: {
        organization: true
      }
    });

    if (!invite) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    // Check if user is admin or owner of the organization
    const membership = await prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId: invite.organizationId
        }
      }
    });

    if (!membership || !['ADMIN', 'OWNER'].includes(membership.role)) {
      return res.status(403).json({ error: 'Access denied. Admin or owner role required.' });
    }

    // Delete invite
    await prisma.teamInvite.delete({
      where: { id: inviteId }
    });

    res.json({ message: 'Invitation cancelled successfully' });
  } catch (error) {
    console.error('Cancel invite error:', error);
    res.status(500).json({ error: 'Failed to cancel invitation' });
  }
});

module.exports = router;
