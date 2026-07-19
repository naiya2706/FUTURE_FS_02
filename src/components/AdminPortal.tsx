import React, { useState, useEffect } from 'react';
import { 
  Search, Filter, Database, Key, Lock, LogOut, RefreshCw, 
  FileText, Check, Copy, Mail, Phone, User, Clock, 
  SlidersHorizontal, CheckCircle, AlertCircle, ChevronDown, ChevronUp, ChevronRight
} from 'lucide-react';
import { Lead, LeadSource, LeadStatus, ApiResponse } from '../types.js';

export default function AdminPortal() {
  // Auth state
  const [password, setPassword] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(
    localStorage.getItem('dakshin_bhavan_admin_token')
  );
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // CRM Leads state
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [fetchError, setFetchError] = useState('');
  
  // Database connection status state
  const [dbStatus, setDbStatus] = useState<{
    isSupabase: boolean;
    supabaseUrl: string;
    recommendedSchema: string;
  } | null>(null);
  const [showSchema, setShowSchema] = useState(false);
  const [copiedSchema, setCopiedSchema] = useState(false);

  // Search, Filter & Expand state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSource, setFilterSource] = useState<'All' | 'Booking' | 'Inquiry'>('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'New' | 'Contacted' | 'Confirmed'>('All');
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);

  // Inline notes editing state
  const [editingNotes, setEditingNotes] = useState<string>('');
  const [isSavingNotes, setIsSavingNotes] = useState<string | null>(null); // leadId of saving note
  const [notesSaveSuccess, setNotesSaveSuccess] = useState<string | null>(null); // leadId of success note

  // Fetch leads and database status
  const fetchData = async (token: string) => {
    setIsLoadingLeads(true);
    setFetchError('');
    try {
      // 1. Fetch Leads
      const leadsRes = await fetch('/api/leads', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const leadsData: ApiResponse<Lead[]> = await leadsRes.json();
      if (leadsRes.ok && leadsData.success) {
        setLeads(leadsData.data || []);
      } else {
        setFetchError(leadsData.error || 'Failed to fetch leads from server.');
        if (leadsRes.status === 401) {
          handleLogout();
        }
      }

      // 2. Fetch DB Connection Status
      const dbStatusRes = await fetch('/api/db-status');
      if (dbStatusRes.ok) {
        const dbStatusData = await dbStatusRes.json();
        setDbStatus(dbStatusData);
      }
    } catch (err) {
      console.error('Error loading admin portal data:', err);
      setFetchError('Connection lost. Please ensure the server is running.');
    } finally {
      setIsLoadingLeads(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchData(authToken);
    }
  }, [authToken]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      const result = await response.json();

      if (response.ok && result.success && result.token) {
        localStorage.setItem('dakshin_bhavan_admin_token', result.token);
        setAuthToken(result.token);
        setPassword('');
      } else {
        setLoginError(result.error || 'Invalid password credentials.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setLoginError('Could not establish connection to auth service.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('dakshin_bhavan_admin_token');
    setAuthToken(null);
    setLeads([]);
  };

  // Change lead status handler
  const handleStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    if (!authToken) return;
    try {
      const response = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      const result: ApiResponse<Lead> = await response.json();

      if (response.ok && result.success && result.data) {
        // Update local state smoothly
        setLeads(prevLeads => 
          prevLeads.map(lead => lead.id === leadId ? { ...lead, status: newStatus } : lead)
        );
      } else {
        alert(result.error || 'Failed to update status.');
      }
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to connect to the server.');
    }
  };

  // Save lead notes handler
  const handleSaveNotes = async (leadId: string) => {
    if (!authToken) return;
    setIsSavingNotes(leadId);
    setNotesSaveSuccess(null);

    try {
      const response = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ notes: editingNotes })
      });

      const result: ApiResponse<Lead> = await response.json();

      if (response.ok && result.success && result.data) {
        setLeads(prevLeads => 
          prevLeads.map(lead => lead.id === leadId ? { ...lead, notes: editingNotes } : lead)
        );
        setNotesSaveSuccess(leadId);
        setTimeout(() => setNotesSaveSuccess(null), 3000);
      } else {
        alert(result.error || 'Failed to update notes.');
      }
    } catch (err) {
      console.error('Error updating notes:', err);
      alert('Failed to connect to the server.');
    } finally {
      setIsSavingNotes(null);
    }
  };

  const copySchemaToClipboard = () => {
    if (dbStatus?.recommendedSchema) {
      navigator.clipboard.writeText(dbStatus.recommendedSchema);
      setCopiedSchema(true);
      setTimeout(() => setCopiedSchema(false), 2000);
    }
  };

  // Expand lead details panel
  const toggleExpandLead = (lead: Lead) => {
    if (expandedLeadId === lead.id) {
      setExpandedLeadId(null);
      setEditingNotes('');
    } else {
      setExpandedLeadId(lead.id);
      setEditingNotes(lead.notes || '');
    }
  };

  // Compute stats metrics
  const totalLeads = leads.length;
  const newLeadsCount = leads.filter(l => l.status === 'New').length;
  const contactedCount = leads.filter(l => l.status === 'Contacted').length;
  const confirmedCount = leads.filter(l => l.status === 'Confirmed').length;
  const bookingsCount = leads.filter(l => l.source === 'Booking').length;
  const inquiriesCount = leads.filter(l => l.source === 'Inquiry').length;

  // Search & Filters filtering logic
  const filteredLeads = leads.filter(lead => {
    const matchesSearch = 
      lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.phone.includes(searchQuery) ||
      (lead.message && lead.message.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSource = filterSource === 'All' || lead.source === filterSource;
    const matchesStatus = filterStatus === 'All' || lead.status === filterStatus;

    return matchesSearch && matchesSource && matchesStatus;
  });

  // Color mappings for status badges
  const getStatusBadgeStyle = (status: LeadStatus) => {
    switch (status) {
      case 'New':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Contacted':
        return 'bg-teal-50 text-teal-800 border-teal-300';
      case 'Confirmed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      default:
        return 'bg-stone-100 text-stone-800 border-stone-300';
    }
  };

  // Login Gate Component
  if (!authToken) {
    return (
      <div className="bg-stone-50 min-h-[80vh] py-16 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-stone-200 shadow-xl rounded-3xl overflow-hidden">
          
          {/* Header */}
          <div className="bg-stone-900 px-6 py-8 text-center border-b border-amber-800/20 relative">
            <div className="absolute inset-0 opacity-5 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:10px_10px]"></div>
            <div className="mx-auto w-12 h-12 bg-amber-600 text-stone-950 rounded-2xl flex items-center justify-center mb-4 border border-amber-400">
              <Lock className="h-5 w-5 stroke-[2.5]" />
            </div>
            <h3 className="text-2xl font-serif font-bold text-amber-100">Dakshin Owner Access</h3>
            <p className="text-stone-400 text-xs mt-1">Please authenticate with your CRM administrator password</p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="p-8 space-y-6">
            {loginError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label htmlFor="admin-password-input" className="block text-xs font-semibold text-stone-600 uppercase tracking-widest mb-2">
                Admin CRM Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                  <Key className="h-4 w-4" />
                </div>
                <input
                  id="admin-password-input"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 text-sm bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition duration-150"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-semibold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition duration-200 disabled:opacity-50"
            >
              {isLoggingIn ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Authenticating...
                </>
              ) : (
                'Log In to Dashboard'
              )}
            </button>
            
            <p className="text-[11px] text-center text-stone-500">
              Default system password is <strong>admin</strong>. You can change it via the <code>ADMIN_PASSWORD</code> environment variable.
            </p>
          </form>

        </div>
      </div>
    );
  }

  // Dashboard Main Component
  return (
    <div className="bg-stone-50 min-h-screen text-stone-800 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Upper Title Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-serif font-bold text-stone-950">
              Dakshin Bhavan CRM Dashboard
            </h1>
            <p className="text-stone-500 text-sm font-sans">
              Analyze captured inquiries, adjust client booking states, and write follow-up notes.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchData(authToken)}
              className="inline-flex items-center px-4 py-2 text-sm text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-xl transition duration-150 shadow-sm"
              title="Refresh leads list"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoadingLeads ? 'animate-spin' : ''}`} />
              Sync Leads
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center px-4 py-2 text-sm text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100/50 border border-red-200 rounded-xl transition duration-150 shadow-sm"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log Out
            </button>
          </div>
        </div>

        {/* Welcome / Quick Actions Banner */}
        <div className="mb-8 p-5 rounded-2xl border bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200 text-amber-900 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h4 className="font-serif font-bold text-lg text-amber-900">
              Welcome back to Dakshin Bhavan CRM
            </h4>
            <p className="text-sm opacity-90 mt-1 leading-relaxed max-w-xl">
              Manage your restaurant's inquiries, reservations, and customer relationships efficiently. Keep track of your daily bookings and respond to customers promptly to ensure the best experience.
            </p>
          </div>
          <div className="flex items-center gap-3">
             <div className="bg-white/60 px-4 py-2 rounded-xl border border-amber-200/50 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" />
                <span className="text-sm font-medium font-sans">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                </span>
             </div>
          </div>
        </div>

        {/* 1. Statistics Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          
          <div className="bg-white border border-stone-200 p-5 rounded-2xl shadow-sm">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-widest">Total Leads</p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-serif font-bold text-stone-950">{totalLeads}</span>
              <span className="text-xs text-stone-500">captured</span>
            </div>
          </div>

          <div className="bg-white border border-stone-200 p-5 rounded-2xl shadow-sm">
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-widest">New Leads</p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-serif font-bold text-amber-600">{newLeadsCount}</span>
              <span className="text-xs text-stone-500">
                ({totalLeads ? Math.round((newLeadsCount / totalLeads) * 100) : 0}%)
              </span>
            </div>
          </div>

          <div className="bg-white border border-stone-200 p-5 rounded-2xl shadow-sm">
            <p className="text-xs font-semibold text-teal-700 uppercase tracking-widest">Contacted</p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-serif font-bold text-teal-600">{contactedCount}</span>
              <span className="text-xs text-stone-500">
                ({totalLeads ? Math.round((contactedCount / totalLeads) * 100) : 0}%)
              </span>
            </div>
          </div>

          <div className="bg-white border border-stone-200 p-5 rounded-2xl shadow-sm">
            <p className="text-xs font-semibold text-emerald-700 uppercase tracking-widest">Confirmed</p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-serif font-bold text-emerald-600">{confirmedCount}</span>
              <span className="text-xs text-emerald-600 font-medium">
                {bookingsCount} bookings
              </span>
            </div>
          </div>

        </div>

        {/* 2. Lead Listing Panel with filters */}
        <div className="bg-white border border-stone-200 rounded-3xl shadow-md overflow-hidden">
          
          {/* Filtering Header */}
          <div className="bg-stone-50 p-5 border-b border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Search bar */}
            <div className="relative max-w-md w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                <Search className="h-4 w-4" />
              </div>
              <input
                type="text"
                placeholder="Search leads by name, email, phone, details..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition duration-150"
              />
            </div>

            {/* Filter selectors */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center space-x-2 text-xs font-semibold text-stone-500 uppercase tracking-wider">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters:</span>
              </div>

              {/* Source Filter */}
              <select
                value={filterSource}
                onChange={(e) => setFilterSource(e.target.value as any)}
                className="py-1.5 px-3 bg-white border border-stone-200 rounded-xl text-xs font-medium text-stone-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="All">All Types</option>
                <option value="Booking">Bookings Only</option>
                <option value="Inquiry">Inquiries Only</option>
              </select>

              {/* Status Filter */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="py-1.5 px-3 bg-white border border-stone-200 rounded-xl text-xs font-medium text-stone-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="All">All Statuses</option>
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Confirmed">Confirmed</option>
              </select>
            </div>

          </div>

          {/* Table Container */}
          <div className="overflow-x-auto">
            {isLoadingLeads ? (
              <div className="p-20 text-center space-y-4">
                <div className="w-10 h-10 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-sm font-medium text-stone-500">Syncing CRM dashboard databases...</p>
              </div>
            ) : fetchError ? (
              <div className="p-16 text-center space-y-3">
                <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
                <h5 className="font-semibold text-stone-900">Database synchronization failure</h5>
                <p className="text-stone-500 text-sm max-w-md mx-auto">{fetchError}</p>
                <button
                  onClick={() => fetchData(authToken)}
                  className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-medium shadow"
                >
                  Retry Synchronization
                </button>
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-20 text-center space-y-2">
                <FileText className="h-10 w-10 text-stone-300 mx-auto" />
                <p className="font-semibold text-stone-900">No matching leads found</p>
                <p className="text-stone-500 text-sm">Try adjusting your filters or search keywords.</p>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
                <thead className="bg-stone-50 text-xs font-semibold text-stone-500 uppercase tracking-wider border-b border-stone-200">
                  <tr>
                    <th scope="col" className="px-6 py-4">Customer Details</th>
                    <th scope="col" className="px-6 py-4">Inquiry Source</th>
                    <th scope="col" className="px-6 py-4">Created Date</th>
                    <th scope="col" className="px-6 py-4">Status Dropdown</th>
                    <th scope="col" className="px-6 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-stone-100">
                  {filteredLeads.map((lead) => {
                    const isExpanded = expandedLeadId === lead.id;
                    return (
                      <React.Fragment key={lead.id}>
                        {/* Table Row */}
                        <tr className={`hover:bg-amber-50/10 transition-colors ${isExpanded ? 'bg-amber-50/20' : ''}`}>
                          
                          {/* Name, email, phone */}
                          <td className="px-6 py-4">
                            <div className="font-medium text-stone-900 font-serif text-base">{lead.name}</div>
                            <div className="space-y-0.5 mt-1">
                              <a href={`mailto:${lead.email}`} className="text-xs text-stone-500 hover:text-amber-600 flex items-center gap-1.5">
                                <Mail className="h-3 w-3" /> {lead.email}
                              </a>
                              <a href={`tel:${lead.phone}`} className="text-xs text-stone-500 hover:text-amber-600 flex items-center gap-1.5">
                                <Phone className="h-3 w-3" /> {lead.phone}
                              </a>
                            </div>
                          </td>

                          {/* Source Tag */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              lead.source === 'Booking' 
                                ? 'bg-amber-50 text-amber-700 border-amber-200' 
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${lead.source === 'Booking' ? 'bg-amber-600' : 'bg-emerald-600'}`}></span>
                              {lead.source}
                            </span>
                          </td>

                          {/* Created date */}
                          <td className="px-6 py-4 whitespace-nowrap text-stone-500 text-xs font-mono">
                            <span className="flex items-center gap-1.5">
                              <Clock className="h-3 w-3" />
                              {new Date(lead.created_at).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          </td>

                          {/* Status drop-down management */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="relative inline-block w-36">
                              <select
                                value={lead.status}
                                onChange={(e) => handleStatusChange(lead.id, e.target.value as LeadStatus)}
                                className={`block w-full py-1.5 pl-3 pr-8 text-xs font-semibold border rounded-xl transition duration-150 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer ${getStatusBadgeStyle(lead.status)}`}
                              >
                                <option value="New">New</option>
                                <option value="Contacted">Contacted</option>
                                <option value="Confirmed">Confirmed</option>
                              </select>
                            </div>
                          </td>

                          {/* Expansion action */}
                          <td className="px-6 py-4 text-center whitespace-nowrap">
                            <button
                              onClick={() => toggleExpandLead(lead)}
                              className="px-4 py-1.5 bg-stone-100 hover:bg-stone-200/80 text-stone-700 text-xs font-medium rounded-lg transition flex items-center gap-1 mx-auto"
                            >
                              Notes & Inquiry
                              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </button>
                          </td>

                        </tr>

                        {/* Expandable Panel: Inquiry text & notes area */}
                        {isExpanded && (
                          <tr className="bg-amber-50/5 border-l-4 border-amber-600">
                            <td colSpan={5} className="px-8 py-5">
                              <div className="grid md:grid-cols-2 gap-8 text-sm">
                                
                                {/* Left Side: Message content */}
                                <div className="space-y-3">
                                  <h5 className="font-serif font-bold text-stone-900 border-b border-stone-200 pb-1.5">
                                    Customer Message Details
                                  </h5>
                                  <div className="bg-white border border-stone-200 p-4 rounded-xl text-stone-700 leading-relaxed italic text-xs">
                                    {lead.message ? `"${lead.message}"` : <span className="text-stone-400 not-italic">No message provided with this submission.</span>}
                                  </div>
                                </div>

                                {/* Right Side: Follow-up Notes Editing */}
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between">
                                    <h5 className="font-serif font-bold text-stone-900">
                                      Owner Notes & Follow-ups
                                    </h5>
                                    {notesSaveSuccess === lead.id && (
                                      <span className="text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                                        <CheckCircle className="h-3.5 w-3.5" /> Notes Saved!
                                      </span>
                                    )}
                                  </div>

                                  <div className="space-y-2">
                                    <textarea
                                      rows={3}
                                      value={editingNotes}
                                      onChange={(e) => setEditingNotes(e.target.value)}
                                      placeholder="Write customized logs here (e.g., 'Table of 15 confirmed. Sambar preference: mildly spiced. Emailed menu.')"
                                      className="block w-full p-3 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 leading-relaxed"
                                    />
                                    
                                    <div className="flex justify-end">
                                      <button
                                        type="button"
                                        disabled={isSavingNotes === lead.id}
                                        onClick={() => handleSaveNotes(lead.id)}
                                        className="px-4 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs rounded-lg shadow-sm flex items-center gap-1.5 transition disabled:opacity-50"
                                      >
                                        {isSavingNotes === lead.id ? (
                                          <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            Saving Notes...
                                          </>
                                        ) : (
                                          'Save Notes'
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>

                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
