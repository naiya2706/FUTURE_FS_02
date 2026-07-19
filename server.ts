import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { leadsStore } from './src/db/leadsStore.js';
import { LeadSource, LeadStatus } from './src/types.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json());

  // Configuration
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';
  const ADMIN_TOKEN = 'dakshin_bhavan_admin_secure_session_token';

  // Authentication Middleware
  const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (authHeader === `Bearer ${ADMIN_TOKEN}`) {
      next();
    } else {
      res.status(401).json({ success: false, error: 'Unauthorized: Invalid admin token' });
    }
  };

  // --- API Routes ---

  // 1. Submit lead (Public endpoint)
  app.post('/api/leads', async (req, res) => {
    try {
      const { name, email, phone, message, source } = req.body;

      if (!name || !email || !phone) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields: Name, Email, and Phone Number are required.',
        });
      }

      const cleanSource: LeadSource = source === 'Booking' ? 'Booking' : 'Inquiry';

      const newLead = await leadsStore.addLead({
        name: String(name).trim(),
        email: String(email).trim(),
        phone: String(phone).trim(),
        message: message ? String(message).trim() : '',
        source: cleanSource,
        status: 'New',
        notes: '',
      });

      res.status(201).json({
        success: true,
        data: newLead,
      });
    } catch (error: any) {
      console.error('Error creating lead:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'An error occurred while saving your inquiry.',
      });
    }
  });

  // 2. Admin Login
  app.post('/api/auth/login', (req, res) => {
    try {
      const { password } = req.body;
      if (password === ADMIN_PASSWORD) {
        res.json({
          success: true,
          token: ADMIN_TOKEN,
        });
      } else {
        res.status(401).json({
          success: false,
          error: 'Invalid password. Please try again.',
        });
      }
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: 'Authentication failed.',
      });
    }
  });

  // 3. Get all leads (Admin only)
  app.get('/api/leads', requireAdmin, async (req, res) => {
    try {
      const leads = await leadsStore.getLeads();
      res.json({
        success: true,
        data: leads,
      });
    } catch (error: any) {
      console.error('Error getting leads:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve leads.',
      });
    }
  });

  // 4. Update lead status or notes (Admin only)
  app.patch('/api/leads/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, notes } = req.body;

      const updates: any = {};
      if (status !== undefined) {
        if (!['New', 'Contacted', 'Confirmed'].includes(status)) {
          return res.status(400).json({ success: false, error: 'Invalid status value' });
        }
        updates.status = status as LeadStatus;
      }
      if (notes !== undefined) {
        updates.notes = String(notes);
      }

      const updatedLead = await leadsStore.updateLead(id, updates);
      if (!updatedLead) {
        return res.status(404).json({ success: false, error: 'Lead not found' });
      }

      res.json({
        success: true,
        data: updatedLead,
      });
    } catch (error: any) {
      console.error('Error updating lead:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update lead.',
      });
    }
  });

  // 5. Get DB/Supabase Connection Status & Schema Info
  app.get('/api/db-status', (req, res) => {
    const isUsingSupabase = leadsStore.isUsingSupabase();
    res.json({
      success: true,
      isSupabase: isUsingSupabase,
      supabaseUrl: process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL.slice(0, 15)}...` : 'Not Configured',
      recommendedSchema: `
-- Execute this in your Supabase SQL Editor to create the table:
create table leads (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  phone text not null,
  message text,
  source text not null check (source in ('Booking', 'Inquiry')),
  status text not null default 'New' check (status in ('New', 'Contacted', 'Confirmed')),
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
      `.trim()
    });
  });

  // --- Serve Frontend ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Serve index.html for all non-API paths (client-side routing)
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Dakshin Bhavan server running on http://localhost:${PORT}`);
    console.log(`👉 Environment mode: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer().catch((error) => {
  console.error('Server failed to start:', error);
});
