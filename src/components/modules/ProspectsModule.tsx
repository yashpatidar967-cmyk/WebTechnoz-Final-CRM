import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Search,
  Filter,
  Phone,
  MessageSquare,
  Eye,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  FileText,
  UserCheck,
  Archive,
  ArrowUpRight,
  Briefcase,
  Trash2,
  Mail,
  Edit2,
  IndianRupee,
  ListOrdered,
  CalendarClock,
  Flame,
  Sun,
  Snowflake,
  Bookmark,
} from 'lucide-react';
import {
  Prospect,
  ProspectActivity,
  ProspectStatus,
  LeadTemperature,
  ProspectActivityType,
  ResourceType,
  Client,
  CompanySettings,
} from '../../types';
import {
  addProspect,
  updateProspect,
  getProspectActivities,
  getAllProspectActivities,
  addProspectActivity,
  deleteProspectActivity,
  deleteProspect,
  DEFAULT_SERVICE_CATEGORIES,
} from '../../services/db';
import { ResourceManager } from '../ui/ResourceManager';
import { getTodayKolkata, formatDate, formatCurrency } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
import {
  GoogleCalendarProspectActionModal,
  ProspectCalendarSyncIcon,
  PendingCalendarProspectAction,
  InlineCalendarSyncNotice,
} from '../ui/GoogleCalendarSyncPanel';
import {
  isGoogleCalendarConnected,
  isProspectCalendarSynced,
  isProspectEligibleForCalendar,
  syncSingleProspectToCalendar,
  removeSingleProspectFromCalendar,
  beginInlineCalendarSync,
  endInlineCalendarSync,
  resolveCalendarConfig,
  formatReminderTimeLabel,
  useGoogleCalendarAuth,
} from '../../services/googleCalendarService';

interface ProspectsModuleProps {
  prospects: Prospect[];
  onRefresh: () => Promise<void>;
  onConvertToClient: (prospect: Prospect) => void;
  serviceCategories: { name: string }[];
  companySettings?: CompanySettings;
}

