import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead, LeadSource, LeadStatus } from '../types.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'leads.json');

// Initialize Supabase if credentials exist
let supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_KEY || '';

if (supabaseUrl.endsWith('/rest/v1/')) {
  supabaseUrl = supabaseUrl.replace('/rest/v1/', '');
} else if (supabaseUrl.endsWith('/rest/v1')) {
  supabaseUrl = supabaseUrl.replace('/rest/v1', '');
}

let supabase: SupabaseClient | null = null;
let isSupabaseConfigured = false;

if (supabaseUrl && supabaseKey && !supabaseUrl.includes('MY_SUPABASE') && !supabaseKey.includes('MY_SUPABASE')) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
    isSupabaseConfigured = true;
    console.log('✅ Supabase client initialized successfully.');
  } catch (error) {
    console.error('❌ Failed to initialize Supabase client:', error);
  }
} else {
  console.log('ℹ️ Supabase environment variables not set. Falling back to local JSON database.');
}

// Helpers for local JSON store
function ensureLocalDbExists() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readLocalLeads(): Lead[] {
  ensureLocalDbExists();
  try {
    const data = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
    return JSON.parse(data) as Lead[];
  } catch (error) {
    console.error('Failed to read local leads file, returning empty array:', error);
    return [];
  }
}

function writeLocalLeads(leads: Lead[]) {
  ensureLocalDbExists();
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(leads, null, 2), 'utf-8');
}

export const leadsStore = {
  isUsingSupabase(): boolean {
    return isSupabaseConfigured;
  },

  async getLeads(): Promise<Lead[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('leads')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Supabase query error, falling back to local storage:', error);
          return readLocalLeads();
        }

        return (data || []) as Lead[];
      } catch (err) {
        console.error('Error fetching from Supabase, falling back to local storage:', err);
        return readLocalLeads();
      }
    }
    // Return sorted local leads (newest first)
    return readLocalLeads().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async addLead(leadInput: Omit<Lead, 'id' | 'created_at'>): Promise<Lead> {
    const newId = isSupabaseConfigured ? undefined : `lead_${Math.random().toString(36).substr(2, 9)}`;
    const nowStr = new Date().toISOString();

    const newLead: Lead = {
      id: newId || '',
      ...leadInput,
      created_at: nowStr,
    };

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('leads')
          .insert([
            {
              name: leadInput.name,
              email: leadInput.email,
              phone: leadInput.phone,
              message: leadInput.message,
              source: leadInput.source,
              status: leadInput.status || 'New',
              notes: leadInput.notes || '',
            },
          ])
          .select();

        if (error) {
          console.error('Supabase insert error, saving locally as backup:', error);
          // Save locally if Supabase insert failed but was configured
          const localLeads = readLocalLeads();
          const backupLead = { ...newLead, id: `lead_backup_${Date.now()}` };
          localLeads.push(backupLead);
          writeLocalLeads(localLeads);
          return backupLead;
        }

        if (data && data.length > 0) {
          return data[0] as Lead;
        }
      } catch (err) {
        console.error('Error saving to Supabase, saving locally as backup:', err);
        const localLeads = readLocalLeads();
        const backupLead = { ...newLead, id: `lead_backup_${Date.now()}` };
        localLeads.push(backupLead);
        writeLocalLeads(localLeads);
        return backupLead;
      }
    }

    // Direct local saving
    const localLeads = readLocalLeads();
    localLeads.push(newLead);
    writeLocalLeads(localLeads);
    return newLead;
  },

  async updateLead(id: string, updates: Partial<Pick<Lead, 'status' | 'notes'>>): Promise<Lead | null> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('leads')
          .update(updates)
          .eq('id', id)
          .select();

        if (error) {
          console.error('Supabase update error, applying updates locally:', error);
          return this.updateLocalLead(id, updates);
        }

        if (data && data.length > 0) {
          return data[0] as Lead;
        }
      } catch (err) {
        console.error('Error updating in Supabase, applying updates locally:', err);
        return this.updateLocalLead(id, updates);
      }
    }

    return this.updateLocalLead(id, updates);
  },

  updateLocalLead(id: string, updates: Partial<Pick<Lead, 'status' | 'notes'>>): Lead | null {
    const localLeads = readLocalLeads();
    const index = localLeads.findIndex((l) => l.id === id);
    if (index === -1) return null;

    localLeads[index] = {
      ...localLeads[index],
      ...updates,
    };

    writeLocalLeads(localLeads);
    return localLeads[index];
  },
};