export const ProspectsModule: React.FC<ProspectsModuleProps> = ({
  prospects,
  onRefresh,
  onConvertToClient,
  serviceCategories,
  companySettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [temperatureFilter, setTemperatureFilter] = useState<'all' | LeadTemperature | 'unassigned'>('all');
  const [sortBy, setSortBy] = useState<'followup' | 'priority'>('followup');
  const [followupFilter, setFollowupFilter] = useState<string>('active');
  const [selectedParticularDate, setSelectedParticularDate] = useState<string>(getTodayKolkata());

  // Drawer and modals
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [activities, setActivities] = useState<ProspectActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Delete Prospect confirmation modal state
  const [prospectToDelete, setProspectToDelete] = useState<Prospect | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Send Message / WhatsApp modal state
  const [messagingProspect, setMessagingProspect] = useState<Prospect | null>(null);
  const [messagingTab, setMessagingTab] = useState<'whatsapp' | 'email'>('whatsapp');

  // Google Calendar prospect follow-up confirmation modal state
  const [pendingCalendarAction, setPendingCalendarAction] = useState<PendingCalendarProspectAction | null>(null);
  const [quickFollowupSaving, setQuickFollowupSaving] = useState(false);

  // Add Prospect Form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newRequirement, setNewRequirement] = useState(serviceCategories[0]?.name || 'Website Development');
  const [newNotes, setNewNotes] = useState('');
  const [newStatus, setNewStatus] = useState<ProspectStatus>('new');
  const [newLeadTemperature, setNewLeadTemperature] = useState<LeadTemperature>('medium');
  const [newFollowupOption, setNewFollowupOption] = useState<string>('none');
  const [newCustomDate, setNewCustomDate] = useState('');

  // Edit Prospect Form state
  const [editingProspect, setEditingProspect] = useState<Prospect | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editRequirement, setEditRequirement] = useState('');
  const [editStatus, setEditStatus] = useState<ProspectStatus>('new');
  const [editLeadTemperature, setEditLeadTemperature] = useState<LeadTemperature | ''>('');
  const [editFollowupDate, setEditFollowupDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editEstimatedBudget, setEditEstimatedBudget] = useState<string>('');

  // Add Activity Form state
  const [actType, setActType] = useState<ProspectActivityType>('call');
  const [actNote, setActNote] = useState('');
  const [actResourceType, setActResourceType] = useState<ResourceType>('portfolio');
  const [actNewStatus, setActNewStatus] = useState<string>('');
  const [actFollowupOption, setActFollowupOption] = useState<string>('none');
  const [actCustomDate, setActCustomDate] = useState('');

  // Multi-Step Interaction Pipeline states
  const [allActivitiesList, setAllActivitiesList] = useState<ProspectActivity[]>([]);
  const [loadingAllActivities, setLoadingAllActivities] = useState(false);
  const [stepModalProspect, setStepModalProspect] = useState<Prospect | null>(null);
  const [isStepModalOpen, setIsStepModalOpen] = useState(false);
  const [stepTitle, setStepTitle] = useState('');
  const [stepType, setStepType] = useState<ProspectActivityType>('call');
  const [stepResourceType, setStepResourceType] = useState<ResourceType>('quotation');
  const [stepNote, setStepNote] = useState('');
  const [stepNewStatus, setStepNewStatus] = useState<string>('');
  const [stepLeadTemperature, setStepLeadTemperature] = useState<LeadTemperature | ''>('');
  const [stepFollowupOption, setStepFollowupOption] = useState<string>('monday');
  const [stepCustomDate, setStepCustomDate] = useState('');

  // Unified inline Google Calendar confirmation state (eliminates second popup)
  const { isConnected: isCalendarConnected } = useGoogleCalendarAuth();
  const [syncCalendarOnSave, setSyncCalendarOnSave] = useState(true);
  const [pendingQuickPreset, setPendingQuickPreset] = useState<{
    prospect: Prospect;
    option: string;
    date: string;
    label: string;
  } | null>(null);
  const calendarTimeLabel = formatReminderTimeLabel(resolveCalendarConfig(companySettings).reminderTime);

  const todayStr = getTodayKolkata();

  // Load all activities across the CRM on mount
  useEffect(() => {
    loadAllActivitiesList();
  }, []);

  const loadAllActivitiesList = async () => {
    try {
      setLoadingAllActivities(true);
      const acts = await getAllProspectActivities();
      setAllActivitiesList(acts || []);
    } catch (err) {
      console.error('Failed to load all prospect activities:', err);
    } finally {
      setLoadingAllActivities(false);
    }
  };

  // Load activities when drawer selects a prospect
  useEffect(() => {
    if (selectedProspect) {
      loadActivities(selectedProspect.id);
    }
  }, [selectedProspect]);

  const loadActivities = async (prospectId: string) => {
    try {
      setLoadingActivities(true);
      const acts = await getProspectActivities(prospectId);
      setActivities(acts || []);
    } catch (err) {
      console.error('Failed to load prospect activities', err);
    } finally {
      setLoadingActivities(false);
    }
  };



  // Helper for activity type label, icon, and colors
  const getActivityTypeInfo = (type: ProspectActivityType) => {
    switch (type) {
      case 'call':
        return {
          label: 'Phone Call',
          icon: Phone,
          color: 'text-[#2563EB] dark:text-blue-300',
          bg: 'bg-[#EFF6FF] dark:bg-blue-500/15 border-[#BFDBFE] dark:border-blue-500/30',
        };
      case 'whatsapp':
        return {
          label: 'WhatsApp',
          icon: WhatsAppIcon,
          color: 'text-[#059669] dark:text-emerald-300',
          bg: 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/30',
        };
      case 'meeting':
        return {
          label: 'Meeting',
          icon: Briefcase,
          color: 'text-[#7C3AED] dark:text-violet-300',
          bg: 'bg-[#F5F3FF] dark:bg-violet-500/15 border-[#DDD6FE] dark:border-violet-500/30',
        };
      case 'resource-shared':
        return {
          label: 'Quotation / Doc',
          icon: FileText,
          color: 'text-[#D97706] dark:text-amber-300',
          bg: 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FDE68A] dark:border-amber-500/30',
        };
      case 'email':
        return {
          label: 'Email',
          icon: GmailIcon,
          color: 'text-[#DC2626] dark:text-red-300',
          bg: 'bg-[#FEF2F2] dark:bg-red-500/15 border-[#FECACA] dark:border-red-500/30',
        };
      case 'follow-up':
        return {
          label: 'Follow-up',
          icon: Clock,
          color: 'text-[#0284C7] dark:text-sky-300',
          bg: 'bg-[#F0F9FF] dark:bg-sky-500/15 border-[#BAE6FD] dark:border-sky-500/30',
        };
      case 'note':
      default:
        return {
          label: 'Note',
          icon: MessageSquare,
          color: 'text-[#475569] dark:text-slate-300',
          bg: 'bg-slate-50 dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700',
        };
    }
  };

  // Human-readable relative time helper
  const formatTimeAgo = (isoString?: string) => {
    if (!isoString) return '';
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDate(isoString);
  };

  // Open Log Step Modal for any prospect
  const handleOpenLogStep = (prospect: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setStepModalProspect(prospect);
    const pActs = allActivitiesList
      .filter((a) => a.prospectId === prospect.id)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    const nextStepNum = pActs.length + 1;
    setStepTitle(`Step ${nextStepNum}`);
    setStepType('call');
    setStepResourceType('quotation');
    setStepNote('');
    setStepNewStatus(prospect.status || 'contacted');
    setStepLeadTemperature(prospect.leadTemperature || '');
    setStepFollowupOption('monday');
    setStepCustomDate('');
    setSyncCalendarOnSave(true);
    setIsStepModalOpen(true);
  };

  // Submit a new step in the prospect's journey
  const handleSaveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stepModalProspect || !stepNote.trim()) {
      setFeedback({ type: 'error', message: 'Please enter discussion notes for this step.' });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      beginInlineCalendarSync();
      const followupDate = calculateFollowupDate(stepFollowupOption, stepCustomDate);
      const nextStatus = (stepNewStatus || stepModalProspect.status) as ProspectStatus;

      const pActs = allActivitiesList.filter((a) => a.prospectId === stepModalProspect.id);
      const stepNum = pActs.length + 1;

      await addProspectActivity({
        prospectId: stepModalProspect.id,
        activityType: stepType,
        discussionNote: stepType === 'resource-shared'
          ? `[${stepResourceType.toUpperCase()}] ${stepNote.trim()}`
          : stepNote.trim(),
        resourceType: stepType === 'resource-shared' ? stepResourceType : undefined,
        status: nextStatus,
        nextFollowupDate: followupDate,
        stepNumber: stepNum,
        stepTitle: stepTitle.trim() || `Step ${stepNum}`,
      });

      const updatePayload: Partial<Prospect> = {
        lastDiscussionNote: stepNote.trim(),
        status: nextStatus,
        nextFollowupDate: stepFollowupOption === 'none' ? '' : followupDate,
      };
      if (stepLeadTemperature) {
        updatePayload.leadTemperature = stepLeadTemperature;
      }

      await updateProspect(stepModalProspect.id, updatePayload);

      const updatedProspectForCalendar: Prospect = {
        ...stepModalProspect,
        ...updatePayload,
      };

      let calendarNote = '';
      if (isGoogleCalendarConnected() && syncCalendarOnSave) {
        if (isProspectEligibleForCalendar(updatedProspectForCalendar)) {
          try {
            const syncRes = await syncSingleProspectToCalendar(updatedProspectForCalendar, companySettings);
            updatedProspectForCalendar.googleCalendarEventId = syncRes.eventId;
            updatedProspectForCalendar.googleCalendarSyncedFollowupDate = (followupDate || '').slice(0, 10);
            calendarNote = ' & synced to Google Calendar';
          } catch (calErr) {
            console.warn('Inline prospect calendar sync failed:', calErr);
          }
        } else if (stepModalProspect.googleCalendarEventId || stepModalProspect.nextFollowupDate) {
          try {
            await removeSingleProspectFromCalendar(updatedProspectForCalendar);
            updatedProspectForCalendar.googleCalendarEventId = '';
            updatedProspectForCalendar.googleCalendarSyncedFollowupDate = '';
            calendarNote = ' & removed from Google Calendar';
          } catch (calErr) {
            console.warn('Inline prospect calendar remove failed:', calErr);
          }
        }
      }

      await loadAllActivitiesList();
      if (selectedProspect?.id === stepModalProspect.id) {
        await loadActivities(stepModalProspect.id);
        setSelectedProspect(updatedProspectForCalendar);
      }
      await onRefresh();

      setIsStepModalOpen(false);
      const targetName = stepModalProspect.name;
      setStepModalProspect(null);
      setStepNote('');
      setFeedback({
        type: 'success',
        message: `Step ${stepNum} logged for "${targetName}"${calendarNote}! Next follow-up: ${followupDate ? formatDate(followupDate) : 'Not scheduled'}.`,
      });
      setTimeout(() => setFeedback(null), 4500);
    } catch (err: any) {
      console.error('Failed to log step', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to log step.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

  // Delete a step from the journey
  const handleDeleteStep = async (activity: ProspectActivity) => {
    try {
      await deleteProspectActivity(activity.id);
      await loadAllActivitiesList();
      if (selectedProspect?.id === activity.prospectId) {
        await loadActivities(activity.prospectId);
      }
      setFeedback({ type: 'success', message: 'Step removed from journey.' });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      console.error('Failed to remove step', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to remove step.' });
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  // Calculate follow-up dates based on quick select option (UTC-safe relative to IST todayStr)
  const calculateFollowupDate = (option: string, customDate: string): string | undefined => {
    if (option === 'none') return undefined;
    if (option === 'custom') return customDate || undefined;

    const [y, m, d] = todayStr.split('-').map((n) => parseInt(n, 10));
    const baseUtc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    let daysToAdd = 1;
    if (option === 'tomorrow') {
      daysToAdd = 1;
    } else if (option === 'monday') {
      const day = baseUtc.getUTCDay(); // 0 is Sun, 1 is Mon
      const daysUntilMonday = (8 - day) % 7 || 7;
      baseUtc.setUTCDate(baseUtc.getUTCDate() + daysUntilMonday);
      return baseUtc.toISOString().slice(0, 10);
    } else if (option === '3days') {
      daysToAdd = 3;
    } else if (option === '7days') {
      daysToAdd = 7;
    } else if (option === '10days') {
      daysToAdd = 10;
    }

    baseUtc.setUTCDate(baseUtc.getUTCDate() + daysToAdd);
    return baseUtc.toISOString().slice(0, 10);
  };

  // One-click quick follow-up scheduler from Prospect Detail Drawer
  const handleQuickScheduleFollowup = async (
    prospect: Prospect,
    option: string,
    confirmedCalendarSync = false
  ) => {
    try {
      setQuickFollowupSaving(true);
      beginInlineCalendarSync();
      const nextDate = option === 'none' ? '' : calculateFollowupDate(option, '');
      await updateProspect(prospect.id, {
        nextFollowupDate: nextDate || '',
      });
      if (nextDate) {
        await addProspectActivity({
          prospectId: prospect.id,
          activityType: 'follow-up',
          discussionNote: `Next follow-up scheduled for ${formatDate(nextDate)}.`,
          status: prospect.status,
          nextFollowupDate: nextDate,
        });
      }
      const updatedProspect: Prospect = {
        ...prospect,
        nextFollowupDate: nextDate || undefined,
      };

      let calendarNote = '';
      if (confirmedCalendarSync && isGoogleCalendarConnected()) {
        if (isProspectEligibleForCalendar(updatedProspect)) {
          try {
            const syncRes = await syncSingleProspectToCalendar(updatedProspect, companySettings);
            updatedProspect.googleCalendarEventId = syncRes.eventId;
            updatedProspect.googleCalendarSyncedFollowupDate = (nextDate || '').slice(0, 10);
            calendarNote = ' & scheduled on Google Calendar';
          } catch (calErr) {
            console.warn('Inline quick follow-up calendar sync failed:', calErr);
          }
        } else if (prospect.googleCalendarEventId) {
          try {
            await removeSingleProspectFromCalendar(updatedProspect);
            updatedProspect.googleCalendarEventId = '';
            updatedProspect.googleCalendarSyncedFollowupDate = '';
            calendarNote = ' & removed from Google Calendar';
          } catch (calErr) {
            console.warn('Inline quick follow-up calendar remove failed:', calErr);
          }
        }
      }

      if (selectedProspect?.id === prospect.id) {
        setSelectedProspect(updatedProspect);
        await loadActivities(prospect.id);
      }
      await loadAllActivitiesList();
      await onRefresh();
      setPendingQuickPreset(null);

      setFeedback({
        type: 'success',
        message: nextDate
          ? `Follow-up for "${prospect.name}" set to ${formatDate(nextDate)}${calendarNote}.`
          : `Follow-up date cleared for "${prospect.name}"${calendarNote}.`,
      });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to schedule quick follow-up', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to update follow-up date.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
      setQuickFollowupSaving(false);
    }
  };

  const handleSaveProspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFeedback({ type: 'error', message: 'Please enter Prospect Name.' });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      beginInlineCalendarSync();
      const followupDate = calculateFollowupDate(newFollowupOption, newCustomDate);

      const created = await addProspect({
        name: newName.trim(),
        phone: newPhone.trim() || undefined,
        email: newEmail.trim() || undefined,
        companyName: newCompany.trim() || undefined,
        requirement: newRequirement,
        notes: newNotes.trim() || undefined,
        status: newStatus,
        leadTemperature: newLeadTemperature,
        nextFollowupDate: followupDate,
        lastDiscussionNote: newNotes.trim() || undefined,
      });

      // Also log initial Step 1 enquiry activity
      await addProspectActivity({
        prospectId: created.id,
        activityType: 'note',
        stepNumber: 1,
        stepTitle: 'Step 1: Lead Inquiry Created',
        discussionNote: `Initial prospect enquiry recorded. Requirement: ${newRequirement}.${newEmail.trim() ? ' Email: ' + newEmail.trim() : ''}${newNotes ? ' Notes: ' + newNotes : ''}`,
        status: newStatus,
        nextFollowupDate: followupDate,
      });

      let calendarNote = '';
      if (isGoogleCalendarConnected() && syncCalendarOnSave && followupDate && isProspectEligibleForCalendar(created)) {
        try {
          await syncSingleProspectToCalendar(created, companySettings);
          calendarNote = ' & follow-up scheduled on Google Calendar';
        } catch (calErr) {
          console.warn('Inline new prospect calendar sync failed:', calErr);
        }
      }

      await onRefresh();
      await loadAllActivitiesList();
      setIsAddOpen(false);
      resetAddForm();
      setFeedback({
        type: 'success',
        message: `Prospect "${created.name}" added successfully at Step 1${calendarNote}!`,
      });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to add prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to save prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

  const resetAddForm = () => {
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setNewCompany('');
    setNewRequirement(serviceCategories[0]?.name || 'Website Development');
    setNewNotes('');
    setNewStatus('new');
    setNewLeadTemperature('medium');
    setNewFollowupOption('none');
    setNewCustomDate('');
  };

  const handleOpenEdit = (p: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingProspect(p);
    setEditName(p.name || '');
    setEditEmail(p.email || '');
    setEditPhone(p.phone || '');
    setEditCompany(p.companyName || '');
    setEditRequirement(p.requirement || serviceCategories[0]?.name || 'Website Development');
    setEditStatus(p.status || 'new');
    setEditLeadTemperature(
      p.leadTemperature === 'hot' || p.leadTemperature === 'medium' || p.leadTemperature === 'cold'
        ? p.leadTemperature
        : ''
    );
    setEditFollowupDate(p.nextFollowupDate || '');
    setEditNotes(p.notes || p.lastDiscussionNote || '');
    setEditEstimatedBudget(p.estimatedBudget ? String(p.estimatedBudget) : '');
    setSyncCalendarOnSave(true);
    setIsEditOpen(true);
  };

  const handleSaveEditProspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProspect) return;
    if (!editName.trim()) {
      setFeedback({ type: 'error', message: 'Prospect Name is required.' });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      beginInlineCalendarSync();
      const budgetNum = editEstimatedBudget ? parseFloat(editEstimatedBudget) : undefined;
      await updateProspect(editingProspect.id, {
        name: editName.trim(),
        email: editEmail.trim() || undefined,
        phone: editPhone.trim() || undefined,
        companyName: editCompany.trim() || undefined,
        requirement: editRequirement,
        status: editStatus,
        leadTemperature: editLeadTemperature || '',
        nextFollowupDate: editFollowupDate || '',
        notes: editNotes.trim() || undefined,
        estimatedBudget: !isNaN(budgetNum as number) ? budgetNum : undefined,
      });

      // Also log activity
      await addProspectActivity({
        prospectId: editingProspect.id,
        activityType: 'note',
        discussionNote: `Prospect details updated (Status: ${editStatus}${editLeadTemperature ? ', Tier: ' + getLeadTemperatureInfo(editLeadTemperature).label : ''}${editEmail.trim() ? ', Email: ' + editEmail.trim() : ''}).`,
        status: editStatus,
        nextFollowupDate: editFollowupDate || undefined,
      });

      const updatedProspectForCalendar: Prospect = {
        ...editingProspect,
        name: editName.trim(),
        email: editEmail.trim() || undefined,
        phone: editPhone.trim() || undefined,
        companyName: editCompany.trim() || undefined,
        requirement: editRequirement,
        status: editStatus,
        leadTemperature: editLeadTemperature || undefined,
        nextFollowupDate: editFollowupDate || undefined,
        notes: editNotes.trim() || undefined,
        estimatedBudget: !isNaN(budgetNum as number) ? budgetNum : undefined,
      };

      let calendarNote = '';
      if (isGoogleCalendarConnected() && syncCalendarOnSave) {
        if (isProspectEligibleForCalendar(updatedProspectForCalendar)) {
          try {
            const syncRes = await syncSingleProspectToCalendar(updatedProspectForCalendar, companySettings);
            updatedProspectForCalendar.googleCalendarEventId = syncRes.eventId;
            updatedProspectForCalendar.googleCalendarSyncedFollowupDate = editFollowupDate.slice(0, 10);
            calendarNote = ' & Google Calendar synced';
          } catch (calErr) {
            console.warn('Inline edit prospect calendar sync failed:', calErr);
          }
        } else if (editingProspect.googleCalendarEventId || editingProspect.nextFollowupDate) {
          try {
            await removeSingleProspectFromCalendar(updatedProspectForCalendar);
            updatedProspectForCalendar.googleCalendarEventId = '';
            updatedProspectForCalendar.googleCalendarSyncedFollowupDate = '';
            calendarNote = ' & Google Calendar reminder removed';
          } catch (calErr) {
            console.warn('Inline edit prospect calendar remove failed:', calErr);
          }
        }
      }

      await onRefresh();
      if (selectedProspect?.id === editingProspect.id) {
        setSelectedProspect(updatedProspectForCalendar);
        await loadActivities(editingProspect.id);
      }

      setIsEditOpen(false);
      setEditingProspect(null);
      setFeedback({ type: 'success', message: `Prospect "${editName}" updated${calendarNote}!` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to update prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to update prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
      setSubmitting(false);
    }
  };

  const handleDirectGmail = (prospect: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setMessagingTab('email');
    setMessagingProspect(prospect);
  };

  const handleDirectWhatsApp = (prospect: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setMessagingTab('whatsapp');
    setMessagingProspect(prospect);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProspect || !actNote.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a discussion note.' });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      const followupDate = calculateFollowupDate(actFollowupOption, actCustomDate);
      const nextStatus = actNewStatus ? (actNewStatus as ProspectStatus) : selectedProspect.status;

      await addProspectActivity({
        prospectId: selectedProspect.id,
        activityType: actType,
        discussionNote: actType === 'resource-shared' ? `Shared resource: [${actResourceType.toUpperCase()}] — ${actNote.trim()}` : actNote.trim(),
        resourceType: actType === 'resource-shared' ? actResourceType : undefined,
        status: nextStatus,
        nextFollowupDate: followupDate,
      });

      // Update prospect status / followup / last discussion note
      const updatePayload: Partial<Prospect> = {
        lastDiscussionNote: actNote.trim(),
      };
      if (nextStatus !== selectedProspect.status) updatePayload.status = nextStatus;
      if (followupDate !== undefined) updatePayload.nextFollowupDate = followupDate;

      await updateProspect(selectedProspect.id, updatePayload);

      await loadActivities(selectedProspect.id);
      await onRefresh();

      // Update selected prospect in local view
      setSelectedProspect(prev => prev ? { ...prev, ...updatePayload } : null);

      setIsActivityOpen(false);
      setActNote('');
      setActFollowupOption('none');
      setActNewStatus('');
      setFeedback({ type: 'success', message: 'Activity recorded successfully!' });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to record activity', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to record activity.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (prospectId: string, newSt: ProspectStatus) => {
    try {
      await updateProspect(prospectId, { status: newSt });
      await addProspectActivity({
        prospectId,
        activityType: 'note',
        discussionNote: `Status changed to ${newSt.replace('-', ' ').toUpperCase()}`,
        status: newSt,
      });
      if (selectedProspect?.id === prospectId) {
        setSelectedProspect(prev => prev ? { ...prev, status: newSt } : null);
        loadActivities(prospectId);
      }
      await onRefresh();
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const handleQuickTemperatureChange = async (
    prospect: Prospect,
    newTemp: LeadTemperature | ''
  ) => {
    try {
      const tempVal: LeadTemperature | '' = newTemp || '';
      await updateProspect(prospect.id, { leadTemperature: tempVal });
      const label = tempVal ? getLeadTemperatureInfo(tempVal).label : 'Unassigned';
      await addProspectActivity({
        prospectId: prospect.id,
        activityType: 'note',
        discussionNote: `Lead priority changed to ${label}`,
        status: prospect.status,
      });
      if (selectedProspect?.id === prospect.id) {
        setSelectedProspect((prev) => (prev ? { ...prev, leadTemperature: tempVal } : null));
        loadActivities(prospect.id);
      }
      await onRefresh();
      setFeedback({
        type: 'success',
        message: `"${prospect.name}" marked as ${label}.`,
      });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('Failed to update lead temperature', err);
      setFeedback({ type: 'error', message: 'Failed to update lead priority.' });
      setTimeout(() => setFeedback(null), 3500);
    }
  };

  const handleDeleteProspect = (prospect: Prospect) => {
    setProspectToDelete(prospect);
  };

  const handleConfirmDelete = async () => {
    if (!prospectToDelete) return;
    try {
      setIsDeleting(true);
      beginInlineCalendarSync();
      const deletedSnapshot = prospectToDelete;
      let calendarRemoved = false;
      if (isGoogleCalendarConnected() && (deletedSnapshot.googleCalendarEventId || deletedSnapshot.nextFollowupDate)) {
        try {
          await removeSingleProspectFromCalendar(deletedSnapshot, { skipFirestoreUpdate: true });
          calendarRemoved = true;
        } catch (calErr) {
          console.warn('Inline prospect calendar cleanup on delete failed:', calErr);
        }
      }
      await deleteProspect(deletedSnapshot.id);
      if (selectedProspect?.id === deletedSnapshot.id) {
        setSelectedProspect(null);
      }
      await onRefresh();
      setFeedback({
        type: 'success',
        message: calendarRemoved
          ? `Prospect "${deletedSnapshot.name}" deleted and its Google Calendar reminder was stopped.`
          : `Prospect "${deletedSnapshot.name}" deleted successfully.`,
      });
      setProspectToDelete(null);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to delete prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      endInlineCalendarSync();
      setIsDeleting(false);
    }
  };

  const getCleanDate = (d?: string | null) => (d ? d.slice(0, 10) : '');

  const LEAD_TEMPERATURE_OPTIONS: {
    id: LeadTemperature;
    label: string;
    shortLabel: string;
    subtitle: string;
    priorityRank: number;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    activeTabClass: string;
    countActiveClass: string;
    countIdleClass: string;
  }[] = [
    {
      id: 'hot',
      label: 'Hot Lead',
      shortLabel: 'Hot Lead',
      subtitle: 'Highly interested · Ready to close',
      priorityRank: 1,
      icon: Flame,
      badgeClass:
        'bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border-[#FECACA] dark:border-red-500/35',
      activeTabClass:
        'bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border-[#FECACA] dark:border-red-500/40 ring-1 ring-[#DC2626]/20',
      countActiveClass: 'bg-[#DC2626] text-white',
      countIdleClass: 'bg-[#FEE2E2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-300',
    },
    {
      id: 'medium',
      label: 'Medium Lead',
      shortLabel: 'Medium Lead',
      subtitle: 'Moderately interested · Needs follow-up',
      priorityRank: 2,
      icon: Sun,
      badgeClass:
        'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300 border-[#FDE68A] dark:border-amber-500/35',
      activeTabClass:
        'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300 border-[#FDE68A] dark:border-amber-500/40 ring-1 ring-[#D97706]/20',
      countActiveClass: 'bg-[#D97706] text-white',
      countIdleClass: 'bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300',
    },
    {
      id: 'cold',
      label: 'Cold Lead',
      shortLabel: 'Cold Lead',
      subtitle: 'Unlikely to buy now · Kept in prospect list',
      priorityRank: 3,
      icon: Snowflake,
      badgeClass:
        'bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD] dark:border-sky-500/35',
      activeTabClass:
        'bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD] dark:border-sky-500/40 ring-1 ring-[#0284C7]/20',
      countActiveClass: 'bg-[#0284C7] text-white',
      countIdleClass: 'bg-[#E0F2FE] dark:bg-sky-500/20 text-[#0369A1] dark:text-sky-300',
    },
  ];

  const getLeadTemperatureInfo = (temp?: LeadTemperature | '') => {
    const found = LEAD_TEMPERATURE_OPTIONS.find((opt) => opt.id === temp);
    if (found) return found;
    return {
      id: 'unassigned' as const,
      label: 'Unassigned',
      shortLabel: 'Assign Tier',
      subtitle: 'Not classified yet',
      priorityRank: 5,
      icon: Bookmark,
      badgeClass:
        'bg-slate-50 dark:bg-slate-800/80 text-[#64748B] dark:text-slate-400 border-[#CBD5E1] dark:border-slate-700',
      activeTabClass: '',
      countActiveClass: 'bg-slate-700 text-white',
      countIdleClass: 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300',
    };
  };

  // Counters
  const activeProspects = prospects.filter(p => p.status !== 'closed' && p.status !== 'converted');
  const followupTodayCount = activeProspects.filter(p => getCleanDate(p.nextFollowupDate) === todayStr).length;
  const overdueCount = activeProspects.filter(p => {
    const d = getCleanDate(p.nextFollowupDate);
    return !!d && d < todayStr;
  }).length;
  const convertedCount = prospects.filter(p => p.status === 'converted').length;

  // Scope before applying temperature filter so the bifurcation counts reflect the active tab + search
  const baseScopedProspects = prospects.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.phone && p.phone.includes(q)) ||
      (p.companyName && p.companyName.toLowerCase().includes(q)) ||
      p.requirement.toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === 'all' ||
      p.status === statusFilter ||
      (statusFilter === 'not-interested' && p.status === 'not-now') ||
      (statusFilter === 'not-now' && p.status === 'not-interested');

    let matchesFollowup = true;
    const pDate = getCleanDate(p.nextFollowupDate);

    if (followupFilter === 'today') {
      matchesFollowup = pDate === todayStr && p.status !== 'closed' && p.status !== 'converted';
    } else if (followupFilter === 'date') {
      matchesFollowup = pDate === selectedParticularDate && p.status !== 'closed' && p.status !== 'converted';
    } else if (followupFilter === 'overdue') {
      matchesFollowup = !!pDate && pDate < todayStr && p.status !== 'closed' && p.status !== 'converted';
    } else if (followupFilter === 'upcoming') {
      matchesFollowup = !!pDate && pDate > todayStr && p.status !== 'closed' && p.status !== 'converted';
    } else if (followupFilter === 'converted') {
      matchesFollowup = p.status === 'converted';
    } else if (followupFilter === 'closed') {
      matchesFollowup = p.status === 'closed';
    } else if (followupFilter === 'active') {
      matchesFollowup = p.status !== 'closed' && p.status !== 'converted';
    }

    return matchesSearch && matchesStatus && matchesFollowup;
  });

  const isKnownLeadTemperature = (temp?: string): temp is LeadTemperature =>
    temp === 'hot' || temp === 'medium' || temp === 'cold';

  const temperatureCounts = {
    all: baseScopedProspects.length,
    hot: baseScopedProspects.filter((p) => p.leadTemperature === 'hot').length,
    medium: baseScopedProspects.filter((p) => p.leadTemperature === 'medium').length,
    cold: baseScopedProspects.filter((p) => p.leadTemperature === 'cold').length,
    unassigned: baseScopedProspects.filter((p) => !isKnownLeadTemperature(p.leadTemperature)).length,
  };

  // Filtered prospects list
  const filteredProspects = baseScopedProspects.filter(p => {
    if (temperatureFilter === 'all') return true;
    if (temperatureFilter === 'unassigned') return !isKnownLeadTemperature(p.leadTemperature);
    return p.leadTemperature === temperatureFilter;
  }).sort((a, b) => {
    if (sortBy === 'priority') {
      const rankDiff =
        getLeadTemperatureInfo(a.leadTemperature).priorityRank -
        getLeadTemperatureInfo(b.leadTemperature).priorityRank;
      if (rankDiff !== 0) return rankDiff;
    }

    const aDate = getCleanDate(a.nextFollowupDate);
    const bDate = getCleanDate(b.nextFollowupDate);

    if (followupFilter === 'today' || followupFilter === 'date') {
      return (a.name || '').localeCompare(b.name || '');
    }

    // Sort by next follow-up date (closest first)
    if (!aDate) return 1;
    if (!bDate) return -1;
    return aDate.localeCompare(bDate);
  });

  const formatProspectStatus = (status: ProspectStatus): string => {
    switch (status) {
      case 'new': return 'New Lead';
      case 'contacted': return 'Contacted';
      case 'interested': return 'Interested';
      case 'not-interested':
      case 'not-now': return 'Not Interested';
      case 'converted':
      case 'won': return 'Converted';
      case 'closed':
      case 'lost': return 'Closed';
      case 'follow-up-required': return 'Follow-up Required';
      case 'meeting-scheduled': return 'Meeting Scheduled';
      default: return String(status).replace(/-/g, ' ');
    }
  };

  const getStatusBadgeVariant = (status: ProspectStatus) => {
    switch (status) {
      case 'new': return 'info';
      case 'contacted': return 'neutral';
      case 'interested': return 'success';
      case 'not-interested':
      case 'not-now': return 'neutral';
      case 'follow-up-required': return 'warning';
      case 'meeting-scheduled': return 'info';
      case 'converted':
      case 'won': return 'success';
      case 'closed':
      case 'lost': return 'danger';
      default: return 'neutral';
    }
  };

  const getWhatsAppLink = (p: Prospect) => {
    let cleanPhone = (p.phone || '').replace(/\D/g, '');
    if (!cleanPhone) return '#';
    if (!cleanPhone.startsWith('91') && cleanPhone.length === 10) {
      cleanPhone = '91' + cleanPhone;
    }

    let text = `Hello ${p.name}, this is WebTechnoz. Following up regarding your ${p.requirement} requirement. Please let us know a convenient time to connect.`;
    if (p.lastDiscussionNote) {
      text = `Hello ${p.name}, this is WebTechnoz following up regarding our recent discussion about your ${p.requirement} requirement ("${p.lastDiscussionNote}"). Hope you are doing well — let us know if you're ready to proceed or need any further assistance.`;
    }

    const message = encodeURIComponent(text);
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${message}`;
  };

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/45 border-[#A7F3D0] dark:border-emerald-800/60 text-[#065F46] dark:text-emerald-300'
              : 'bg-[#FEF2F2] dark:bg-red-950/45 border-[#FECACA] dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & Counters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">Prospects & Leads</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Manage inquiries, track follow-ups, and convert leads into clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            variant="primary"
            className="w-full sm:w-auto"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              resetAddForm();
              setIsAddOpen(true);
            }}
          >
            Add Prospect
          </Button>
        </div>
      </div>

      {/* 4 Compact Counters / Quick Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: Active Prospects */}
        <div
          onClick={() => { setFollowupFilter('active'); setStatusFilter('all'); }}
          className={`p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'active' && statusFilter === 'all'
              ? 'border-[#2563EB] dark:border-blue-500/70 bg-[#EFF6FF]/60 dark:bg-blue-500/12 ring-2 ring-[#2563EB]/20 dark:ring-blue-500/20 shadow-xs'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-500'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wide">Active Prospects</span>
              {followupFilter === 'active' && statusFilter === 'all' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">{activeProspects.length}</p>
          </div>
          <div className="p-2 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/15 border border-transparent dark:border-blue-500/25 text-[#2563EB] dark:text-blue-400 shrink-0">
            <UserPlus className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        {/* Card 2: Pending Follow-ups Today */}
        <div
          onClick={() => { setFollowupFilter('today'); setStatusFilter('all'); }}
          className={`p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'today'
              ? 'border-[#D97706] dark:border-amber-500/70 bg-[#FFFBEB]/70 dark:bg-amber-500/12 ring-2 ring-[#D97706]/20 dark:ring-amber-500/20 shadow-xs'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-500'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wide">Pending Follow-ups Today</span>
              {followupFilter === 'today' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-amber-400"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#D97706] dark:text-amber-400 mt-0.5 tabular-nums">{followupTodayCount}</p>
          </div>
          <div className="p-2 rounded-lg bg-[#FFFBEB] dark:bg-amber-500/15 border border-transparent dark:border-amber-500/25 text-[#D97706] dark:text-amber-400 shrink-0">
            <Calendar className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        {/* Card 3: Overdue Follow-ups */}
        <div
          onClick={() => { setFollowupFilter('overdue'); setStatusFilter('all'); }}
          className={`p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'overdue'
              ? 'border-[#DC2626] dark:border-red-500/70 bg-[#FEF2F2]/60 dark:bg-red-500/12 ring-2 ring-[#DC2626]/20 dark:ring-red-500/20 shadow-xs'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-500'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wide">Overdue Follow-ups</span>
              {followupFilter === 'overdue' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] dark:bg-red-400"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#DC2626] dark:text-red-400 mt-0.5 tabular-nums">{overdueCount}</p>
          </div>
          <div className="p-2 rounded-lg bg-[#FEF2F2] dark:bg-red-500/15 border border-transparent dark:border-red-500/25 text-[#DC2626] dark:text-red-400 shrink-0">
            <AlertCircle className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        {/* Card 4: Converted Prospects */}
        <div
          onClick={() => { setFollowupFilter('converted'); setStatusFilter('all'); }}
          className={`p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'converted'
              ? 'border-[#059669] dark:border-emerald-500/70 bg-[#ECFDF5]/60 dark:bg-emerald-500/12 ring-2 ring-[#059669]/20 dark:ring-emerald-500/20 shadow-xs'
              : 'bg-white dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] hover:border-[#CBD5E1] dark:hover:border-slate-500'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wide">Converted Prospects</span>
              {followupFilter === 'converted' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-emerald-400"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#059669] dark:text-emerald-400 mt-0.5 tabular-nums">{convertedCount}</p>
          </div>
          <div className="p-2 rounded-lg bg-[#ECFDF5] dark:bg-emerald-500/15 border border-transparent dark:border-emerald-500/25 text-[#059669] dark:text-emerald-400 shrink-0">
            <UserCheck className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>
      </div>

      {/* Tab Filter Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => { setFollowupFilter('active'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'active' && statusFilter === 'all'
              ? 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 font-bold border-[#BFDBFE] dark:border-blue-500/35'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
          <span>Active Prospects</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
            followupFilter === 'active' && statusFilter === 'all'
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-300'
          }`}>
            {activeProspects.length}
          </span>
        </button>

        <button
          onClick={() => { setFollowupFilter('today'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'today'
              ? 'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300 font-bold border-[#FDE68A] dark:border-amber-500/35 shadow-2xs'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
          <span>Pending Follow-ups Today</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
            followupFilter === 'today'
              ? 'bg-[#D97706] text-white'
              : 'bg-[#FDE68A] dark:bg-amber-500/20 text-[#92400E] dark:text-amber-300'
          }`}>
            {followupTodayCount}
          </span>
        </button>

        <button
          onClick={() => { setFollowupFilter('overdue'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'overdue'
              ? 'bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 font-bold border-[#FECACA] dark:border-red-500/35'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <span>Overdue</span>
          {overdueCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums bg-[#DC2626] dark:bg-red-500 text-white">
              {overdueCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setFollowupFilter('date'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'date'
              ? 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 font-bold border-[#BFDBFE] dark:border-blue-500/35'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <CalendarClock className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" />
          <span>Pick Date</span>
          {followupFilter === 'date' && (
            <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-[#2563EB] text-white">
              {formatDate(selectedParticularDate)}
            </span>
          )}
        </button>

        <button
          onClick={() => { setFollowupFilter('converted'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'converted'
              ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 font-bold border-[#A7F3D0] dark:border-emerald-500/35'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <span>Converted Prospects</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
            followupFilter === 'converted'
              ? 'bg-[#059669] text-white'
              : 'bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-300'
          }`}>
            {convertedCount}
          </span>
        </button>

        <button
          onClick={() => { setFollowupFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'all'
              ? 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 font-bold border-[#CBD5E1] dark:border-slate-600'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <span>All Prospects</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-300">
            {prospects.length}
          </span>
        </button>

        <button
          onClick={() => { setFollowupFilter('closed'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
            followupFilter === 'closed'
              ? 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-200 font-bold border-[#CBD5E1] dark:border-slate-600'
              : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
          }`}
        >
          <span>Closed</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-300">
            {prospects.filter(p => p.status === 'closed').length}
          </span>
        </button>
      </div>

      {/* Lead Temperature / Interest Bifurcation Bar */}
      <div className="bg-white dark:bg-[#1E293B] p-3 sm:p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs space-y-2.5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-300">
              Lead Interest Bifurcation
            </span>
            {temperatureFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTemperatureFilter('all')}
                className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Show all
              </button>
            )}
          </div>
          <span className="text-[11px] text-[#64748B] dark:text-slate-400">
            Separate high-intent prospects from low-priority &amp; long-term watchlist leads
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setTemperatureFilter('all')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              temperatureFilter === 'all'
                ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] font-bold border-[#0F172A] dark:border-slate-100'
                : 'bg-slate-50 dark:bg-[#172235] text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-[#334155] hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
            }`}
          >
            <span>All Tiers</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                temperatureFilter === 'all'
                  ? 'bg-white/20 dark:bg-slate-900/15 text-current'
                  : 'bg-[#E2E8F0] dark:bg-slate-800 text-[#475569] dark:text-slate-300'
              }`}
            >
              {temperatureCounts.all}
            </span>
          </button>

          {LEAD_TEMPERATURE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = temperatureFilter === opt.id;
            const count = temperatureCounts[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTemperatureFilter(active ? 'all' : opt.id)}
                title={opt.subtitle}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? `${opt.activeTabClass} font-bold shadow-2xs`
                    : 'bg-white dark:bg-[#172235] text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-[#334155] hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    active ? opt.countActiveClass : opt.countIdleClass
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {temperatureCounts.unassigned > 0 && (
            <button
              type="button"
              onClick={() => setTemperatureFilter(temperatureFilter === 'unassigned' ? 'all' : 'unassigned')}
              title="Existing prospects not yet assigned a lead tier"
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                temperatureFilter === 'unassigned'
                  ? 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-white font-bold border-[#94A3B8] dark:border-slate-500'
                  : 'bg-white dark:bg-[#172235] text-[#64748B] dark:text-slate-400 border-dashed border-[#CBD5E1] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
              }`}
            >
              <span>Unassigned</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums bg-[#E2E8F0] dark:bg-slate-800 text-[#64748B] dark:text-slate-300">
                {temperatureCounts.unassigned}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Prospects Table View */}
      <>
          {/* Filters & Search */}
          <div className="bg-white dark:bg-[#1E293B] p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between transition-colors">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] dark:text-slate-400" />
              <input
                type="text"
                placeholder="Search prospects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-base sm:text-xs text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <select
                value={followupFilter}
                onChange={(e) => setFollowupFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs font-semibold text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="active">👥 All Active Prospects ({activeProspects.length})</option>
                <option value="today">📅 Pending Follow-ups Today ({followupTodayCount})</option>
                <option value="overdue">⚠️ Overdue Follow-ups ({overdueCount})</option>
                <option value="date">📆 Specific Date...</option>
                <option value="upcoming">⏳ Upcoming Follow-ups</option>
                <option value="converted">✅ Converted Prospects</option>
                <option value="closed">🚫 Closed</option>
                <option value="all">📁 All Prospects ({prospects.length})</option>
              </select>

              {followupFilter === 'date' && (
                <input
                  type="date"
                  value={selectedParticularDate}
                  onChange={(e) => setSelectedParticularDate(e.target.value)}
                  className="w-full sm:w-auto px-2.5 py-2 sm:py-1.5 bg-white dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg text-xs font-mono font-medium text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              )}

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs text-[#475569] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="all">All Specific Statuses</option>
                <option value="new">New Lead</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="not-interested">Not Interested</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'followup' | 'priority')}
                className="w-full sm:w-auto px-3 py-2 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs text-[#475569] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                title="Sort prospects list"
              >
                <option value="followup">Sort: Follow-up Date</option>
                <option value="priority">Sort: Hot → Cold</option>
              </select>
            </div>
          </div>

          {/* Prospect Table */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#334155] shadow-2xs overflow-hidden transition-colors">
            {/* Due Today / Specific Date Header Banner */}
            {followupFilter === 'today' && (
              <div className="bg-[#FFFBEB] dark:bg-amber-950/35 border-b border-[#FDE68A] dark:border-amber-800/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-[#FDE68A] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 border border-transparent dark:border-amber-500/30 rounded-lg">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-xs text-[#92400E] dark:text-amber-200">
                        Pending Follow-ups Today — {formatDate(todayStr)}
                      </h3>
                      <span className="px-2 py-0.5 bg-[#D97706] text-white font-bold text-[10px] rounded-full shadow-2xs tabular-nums">
                        {followupTodayCount} Due
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B45309] dark:text-amber-300/85 mt-0.5">
                      Showing prospects scheduled for follow-up on today's date.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {overdueCount > 0 && (
                    <button
                      onClick={() => setFollowupFilter('overdue')}
                      className="px-2.5 py-1 bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-[#FECACA] dark:border-red-500/30 rounded-lg text-xs font-semibold hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 transition-colors cursor-pointer"
                    >
                      View Overdue ({overdueCount})
                    </button>
                  )}
                  <button
                    onClick={() => setFollowupFilter('active')}
                    className="px-2.5 py-1 bg-[#FFFFFF] dark:bg-slate-800 text-[#475569] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    View All Active ({activeProspects.length})
                  </button>
                </div>
              </div>
            )}

            {followupFilter === 'date' && (
              <div className="bg-[#EFF6FF] dark:bg-blue-950/35 border-b border-[#BFDBFE] dark:border-blue-800/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-[#BFDBFE] dark:bg-blue-500/20 text-[#1E40AF] dark:text-blue-300 border border-transparent dark:border-blue-500/30 rounded-lg">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-xs text-[#1E40AF] dark:text-blue-200">
                        Follow-ups Due on {formatDate(selectedParticularDate)}
                      </h3>
                      <span className="px-2 py-0.5 bg-[#2563EB] text-white font-bold text-[10px] rounded-full shadow-2xs tabular-nums">
                        {filteredProspects.length} Due
                      </span>
                    </div>
                    <p className="text-[11px] text-[#1E40AF] dark:text-blue-300/85 mt-0.5">
                      Showing follow-ups scheduled for this particular selected date.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="date"
                    value={selectedParticularDate}
                    onChange={(e) => setSelectedParticularDate(e.target.value)}
                    className="px-2.5 py-1 bg-[#FFFFFF] dark:bg-[#172235] border border-[#CBD5E1] dark:border-[#334155] rounded-lg text-xs font-mono font-medium text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    onClick={() => { setSelectedParticularDate(todayStr); setFollowupFilter('today'); }}
                    className="px-2.5 py-1 bg-[#FFFFFF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/35 rounded-lg text-xs font-semibold hover:bg-[#EFF6FF] dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Prospect Cards */}
            {filteredProspects.length > 0 && (
              <div className="md:hidden divide-y divide-[#F1F5F9]">
                {filteredProspects.map((p) => {
                  const pDate = getCleanDate(p.nextFollowupDate);
                  const isOverdue = !!pDate && pDate < todayStr && p.status !== 'closed' && p.status !== 'converted';
                  const isToday = pDate === todayStr;
                  const pActs = allActivitiesList
                    .filter((a) => a.prospectId === p.id)
                    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
                  const stepCount = pActs.length;
                  const latestAct = stepCount > 0 ? pActs[stepCount - 1] : null;
                  const info = latestAct ? getActivityTypeInfo(latestAct.activityType) : null;
                  const IconComp = info?.icon || MessageSquare;

                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedProspect(p)}
                      className={`p-4 space-y-2.5 cursor-pointer transition-colors ${
                        isToday ? 'bg-[#FFFBEB]/45 dark:bg-amber-500/[0.08]' : 'bg-white dark:bg-[#1E293B]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0F172A] dark:text-slate-100">{p.name}</p>
                          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                            {p.companyName ? `${p.companyName} · ` : ''}{p.requirement}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <Badge variant={getStatusBadgeVariant(p.status)}>
                            {formatProspectStatus(p.status)}
                          </Badge>
                          <select
                            aria-label={`Lead tier for ${p.name}`}
                            value={isKnownLeadTemperature(p.leadTemperature) ? p.leadTemperature : ''}
                            onChange={(e) =>
                              void handleQuickTemperatureChange(p, e.target.value as LeadTemperature | '')
                            }
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                              getLeadTemperatureInfo(p.leadTemperature).badgeClass
                            }`}
                          >
                            <option value="">Assign Tier...</option>
                            <option value="hot">Hot Lead</option>
                            <option value="medium">Medium Lead</option>
                            <option value="cold">Cold Lead</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] dark:text-slate-300">
                        {p.phone && <span className="font-mono tabular-nums">{p.phone}</span>}
                        {p.email && <span className="text-[#2563EB] dark:text-blue-400 truncate max-w-[200px]">{p.email}</span>}
                        {p.nextFollowupDate && (
                          <span
                            className={`font-mono text-[11px] font-semibold tabular-nums ${
                              isToday
                                ? 'text-[#D97706] dark:text-amber-300 bg-[#FFFBEB] dark:bg-amber-500/15 px-1.5 py-0.5 rounded border border-[#FDE68A] dark:border-amber-500/30'
                                : isOverdue
                                ? 'text-[#DC2626] dark:text-red-300 bg-[#FEF2F2] dark:bg-red-500/15 px-1.5 py-0.5 rounded border border-[#FECACA] dark:border-red-500/30'
                                : 'text-[#475569] dark:text-slate-300'
                            }`}
                          >
                            Follow-up: {formatDate(p.nextFollowupDate)}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/75 border border-[#E2E8F0] dark:border-[#334155] space-y-1.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-2">
                          {stepCount === 0 ? (
                            <span className="text-xs text-[#94A3B8] dark:text-slate-500 italic">No steps logged</span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold border ${info?.bg || 'bg-slate-100 dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700'} ${info?.color || 'text-[#475569] dark:text-slate-300'}`}>
                                <IconComp className="w-3 h-3" />
                                Step {latestAct?.stepNumber || stepCount}
                              </span>
                              <span className="text-[11px] font-mono text-[#94A3B8] dark:text-slate-500">
                                {formatTimeAgo(latestAct?.timestamp)}
                              </span>
                            </div>
                          )}
                          <button
                            onClick={(e) => handleOpenLogStep(p, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Step {stepCount + 1}
                          </button>
                        </div>
                        {(latestAct?.discussionNote || p.lastDiscussionNote) && (
                          <p className="text-xs text-[#334155] dark:text-slate-300 line-clamp-2">
                            {latestAct?.discussionNote || p.lastDiscussionNote}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {p.phone && (
                            <a
                              href={`tel:${p.phone.replace(/[^0-9+]/g, '')}`}
                              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/20 rounded-lg transition-colors"
                              title={`Call ${p.name}`}
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                          {p.phone && (
                            <button
                              onClick={(e) => handleDirectWhatsApp(p, e)}
                              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-transparent dark:border-emerald-500/20 rounded-lg transition-colors"
                              title={`WhatsApp ${p.name}`}
                            >
                              <WhatsAppIcon className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleDirectGmail(p, e)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#EFF6FF] dark:bg-slate-800/90 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-lg transition-colors"
                            title={`Email ${p.name}`}
                          >
                            <GmailIcon className="w-4 h-4" />
                          </button>
                          {isProspectEligibleForCalendar(p) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingCalendarAction({ mode: 'sync', prospect: p });
                              }}
                              className={`p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                                isProspectCalendarSynced(p)
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-400 border-transparent dark:border-emerald-500/25 hover:bg-[#D1FAE5]'
                                  : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 border-transparent dark:border-blue-500/25 hover:bg-[#DBEAFE]'
                              }`}
                              title={
                                isProspectCalendarSynced(p)
                                  ? `Google Calendar reminder synced for ${formatDate(p.nextFollowupDate)} — click to update`
                                  : `Schedule Google Calendar reminder for ${formatDate(p.nextFollowupDate)}`
                              }
                            >
                              <ProspectCalendarSyncIcon prospect={p} className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => handleOpenEdit(p, e)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 dark:hover:text-white border border-transparent dark:border-slate-700/70 rounded-lg transition-colors"
                            title="Edit Prospect"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setSelectedProspect(p)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 dark:hover:text-white border border-transparent dark:border-slate-700/70 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProspect(p)}
                            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 border border-transparent dark:border-red-500/20 rounded-lg transition-colors"
                            title="Delete Prospect"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="overflow-x-auto">
              {filteredProspects.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#64748B] dark:text-slate-400 space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-full bg-slate-50 dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[#94A3B8]">
                    <Calendar className="w-6 h-6 text-[#2563EB] dark:text-blue-400" />
                  </div>
                  {temperatureFilter !== 'all' ? (
                    <div className="space-y-1">
                      <p className="font-bold text-sm text-[#0F172A] dark:text-slate-100">
                        No prospects in{' '}
                        {temperatureFilter === 'unassigned'
                          ? 'Unassigned'
                          : getLeadTemperatureInfo(temperatureFilter).label}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        You can assign leads to this tier directly from the Lead Tier dropdown or view all tiers together.
                      </p>
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                        <button
                          onClick={() => setTemperatureFilter('all')}
                          className="px-3 py-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 rounded-lg font-semibold hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
                        >
                          Show All Tiers ({temperatureCounts.all})
                        </button>
                        <button
                          onClick={() => {
                            resetAddForm();
                            if (temperatureFilter !== 'unassigned') {
                              setNewLeadTemperature(temperatureFilter);
                            }
                            setIsAddOpen(true);
                          }}
                          className="px-3 py-1.5 bg-[#2563EB] text-white rounded-lg font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          + Add Prospect
                        </button>
                      </div>
                    </div>
                  ) : followupFilter === 'today' ? (
                    <div className="space-y-1">
                      <p className="font-bold text-sm text-[#0F172A] dark:text-slate-100">No pending follow-ups today ({formatDate(todayStr)})</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">All interactions for today are completed, or no follow-ups were scheduled for this date.</p>
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                        {overdueCount > 0 && (
                          <button
                            onClick={() => setFollowupFilter('overdue')}
                            className="px-3 py-1.5 bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-[#FECACA] dark:border-red-500/30 rounded-lg font-semibold hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 transition-colors cursor-pointer"
                          >
                            Review {overdueCount} Overdue Follow-ups
                          </button>
                        )}
                        <button
                          onClick={() => setFollowupFilter('active')}
                          className="px-3 py-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 rounded-lg font-semibold hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
                        >
                          View All Active Leads ({activeProspects.length})
                        </button>
                        <button
                          onClick={() => { resetAddForm(); setIsAddOpen(true); }}
                          className="px-3 py-1.5 bg-[#2563EB] text-white rounded-lg font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          + Add Prospect
                        </button>
                      </div>
                    </div>
                  ) : followupFilter === 'date' ? (
                    <div className="space-y-1">
                      <p className="font-bold text-sm text-[#0F172A] dark:text-slate-100">No follow-ups scheduled for {formatDate(selectedParticularDate)}</p>
                      <div className="pt-2 flex items-center justify-center gap-2">
                        <button
                          onClick={() => { setSelectedParticularDate(todayStr); setFollowupFilter('today'); }}
                          className="px-3 py-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 rounded-lg font-semibold hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors cursor-pointer"
                        >
                          Switch to Today
                        </button>
                        <button
                          onClick={() => setFollowupFilter('active')}
                          className="px-3 py-1.5 bg-[#FFFFFF] dark:bg-slate-800 text-[#475569] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          View All Active Leads
                        </button>
                      </div>
                    </div>
                  ) : followupFilter === 'active' ? (
                    <div className="space-y-1">
                      <p className="font-bold text-sm text-[#0F172A] dark:text-slate-100">No active prospects found</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">Click "Add Prospect" to record new leads, or select "All Prospects" to view closed or converted leads.</p>
                      <div className="pt-2">
                        <button
                          onClick={() => { resetAddForm(); setIsAddOpen(true); }}
                          className="px-3 py-1.5 bg-[#2563EB] text-white rounded-lg font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          + Add Prospect
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p>No prospects found matching your criteria. Try adjusting your filters.</p>
                  )}
                </div>
              ) : (
                <table className="hidden md:table w-full min-w-[700px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] text-[#64748B] dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">Prospect Name</th>
                      <th className="py-3 px-4 font-semibold">Contact (Phone & Email)</th>
                      <th className="py-3 px-4 font-semibold">Requirement</th>
                      <th className="py-3 px-3 font-semibold">Lead Tier</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Journey & Follow-up Steps</th>
                      <th className="py-3 px-4 font-semibold">Next Follow-up</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredProspects.map((p) => {
                      const pDate = getCleanDate(p.nextFollowupDate);
                      const isOverdue = !!pDate && pDate < todayStr && p.status !== 'closed' && p.status !== 'converted';
                      const isToday = pDate === todayStr;

                      return (
                        <tr
                          key={p.id}
                          className={`transition-colors ${
                            isToday
                              ? 'bg-[#FFFBEB]/45 dark:bg-amber-500/[0.07] hover:bg-[#FFFBEB]/80 dark:hover:bg-amber-500/[0.12]'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-slate-100">
                            <button
                              onClick={() => setSelectedProspect(p)}
                              className="hover:text-[#2563EB] dark:hover:text-blue-400 text-left cursor-pointer font-semibold transition-colors"
                            >
                              {p.name}
                            </button>
                            {p.companyName && <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-normal">{p.companyName}</p>}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[#475569] dark:text-slate-300">
                            <div>{p.phone || <span className="text-[#94A3B8] dark:text-slate-500 font-sans italic text-[11px]">—</span>}</div>
                            {p.email ? (
                              <button
                                onClick={(e) => handleDirectGmail(p, e)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline font-sans cursor-pointer mt-0.5 truncate max-w-[180px]"
                                title={`Send Email to ${p.email} via Gmail`}
                              >
                                <GmailIcon className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{p.email}</span>
                              </button>
                            ) : (
                              <button
                                onClick={(e) => handleOpenEdit(p, e)}
                                className="text-[10px] text-[#94A3B8] dark:text-slate-500 hover:text-[#2563EB] dark:hover:text-blue-400 font-sans italic cursor-pointer block mt-0.5"
                                title="Click to add email"
                              >
                                + Add email
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#475569] dark:text-slate-300">{p.requirement}</td>
                          <td className="py-3 px-3">
                            <select
                              aria-label={`Lead tier for ${p.name}`}
                              value={isKnownLeadTemperature(p.leadTemperature) ? p.leadTemperature : ''}
                              onChange={(e) =>
                                void handleQuickTemperatureChange(p, e.target.value as LeadTemperature | '')
                              }
                              title={getLeadTemperatureInfo(p.leadTemperature).subtitle}
                              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                                getLeadTemperatureInfo(p.leadTemperature).badgeClass
                              }`}
                            >
                              <option value="">Assign Tier...</option>
                              <option value="hot">Hot Lead</option>
                              <option value="medium">Medium Lead</option>
                              <option value="cold">Cold Lead</option>
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant={getStatusBadgeVariant(p.status)}>
                              {formatProspectStatus(p.status)}
                            </Badge>
                          </td>
                          {/* Multi-Step Journey & Touchpoints */}
                          {(() => {
                            const pActs = allActivitiesList
                              .filter((a) => a.prospectId === p.id)
                              .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
                            const stepCount = pActs.length;
                            const latestAct = stepCount > 0 ? pActs[stepCount - 1] : null;
                            const info = latestAct ? getActivityTypeInfo(latestAct.activityType) : null;
                            const IconComp = info?.icon || MessageSquare;

                            return (
                              <td className="py-3 px-4">
                                {stepCount === 0 ? (
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-[#94A3B8] dark:text-slate-500 italic">No steps logged</span>
                                    <button
                                      onClick={(e) => handleOpenLogStep(p, e)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 cursor-pointer transition-colors shadow-2xs"
                                      title="Log Step 1 for this prospect"
                                    >
                                      <Plus className="w-3 h-3" /> Log Step 1
                                    </button>
                                  </div>
                                ) : (
                                  <div className="space-y-1 min-w-[200px] max-w-[270px]">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${info?.bg || 'bg-slate-100 dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700'} ${info?.color || 'text-[#475569] dark:text-slate-300'}`}
                                        >
                                          <IconComp className="w-2.5 h-2.5" />
                                          Step {latestAct?.stepNumber || stepCount}
                                        </span>
                                        <span className="text-[10px] font-mono text-[#94A3B8] dark:text-slate-500">
                                          {formatTimeAgo(latestAct?.timestamp)}
                                        </span>
                                      </div>
                                      <button
                                        onClick={(e) => handleOpenLogStep(p, e)}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-[#BFDBFE] dark:border-blue-500/30 cursor-pointer transition-colors shrink-0"
                                        title={`Log Next Step (Step ${stepCount + 1})`}
                                      >
                                        <Plus className="w-2.5 h-2.5" /> Step {stepCount + 1}
                                      </button>
                                    </div>
                                    <p
                                      className="text-[11px] text-[#334155] dark:text-slate-300 line-clamp-1 truncate font-normal"
                                      title={latestAct?.discussionNote || p.lastDiscussionNote}
                                    >
                                      {latestAct?.discussionNote || p.lastDiscussionNote || 'No notes'}
                                    </p>
                                  </div>
                                )}
                              </td>
                            );
                          })()}
                          <td className="py-3 px-4">
                            {p.nextFollowupDate ? (
                              <span
                                className={`font-mono text-xs font-semibold tabular-nums ${
                                  isToday
                                    ? 'inline-flex items-center gap-1 text-[#D97706] dark:text-amber-300 bg-[#FFFBEB] dark:bg-amber-500/15 px-2 py-0.5 rounded border border-[#FDE68A] dark:border-amber-500/30 shadow-2xs'
                                    : isOverdue
                                    ? 'inline-flex items-center gap-1 text-[#DC2626] dark:text-red-300 bg-[#FEF2F2] dark:bg-red-500/15 px-2 py-0.5 rounded border border-[#FECACA] dark:border-red-500/30 shadow-2xs'
                                    : 'text-[#475569] dark:text-slate-300'
                                }`}
                              >
                                {isToday && <Calendar className="w-3 h-3 text-[#D97706] dark:text-amber-400" />}
                                {isOverdue && <AlertCircle className="w-3 h-3 text-[#DC2626] dark:text-red-400" />}
                                {formatDate(p.nextFollowupDate)}
                                {isToday && ' (Today)'}
                                {isOverdue && ' (Overdue)'}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8] dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* 1. Direct Call (if phone available) */}
                              {p.phone && (
                                <a
                                  href={`tel:${p.phone.replace(/[^0-9+]/g, '')}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/20 rounded-lg transition-colors cursor-pointer"
                                  title={`Call ${p.name} (${p.phone})`}
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              )}

                              {/* 2. Direct WhatsApp (if phone available) */}
                              {p.phone && (
                                <button
                                  onClick={(e) => handleDirectWhatsApp(p, e)}
                                  className="p-1.5 bg-[#ECFDF5] dark:bg-emerald-500/15 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 border border-transparent dark:border-emerald-500/20 rounded-lg transition-colors cursor-pointer"
                                  title={`Chat with ${p.name} on WhatsApp (${p.phone})`}
                                >
                                  <WhatsAppIcon className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* 3. Direct Gmail */}
                              <button
                                onClick={(e) => handleDirectGmail(p, e)}
                                className="p-1.5 bg-[#EFF6FF] dark:bg-slate-800/90 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                                title={p.email ? `Send Email to ${p.name} via Gmail (${p.email})` : `Add email to send via Gmail`}
                              >
                                <GmailIcon className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. Google Calendar Follow-Up Reminder */}
                              {isProspectEligibleForCalendar(p) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingCalendarAction({ mode: 'sync', prospect: p });
                                  }}
                                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                    isProspectCalendarSynced(p)
                                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-400 border-transparent dark:border-emerald-500/30 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25'
                                      : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 border-transparent dark:border-blue-500/25 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25'
                                  }`}
                                  title={
                                    isProspectCalendarSynced(p)
                                      ? `Google Calendar reminder synced for ${formatDate(p.nextFollowupDate)} — click to update`
                                      : `Add follow-up reminder to Google Calendar (${formatDate(p.nextFollowupDate)})`
                                  }
                                >
                                  <ProspectCalendarSyncIcon prospect={p} className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Edit Prospect */}
                              <button
                                onClick={(e) => handleOpenEdit(p, e)}
                                className="p-1.5 bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 dark:hover:text-white border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                                title="Edit Prospect details"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* View Drawer */}
                              <button
                                onClick={() => setSelectedProspect(p)}
                                className="p-1.5 bg-slate-100 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 dark:hover:text-white border border-transparent dark:border-slate-700/70 rounded-lg transition-colors cursor-pointer"
                                title="View Details & Activities"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Prospect */}
                              <button
                                onClick={() => handleDeleteProspect(p)}
                                className="p-1.5 bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 border border-transparent dark:border-red-500/20 rounded-lg transition-colors cursor-pointer"
                                title="Delete Prospect"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>

      {/* Add Prospect Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Add New Prospect"
        description="Record a new inquiry or lead for WebTechnoz services."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProspect} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Prospect Name *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Ramesh Patel"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Email Address (Optional)</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g. ramesh@company.com"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Phone / WhatsApp Number (Optional)</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="e.g. 9826012345"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Company Name (Optional)</label>
              <input
                type="text"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="e.g. Patel Enterprises"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Requirement / Service *</label>
              <select
                value={newRequirement}
                onChange={(e) => setNewRequirement(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                {serviceCategories.map((cat, idx) => (
                  <option key={idx} value={cat.name}>{cat.name}</option>
                ))}
                <option value="Other">Other Digital Services</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Status</label>
              <select
                value={newStatus}
                onChange={(e) => {
                  const st = e.target.value as ProspectStatus;
                  setNewStatus(st);
                  if (st === 'interested') setNewLeadTemperature('hot');
                  else if (st === 'not-interested') setNewLeadTemperature('cold');
                }}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="new">New Lead</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="not-interested">Not Interested</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1.5">
              Lead Temperature / Interest Level
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LEAD_TEMPERATURE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = newLeadTemperature === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewLeadTemperature(opt.id)}
                    className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? `${opt.activeTabClass} font-bold`
                        : 'bg-white dark:bg-[#172235] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </div>
                    <p className="text-[10px] opacity-80 mt-0.5 leading-tight line-clamp-2">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Next Follow-up Date</label>
              <select
                value={newFollowupOption}
                onChange={(e) => setNewFollowupOption(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="none">No Follow-up</option>
                <option value="monday">Next Monday (Upcoming Monday)</option>
                <option value="tomorrow">Tomorrow</option>
                <option value="3days">After 3 Days</option>
                <option value="7days">After 7 Days</option>
                <option value="10days">After 10 Days</option>
                <option value="custom">Custom Date...</option>
              </select>
            </div>

            {newFollowupOption === 'custom' && (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Custom Follow-up Date *</label>
                <input
                  type="date"
                  required
                  value={newCustomDate}
                  onChange={(e) => setNewCustomDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Discussion Notes (Optional)</label>
            <textarea
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Initial requirements, budget, or inquiry context"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          {(() => {
            const previewDate = calculateFollowupDate(newFollowupOption, newCustomDate);
            const willSync = Boolean(previewDate && newStatus !== 'converted' && newStatus !== 'closed');
            return (
              <>
                {willSync && (
                  <InlineCalendarSyncNotice
                    mode="sync"
                    checked={syncCalendarOnSave}
                    onChange={setSyncCalendarOnSave}
                    title={`Schedule Google Calendar reminder on ${formatDate(previewDate!)}`}
                    description={`Creates [Follow-Up] alert at ${calendarTimeLabel} IST immediately on save`}
                    companySettings={companySettings}
                  />
                )}
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                  <Button type="button" variant="secondary" onClick={() => setIsAddOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" loading={submitting}>
                    {isCalendarConnected && willSync && syncCalendarOnSave
                      ? 'Save & Sync Calendar'
                      : 'Save Prospect'}
                  </Button>
                </div>
              </>
            );
          })()}
        </form>
      </Modal>

      {/* Edit Prospect Modal */}
      {editingProspect && (
        <Modal
          isOpen={isEditOpen}
          onClose={() => {
            setIsEditOpen(false);
            setEditingProspect(null);
          }}
          title="Edit Prospect Details"
          description={`Update details, contact information, and requirements for ${editingProspect.name}.`}
          maxWidth="lg"
        >
          <form onSubmit={handleSaveEditProspect} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Prospect Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Ramesh Patel"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. ramesh@company.com"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Phone / WhatsApp Number (Optional)</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. 9826012345"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Company Name</label>
                <input
                  type="text"
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                  placeholder="e.g. Patel Enterprises"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Requirement / Service</label>
                <select
                  value={editRequirement}
                  onChange={(e) => setEditRequirement(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  {serviceCategories.map((cat, idx) => (
                    <option key={idx} value={cat.name}>{cat.name}</option>
                  ))}
                  <option value="Other">Other Digital Services</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Status</label>
                <select
                  value={editStatus === 'not-now' ? 'not-interested' : editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProspectStatus)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="new">New Lead</option>
                  <option value="contacted">Contacted</option>
                  <option value="interested">Interested</option>
                  <option value="not-interested">Not Interested</option>
                  <option value="converted">Converted</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] dark:text-slate-100 mb-1.5">
                Lead Temperature / Interest Level
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {LEAD_TEMPERATURE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = editLeadTemperature === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditLeadTemperature(opt.id)}
                      className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                        active
                          ? `${opt.activeTabClass} font-bold`
                          : 'bg-white dark:bg-[#172235] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5 leading-tight line-clamp-2">
                        {opt.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Next Follow-up Date</label>
                <input
                  type="date"
                  value={editFollowupDate}
                  onChange={(e) => setEditFollowupDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Estimated Budget (₹ INR)</label>
                <input
                  type="number"
                  value={editEstimatedBudget}
                  onChange={(e) => setEditEstimatedBudget(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Discussion Notes / Requirement Context</label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Details of client discussion, specific requirements, or proposal notes"
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>

            {(() => {
              const willSync = Boolean(editFollowupDate && editStatus !== 'converted' && editStatus !== 'closed');
              const willRemove =
                !willSync && Boolean(editingProspect.googleCalendarEventId || editingProspect.nextFollowupDate);
              return (
                <>
                  {willSync && (
                    <InlineCalendarSyncNotice
                      mode="sync"
                      checked={syncCalendarOnSave}
                      onChange={setSyncCalendarOnSave}
                      title={`Sync Google Calendar reminder for ${formatDate(editFollowupDate)}`}
                      description={`Creates or updates [Follow-Up] alert at ${calendarTimeLabel} IST immediately on save`}
                      companySettings={companySettings}
                    />
                  )}
                  {willRemove && (
                    <InlineCalendarSyncNotice
                      mode="remove"
                      checked={syncCalendarOnSave}
                      onChange={setSyncCalendarOnSave}
                      title="Stop & remove existing Google Calendar reminder"
                      description="Deletes the scheduled follow-up event from your calendar immediately on save"
                      companySettings={companySettings}
                    />
                  )}
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={submitting}
                      onClick={() => {
                        setIsEditOpen(false);
                        setEditingProspect(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" loading={submitting}>
                      {isCalendarConnected && syncCalendarOnSave && willSync
                        ? 'Save & Sync Calendar'
                        : isCalendarConnected && syncCalendarOnSave && willRemove
                        ? 'Save & Stop Reminder'
                        : 'Save Changes'}
                    </Button>
                  </div>
                </>
              );
            })()}
          </form>
        </Modal>
      )}

      {/* Prospect Detail Drawer */}
      {selectedProspect && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/30 dark:bg-black/65 backdrop-blur-2xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white dark:bg-[#1E293B] h-full shadow-2xl flex flex-col justify-between border-l border-[#E2E8F0] dark:border-[#334155] animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white truncate">{selectedProspect.name}</h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                  {selectedProspect.companyName ? `${selectedProspect.companyName} — ` : ''}{selectedProspect.requirement}
                </p>
              </div>
              <button
                onClick={() => setSelectedProspect(null)}
                className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#FFFFFF] dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-3.5 sm:p-5 flex-1 overflow-y-auto space-y-6 text-xs">
              {/* Quick Actions Bar */}
              <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E2E8F0] dark:border-[#334155]">
                {/* 1. Direct Call (if phone available) */}
                {selectedProspect.phone && (
                  <a
                    href={`tel:${selectedProspect.phone.replace(/[^0-9+]/g, '')}`}
                    className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-transparent dark:border-blue-500/25 font-semibold rounded-lg hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                    title={`Call ${selectedProspect.name} (${selectedProspect.phone})`}
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}

                {/* 2. Direct WhatsApp (if phone available) */}
                {selectedProspect.phone && (
                  <button
                    onClick={(e) => handleDirectWhatsApp(selectedProspect, e)}
                    className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 border border-transparent dark:border-emerald-500/25 font-semibold rounded-lg hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                    title={`Chat with ${selectedProspect.name} on WhatsApp (${selectedProspect.phone})`}
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                  </button>
                )}

                {/* 3. Direct Gmail */}
                <button
                  onClick={(e) => handleDirectGmail(selectedProspect, e)}
                  className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-[#EFF6FF] dark:bg-slate-800 text-[#2563EB] dark:text-slate-200 font-semibold rounded-lg hover:bg-[#DBEAFE] dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer border border-[#BFDBFE] dark:border-slate-700"
                  title="Send Direct Email via Gmail"
                >
                  <GmailIcon className="w-3.5 h-3.5" /> Send Email
                </button>

                {/* Edit Prospect */}
                <button
                  onClick={() => handleOpenEdit(selectedProspect)}
                  className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-slate-50 dark:bg-slate-800 text-[#334155] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700 font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Edit Prospect Information"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>

                <button
                  onClick={() => handleOpenLogStep(selectedProspect)}
                  className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30 font-semibold rounded-lg hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Log Next Step in interaction pipeline"
                >
                  <Plus className="w-3.5 h-3.5" /> Log Step {activities.length + 1}
                </button>

                {selectedProspect.status !== 'converted' && selectedProspect.status !== 'closed' && (
                  <button
                    onClick={() => onConvertToClient(selectedProspect)}
                    className="sm:ml-auto px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 bg-[#0F172A] dark:bg-[#2563EB] text-white font-semibold rounded-lg hover:bg-[#1E293B] dark:hover:bg-[#1D4ED8] transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Convert
                  </button>
                )}
              </div>

              {/* Status & Contact Details Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 dark:bg-[#0F172A]/80 rounded-xl border border-[#E2E8F0] dark:border-[#334155]">
                <div>
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Current Status</span>
                  <div className="mt-1 flex items-center gap-2">
                    <select
                      value={selectedProspect.status === 'not-now' ? 'not-interested' : selectedProspect.status}
                      onChange={(e) => handleQuickStatusChange(selectedProspect.id, e.target.value as ProspectStatus)}
                      className="px-2.5 py-1 bg-white dark:bg-[#172235] border border-[#E2E8F0] dark:border-[#334155] rounded-lg text-xs font-semibold text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      <option value="new">New Lead</option>
                      <option value="contacted">Contacted</option>
                      <option value="interested">Interested</option>
                      <option value="not-interested">Not Interested</option>
                      <option value="converted">Converted</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase block mb-1.5">
                    Lead Temperature / Interest Tier
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LEAD_TEMPERATURE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = selectedProspect.leadTemperature === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void handleQuickTemperatureChange(selectedProspect, opt.id)}
                          title={opt.subtitle}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            active
                              ? `${opt.activeTabClass} font-bold`
                              : 'bg-white dark:bg-[#172235] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                          }`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Next Follow-up</span>
                    {isProspectEligibleForCalendar(selectedProspect) && (
                      <button
                        type="button"
                        onClick={() => setPendingCalendarAction({ mode: 'sync', prospect: selectedProspect })}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                          isProspectCalendarSynced(selectedProspect)
                            ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 border-[#A7F3D0] dark:border-emerald-500/30 hover:bg-[#D1FAE5]'
                            : 'bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#DBEAFE]'
                        }`}
                        title={
                          isProspectCalendarSynced(selectedProspect)
                            ? 'Synced to Google Calendar — click to update'
                            : 'Schedule reminder on Google Calendar'
                        }
                      >
                        <ProspectCalendarSyncIcon prospect={selectedProspect} className="w-3 h-3" />
                        <span>{isProspectCalendarSynced(selectedProspect) ? 'Calendar Synced' : 'Remind on Calendar'}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 font-mono tabular-nums font-medium text-[#0F172A] dark:text-slate-100">
                    {selectedProspect.nextFollowupDate ? formatDate(selectedProspect.nextFollowupDate) : 'None scheduled'}
                  </p>
                  {selectedProspect.status !== 'converted' && selectedProspect.status !== 'closed' && (
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {[
                          { id: 'tomorrow', label: 'Tomorrow' },
                          { id: '3days', label: '+3 Days' },
                          { id: '7days', label: '+7 Days' },
                          { id: '10days', label: '+10 Days' },
                        ].map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={quickFollowupSaving}
                            onClick={() => {
                              const date = calculateFollowupDate(preset.id, '') || todayStr;
                              if (isCalendarConnected) {
                                setPendingQuickPreset({
                                  prospect: selectedProspect,
                                  option: preset.id,
                                  date,
                                  label: preset.label,
                                });
                              } else {
                                void handleQuickScheduleFollowup(selectedProspect, preset.id, false);
                              }
                            }}
                            className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                              pendingQuickPreset?.option === preset.id && pendingQuickPreset?.prospect.id === selectedProspect.id
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-white dark:bg-[#172235] text-[#2563EB] dark:text-blue-300 border-[#BFDBFE] dark:border-blue-500/30 hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      {pendingQuickPreset && pendingQuickPreset.prospect.id === selectedProspect.id && (
                        <div className="p-2.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800/60 text-[11px] space-y-2">
                          <p className="text-[#1E40AF] dark:text-blue-200 leading-snug">
                            Set follow-up to <strong>{formatDate(pendingQuickPreset.date)}</strong> &amp; sync{' '}
                            <strong>[Follow-Up]</strong> alert at <strong>{calendarTimeLabel} IST</strong> on Google Calendar?
                          </p>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={quickFollowupSaving}
                              onClick={() =>
                                void handleQuickScheduleFollowup(
                                  pendingQuickPreset.prospect,
                                  pendingQuickPreset.option,
                                  true
                                )
                              }
                            >
                              Confirm &amp; Sync
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={quickFollowupSaving}
                              onClick={() => setPendingQuickPreset(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Phone</span>
                  <p className="mt-0.5 font-mono tabular-nums font-medium text-[#0F172A] dark:text-slate-100">{selectedProspect.phone || '—'}</p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 uppercase">Email</span>
                  <p className="mt-0.5 font-medium text-[#0F172A] dark:text-slate-100">
                    {selectedProspect.email ? (
                      <button
                        onClick={() => handleDirectGmail(selectedProspect)}
                        className="text-[#2563EB] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer truncate max-w-full"
                        title="Click to send email via Gmail"
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{selectedProspect.email}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenEdit(selectedProspect)}
                        className="text-[11px] text-[#94A3B8] dark:text-slate-500 hover:text-[#2563EB] dark:hover:text-blue-400 italic cursor-pointer"
                      >
                        + Add Email
                      </button>
                    )}
                  </p>
                </div>
              </div>

              {/* Uploaded Resources & Quotation Documents */}
              <div className="space-y-3">
                {(() => {
                  const activeSettingCategories = (serviceCategories || [])
                    .filter((c: any) => c.active !== false)
                    .sort((a: any, b: any) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));

                  return (
                    <ResourceManager
                      ownerType="prospect"
                      ownerId={selectedProspect.id}
                      ownerName={selectedProspect.name}
                      defaultService={selectedProspect.requirement}
                      servicesList={activeSettingCategories.map((c: any) => ({ id: c.id, name: c.name }))}
                      onActivityLogged={async (note) => {
                        try {
                          await addProspectActivity({
                            prospectId: selectedProspect.id,
                            activityType: 'resource-shared',
                            discussionNote: note,
                          });
                          const updated = await getProspectActivities(selectedProspect.id);
                          setActivities(updated);
                        } catch (err) {
                          console.error('Failed to log document activity:', err);
                        }
                      }}
                    />
                  );
                })()}
              </div>

              {/* Multi-Step Interaction Pipeline */}
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-[#334155]">
                  <div className="flex items-center gap-2">
                    <ListOrdered className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                    <h3 className="text-xs font-bold text-[#0F172A] dark:text-slate-100 uppercase tracking-wider">
                      Interaction Journey & Steps ({activities.length})
                    </h3>
                  </div>
                  <button
                    onClick={() => handleOpenLogStep(selectedProspect)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2563EB] text-white hover:bg-[#1D4ED8] rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Log Step {activities.length + 1}
                  </button>
                </div>

                {loadingActivities ? (
                  <div className="py-8 text-center text-[#64748B] dark:text-slate-400">Loading interaction journey...</div>
                ) : activities.length === 0 ? (
                  <div className="p-6 text-center text-[#64748B] dark:text-slate-400 bg-slate-50 dark:bg-[#0F172A]/75 rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">No interaction steps recorded yet.</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Track calls, WhatsApp updates, quotation responses, and next appointments step-by-step.
                    </p>
                    <button
                      onClick={() => handleOpenLogStep(selectedProspect)}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-[#1D4ED8] cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" /> Log Step 1
                    </button>
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-[#E2E8F0] dark:before:bg-slate-700">
                    {(() => {
                      const sorted = [...activities].sort(
                        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                      );
                      return sorted.map((act, index) => {
                        const stepNum = act.stepNumber || index + 1;
                        const isLatest = index === sorted.length - 1;
                        const info = getActivityTypeInfo(act.activityType);
                        const IconComp = info.icon;

                        return (
                          <div key={act.id} className="relative group">
                            {/* Connected Step Marker */}
                            <div
                              className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full border-2 border-white dark:border-[#1E293B] flex items-center justify-center font-bold text-[10px] shadow-2xs transition-transform ${
                                isLatest
                                  ? 'bg-[#2563EB] text-white ring-2 ring-[#BFDBFE] dark:ring-blue-500/35 scale-110'
                                  : 'bg-[#94A3B8] dark:bg-slate-600 text-white'
                              }`}
                            >
                              {stepNum}
                            </div>

                            {/* Step Card */}
                            <div
                              className={`p-3.5 rounded-xl border transition-all ${
                                isLatest
                                  ? 'bg-[#FFFFFF] dark:bg-[#253247] border-[#2563EB]/40 dark:border-blue-500/40 shadow-xs ring-1 ring-[#2563EB]/10 dark:ring-blue-500/15'
                                  : 'bg-slate-50 dark:bg-[#0F172A]/75 border-[#E2E8F0] dark:border-[#334155]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-xs text-[#0F172A] dark:text-slate-100">
                                    {act.stepTitle || `Step ${stepNum}`}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${info.bg} ${info.color}`}
                                  >
                                    <IconComp className="w-2.5 h-2.5" />
                                    {info.label}
                                  </span>
                                  {act.status && (
                                    <Badge variant={getStatusBadgeVariant(act.status)} size="sm">
                                      {formatProspectStatus(act.status)}
                                    </Badge>
                                  )}
                                  {isLatest && (
                                    <span className="px-1.5 py-0.5 bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 text-[9px] font-bold rounded uppercase tracking-wider">
                                      Current Step
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] font-mono text-[#94A3B8] dark:text-slate-400" title={new Date(act.timestamp).toLocaleString()}>
                                    {formatTimeAgo(act.timestamp)}
                                  </span>
                                  <button
                                    onClick={() => handleDeleteStep(act)}
                                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1.5 sm:p-1 text-[#94A3B8] dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 rounded transition-opacity cursor-pointer"
                                    title="Delete this step"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                  </button>
                                </div>
                              </div>

                              <p className="mt-2 text-xs text-[#0F172A] dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                                {act.discussionNote}
                              </p>

                              {act.nextFollowupDate && (
                                <div className="mt-2.5 pt-2 border-t border-[#E2E8F0]/70 dark:border-slate-700/70 flex items-center justify-between text-[11px]">
                                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#475569] dark:text-slate-300 bg-slate-50 dark:bg-[#1E293B] px-2 py-0.5 rounded border border-[#E2E8F0] dark:border-[#334155]">
                                    <Calendar className="w-3 h-3 text-[#2563EB] dark:text-blue-400" />
                                    Next Follow-up: <strong>{formatDate(act.nextFollowupDate)}</strong>
                                    {act.nextFollowupDate === todayStr && (
                                      <span className="text-[#D97706] dark:text-amber-400 font-bold">(Today)</span>
                                    )}
                                    {act.nextFollowupDate < todayStr && (
                                      <span className="text-[#DC2626] dark:text-red-400 font-bold">(Overdue)</span>
                                    )}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-[#111827] flex items-center justify-between">
              <button
                onClick={() => setProspectToDelete(selectedProspect)}
                className="px-3 py-1.5 bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 border border-[#FECACA] dark:border-red-500/30 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Prospect
              </button>
              <Button variant="secondary" size="sm" onClick={() => setSelectedProspect(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Log Step Modal */}
      {(isStepModalOpen || isActivityOpen) && (
        <Modal
          isOpen={true}
          onClose={() => {
            setIsStepModalOpen(false);
            setIsActivityOpen(false);
            setStepModalProspect(null);
          }}
          title={`Log Step — ${(stepModalProspect || selectedProspect)?.name || 'Prospect'}`}
          description="Record discussion notes, touchpoint outcomes, and schedule the next follow-up appointment."
          maxWidth="lg"
        >
          <form onSubmit={handleSaveStep} className="space-y-4 text-xs">
                {/* Form Fields: Step Title & Channel */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Step Title / Identifier</label>
                    <input
                      type="text"
                      value={stepTitle}
                      onChange={(e) => setStepTitle(e.target.value)}
                      placeholder="e.g. Step 3 or Follow-up Call"
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Interaction Channel *</label>
                    <select
                      value={stepType}
                      onChange={(e) => setStepType(e.target.value as ProspectActivityType)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                    >
                      <option value="call">📞 Phone Call</option>
                      <option value="whatsapp">💬 WhatsApp Message</option>
                      <option value="meeting">🤝 In-Person / Video Meeting</option>
                      <option value="resource-shared">📄 Quotation / Proposal / Document</option>
                      <option value="follow-up">⏰ Scheduled Follow-up</option>
                      <option value="email">✉️ Email</option>
                      <option value="note">📝 Internal Note</option>
                    </select>
                  </div>
                </div>

                {stepType === 'resource-shared' && (
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Select Document / Resource Type *</label>
                    <select
                      value={stepResourceType}
                      onChange={(e) => setStepResourceType(e.target.value as ResourceType)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                    >
                      <option value="quotation">Quotation / Cost Estimate</option>
                      <option value="portfolio">Portfolio / Case Studies</option>
                      <option value="company-profile">Company Profile</option>
                      <option value="website-references">Website References / Samples</option>
                      <option value="pricing-details">Pricing Details</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                )}

                {/* Discussion Note / Outcome */}
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">
                    Discussion Note & Outcome *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={stepNote}
                    onChange={(e) => setStepNote(e.target.value)}
                    placeholder="What happened in this interaction? E.g. Contacted client today on WhatsApp and phone. Client requested to connect back on Monday for final quotation review."
                    className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                  />
                </div>

                {/* Status Progression, Lead Tier & Next Follow-up */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Update Status</label>
                    <select
                      value={stepNewStatus}
                      onChange={(e) => setStepNewStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                    >
                      <option value="new">New Lead</option>
                      <option value="contacted">Contacted</option>
                      <option value="interested">Interested</option>
                      <option value="not-interested">Not Interested</option>
                      <option value="converted">Converted</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Lead Temperature</label>
                    <select
                      value={stepLeadTemperature}
                      onChange={(e) => setStepLeadTemperature(e.target.value as LeadTemperature | '')}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                    >
                      <option value="">Keep Current</option>
                      <option value="hot">Hot Lead</option>
                      <option value="medium">Medium Lead</option>
                      <option value="cold">Cold Lead</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Schedule Next Step / Follow-up</label>
                    <select
                      value={stepFollowupOption}
                      onChange={(e) => setStepFollowupOption(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none font-medium"
                    >
                      <option value="monday">📅 Next Monday (Upcoming Monday)</option>
                      <option value="tomorrow">Tomorrow (+1 Day)</option>
                      <option value="3days">In 3 Days</option>
                      <option value="7days">In 7 Days (Next Week)</option>
                      <option value="10days">In 10 Days</option>
                      <option value="custom">Custom Date...</option>
                      <option value="none">No Follow-up Scheduled</option>
                    </select>
                  </div>
                </div>

                {stepFollowupOption === 'custom' && (
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1">Pick Follow-up Date *</label>
                    <input
                      type="date"
                      required
                      value={stepCustomDate}
                      onChange={(e) => setStepCustomDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                    />
                  </div>
                )}

                {stepFollowupOption !== 'none' && (
                  <div className="p-2.5 bg-[#EFF6FF] dark:bg-blue-950/40 rounded-lg border border-[#BFDBFE] dark:border-blue-800/60 text-[11px] text-[#1E40AF] dark:text-blue-300 flex items-center justify-between">
                    <span>Computed follow-up date:</span>
                    <strong className="font-mono tabular-nums">
                      {formatDate(calculateFollowupDate(stepFollowupOption, stepCustomDate) || todayStr)}
                    </strong>
                  </div>
                )}

                {(() => {
                  const previewDate = calculateFollowupDate(stepFollowupOption, stepCustomDate);
                  const nextSt = (stepNewStatus || stepModalProspect?.status || 'contacted') as ProspectStatus;
                  const willSync = Boolean(previewDate && nextSt !== 'converted' && nextSt !== 'closed');
                  const willRemove =
                    !willSync &&
                    Boolean(stepModalProspect?.googleCalendarEventId || stepModalProspect?.nextFollowupDate);
                  return (
                    <>
                      {willSync && (
                        <InlineCalendarSyncNotice
                          mode="sync"
                          checked={syncCalendarOnSave}
                          onChange={setSyncCalendarOnSave}
                          title={`Schedule Google Calendar alert on ${formatDate(previewDate!)}`}
                          description={`Creates or updates [Follow-Up] reminder at ${calendarTimeLabel} IST immediately on save`}
                          companySettings={companySettings}
                        />
                      )}
                      {willRemove && (
                        <InlineCalendarSyncNotice
                          mode="remove"
                          checked={syncCalendarOnSave}
                          onChange={setSyncCalendarOnSave}
                          title="Stop & remove existing Google Calendar reminder"
                          description="Removes this prospect's scheduled follow-up alert from Google Calendar immediately on save"
                          companySettings={companySettings}
                        />
                      )}
                      <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setIsStepModalOpen(false);
                            setIsActivityOpen(false);
                            setStepModalProspect(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          loading={submitting}
                          icon={<Plus className="w-3.5 h-3.5" />}
                        >
                          {isCalendarConnected && syncCalendarOnSave && willSync
                            ? 'Save Step & Sync Calendar'
                            : isCalendarConnected && syncCalendarOnSave && willRemove
                            ? 'Save Step & Stop Alert'
                            : 'Save Step'}
                        </Button>
                      </div>
                    </>
                  );
                })()}
              </form>
        </Modal>
      )}

      {/* Delete Prospect In-App Confirmation Modal */}
      {prospectToDelete && (
        <Modal
          isOpen={true}
          onClose={() => {
            if (!isDeleting) setProspectToDelete(null);
          }}
          title="Delete Prospect"
          description="Remove prospect from your CRM"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800/60 rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-400 shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] dark:text-red-200 text-sm">
                  Delete "{prospectToDelete.name}"?
                </p>
                <p className="text-[#B91C1C] dark:text-red-300/90 leading-relaxed">
                  This will permanently delete this prospect{prospectToDelete.companyName ? ` (${prospectToDelete.companyName})` : ''} and all logged discussion activities from your CRM.
                  {isCalendarConnected && (prospectToDelete.googleCalendarEventId || prospectToDelete.nextFollowupDate)
                    ? ' Its scheduled Google Calendar follow-up reminder will also be stopped and deleted immediately.'
                    : ''}{' '}
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 [&>button]:w-full sm:[&>button]:w-auto">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeleting}
                onClick={() => setProspectToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={isDeleting}
                icon={<Trash2 className="w-4 h-4" />}
                onClick={handleConfirmDelete}
              >
                {isCalendarConnected && (prospectToDelete.googleCalendarEventId || prospectToDelete.nextFollowupDate)
                  ? 'Delete & Stop Calendar Reminder'
                  : 'Yes, Delete Prospect'}
              </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Send Message / Communication Modal */}
        {messagingProspect && (
          <SendMessageModal
            isOpen={!!messagingProspect}
            onClose={() => setMessagingProspect(null)}
            operationId="prospect_welcome"
            templateScope="prospect"
            initialTab={messagingTab}
            lockedChannel={messagingTab}
            recipientName={messagingProspect.name}
            recipientPhone={messagingProspect.phone}
            recipientEmail={messagingProspect.email || `${messagingProspect.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@client.in`}
            companySettings={companySettings}
            data={{
              prospect_name: messagingProspect.name,
              company_name: messagingProspect.companyName || messagingProspect.name,
              requirement: messagingProspect.requirement,
              last_discussion: messagingProspect.lastDiscussionNote || messagingProspect.notes || 'Follow-up regarding your project requirement',
              next_followup_date: formatDate(messagingProspect.nextFollowupDate),
            }}
          />
        )}

        {/* Mandatory Confirmation Modal for Single-Prospect Google Calendar Reminder */}
        <GoogleCalendarProspectActionModal
          pendingAction={pendingCalendarAction}
          companySettings={companySettings}
          onClose={() => setPendingCalendarAction(null)}
          onRefresh={async () => {
            await onRefresh();
            if (selectedProspect && pendingCalendarAction?.prospect.id === selectedProspect.id) {
              const target = pendingCalendarAction.prospect;
              setSelectedProspect((prev) =>
                prev
                  ? {
                      ...prev,
                      googleCalendarEventId:
                        pendingCalendarAction.mode === 'delete' ? '' : prev.googleCalendarEventId || 'synced',
                      googleCalendarSyncedFollowupDate:
                        pendingCalendarAction.mode === 'delete'
                          ? ''
                          : (target.nextFollowupDate || '').slice(0, 10),
                    }
                  : null
              );
            }
          }}
          onCompleted={(msg, type = 'success') => {
            setFeedback({ type, message: msg });
            setTimeout(() => setFeedback(null), 5000);
          }}
        />
      </div>
    );
  };
