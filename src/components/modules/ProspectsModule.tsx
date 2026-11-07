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
  Share2,
  Trash2,
  Copy,
  Download,
  Mail,
  Edit2,
  Settings,
  Sparkles,
  IndianRupee,
} from 'lucide-react';
import {
  Prospect,
  ProspectActivity,
  ProspectStatus,
  ProspectActivityType,
  ResourceType,
  Client,
  Proposal,
  MasterProposalTemplate,
  CompanySettings,
} from '../../types';
import {
  addProspect,
  updateProspect,
  getProspectActivities,
  addProspectActivity,
  deleteProspect,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_SERVICE_CATEGORIES,
} from '../../services/db';
import {
  getProposalsForProspect,
  getAllProposals,
  saveProposal,
  duplicateProposal,
  deleteProposal,
  getMasterProposalTemplate,
  uploadProposalPdf,
  DEFAULT_MASTER_PROPOSAL_TEMPLATE,
} from '../../services/proposalService';
import { downloadProposalPdfFile, generateProposalPdfBlob } from '../../utils/proposalPdfGenerator';
import { ProposalCreateModal } from './proposal/ProposalCreateModal';
import { ProposalPreviewModal } from './proposal/ProposalPreviewModal';
import { ProposalEmailModal } from './proposal/ProposalEmailModal';
import { MasterTemplateSettingsModal } from './proposal/MasterTemplateSettingsModal';
import { ResourceManager } from '../ui/ResourceManager';
import { getTodayKolkata, formatDate, formatCurrency } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { SendMessageModal } from '../ui/SendMessageModal';
import { SendGmailModal } from '../ui/SendGmailModal';
import { GmailIcon, WhatsAppIcon } from '../ui/BrandIcons';
import {
  buildProspectDirectEmail,
  buildProspectDirectWhatsApp,
  openGmailCompose,
  openWhatsAppDirect,
} from '../../services/templateService';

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
  const [followupFilter, setFollowupFilter] = useState<string>('active');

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

  // Proposal management states
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [allProposalsList, setAllProposalsList] = useState<Proposal[]>([]);
  const [loadingAllProposals, setLoadingAllProposals] = useState(false);
  const [viewTab, setViewTab] = useState<'prospects' | 'proposals'>('prospects');
  const [proposalSearchQuery, setProposalSearchQuery] = useState('');
  const [proposalStatusFilter, setProposalStatusFilter] = useState<'all' | 'draft' | 'sent' | 'accepted' | 'declined'>('all');

  const [masterTemplate, setMasterTemplate] = useState<MasterProposalTemplate | null>(null);
  const [isProposalCreateOpen, setIsProposalCreateOpen] = useState(false);
  const [isProposalPreviewOpen, setIsProposalPreviewOpen] = useState(false);
  const [isProposalEmailOpen, setIsProposalEmailOpen] = useState(false);
  const [isMasterTemplateOpen, setIsMasterTemplateOpen] = useState(false);
  const [activeProposal, setActiveProposal] = useState<Proposal | null>(null);
  const [proposalToDelete, setProposalToDelete] = useState<Proposal | null>(null);
  const [isDeletingProposal, setIsDeletingProposal] = useState(false);

  // Add Prospect Form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newRequirement, setNewRequirement] = useState(serviceCategories[0]?.name || 'Website Development');
  const [newNotes, setNewNotes] = useState('');
  const [newStatus, setNewStatus] = useState<ProspectStatus>('new');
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
  const [editFollowupDate, setEditFollowupDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editEstimatedBudget, setEditEstimatedBudget] = useState<string>('');

  // Email via Gmail Modal state
  const [emailTargetProspect, setEmailTargetProspect] = useState<Prospect | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  // Add Activity Form state
  const [actType, setActType] = useState<ProspectActivityType>('call');
  const [actNote, setActNote] = useState('');
  const [actResourceType, setActResourceType] = useState<ResourceType>('portfolio');
  const [actNewStatus, setActNewStatus] = useState<string>('');
  const [actFollowupOption, setActFollowupOption] = useState<string>('none');
  const [actCustomDate, setActCustomDate] = useState('');

  const todayStr = getTodayKolkata();

  // Load all proposals across the CRM on mount
  useEffect(() => {
    loadAllProposalsList();
  }, []);

  const loadAllProposalsList = async () => {
    try {
      setLoadingAllProposals(true);
      const all = await getAllProposals();
      setAllProposalsList(all || []);
    } catch (err) {
      console.error('Failed to load all proposals:', err);
    } finally {
      setLoadingAllProposals(false);
    }
  };

  // Load activities & proposals when drawer selects a prospect
  useEffect(() => {
    if (selectedProspect) {
      loadActivities(selectedProspect.id);
      loadProposals(selectedProspect.id);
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

  const loadProposals = async (prospectId: string) => {
    try {
      setLoadingProposals(true);
      const [propsList, template] = await Promise.all([
        getProposalsForProspect(prospectId),
        getMasterProposalTemplate(),
      ]);
      setProposals(propsList || []);
      setMasterTemplate(template || DEFAULT_MASTER_PROPOSAL_TEMPLATE);
    } catch (err) {
      console.error('Failed to load proposals', err);
    } finally {
      setLoadingProposals(false);
    }
  };

  const handleOpenCreateProposal = async (targetProspect?: Prospect) => {
    const prospectToUse = targetProspect || selectedProspect || (prospects.length > 0 ? prospects[0] : null);
    if (!prospectToUse) {
      setFeedback({
        type: 'error',
        message: 'Please add at least one prospect first before creating a proposal.',
      });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }
    setSelectedProspect(prospectToUse);
    if (!masterTemplate) {
      const tmpl = await getMasterProposalTemplate();
      setMasterTemplate(tmpl || DEFAULT_MASTER_PROPOSAL_TEMPLATE);
    }
    setActiveProposal(null);
    setIsProposalCreateOpen(true);
  };

  const handleEditProposal = (prop: Proposal) => {
    const matchProspect = prospects.find((p) => p.id === prop.prospectId);
    if (matchProspect) {
      setSelectedProspect(matchProspect);
    }
    setActiveProposal(prop);
    setIsProposalCreateOpen(true);
  };

  const handleSaveProposalData = async (proposalData: Proposal) => {
    const targetProspect = selectedProspect || prospects.find((p) => p.id === proposalData.prospectId);
    const saved = await saveProposal(proposalData);
    if (targetProspect) {
      await loadProposals(targetProspect.id);
      try {
        await addProspectActivity({
          prospectId: targetProspect.id,
          activityType: 'note',
          discussionNote: `Saved Proposal #${saved.proposalNumber} (${saved.serviceTypeName} — ₹${saved.projectPrice.toLocaleString('en-IN')}) [v${saved.version}]`,
        });
        if (selectedProspect?.id === targetProspect.id) {
          await loadActivities(targetProspect.id);
        }
      } catch (e) {
        console.warn('Activity log failed', e);
      }
    }
    await loadAllProposalsList();
    setFeedback({
      message: `Proposal ${saved.proposalNumber} saved successfully.`,
      type: 'success',
    });
  };

  const handlePreviewProposalModal = (prop: Proposal) => {
    const matchProspect = prospects.find((p) => p.id === prop.prospectId);
    if (matchProspect) {
      setSelectedProspect(matchProspect);
    }
    setActiveProposal(prop);
    setIsProposalPreviewOpen(true);
  };

  const handleDuplicateProposalItem = async (prop: Proposal) => {
    const targetProspect = selectedProspect || prospects.find((p) => p.id === prop.prospectId);
    try {
      const duplicated = await duplicateProposal(prop);
      if (targetProspect) {
        await loadProposals(targetProspect.id);
        await addProspectActivity({
          prospectId: targetProspect.id,
          activityType: 'note',
          discussionNote: `Duplicated Proposal #${prop.proposalNumber} to new Draft #${duplicated.proposalNumber}`,
        });
        if (selectedProspect?.id === targetProspect.id) {
          await loadActivities(targetProspect.id);
        }
      }
      await loadAllProposalsList();
      setFeedback({
        message: `Proposal duplicated as ${duplicated.proposalNumber}`,
        type: 'success',
      });
    } catch (e: any) {
      console.error('Failed to duplicate proposal', e);
      setFeedback({
        message: e?.message || 'Failed to duplicate proposal',
        type: 'error',
      });
    }
  };

  const handleDownloadProposalItem = (prop: Proposal) => {
    downloadProposalPdfFile(
      prop,
      masterTemplate || DEFAULT_MASTER_PROPOSAL_TEMPLATE,
      companySettings || DEFAULT_COMPANY_SETTINGS
    );
  };

  const handleOpenSendEmailModal = (prop: Proposal) => {
    setActiveProposal(prop);
    setIsProposalEmailOpen(true);
  };

  const handleConfirmSendEmail = async (emailData: {
    recipientEmail: string;
    subject: string;
    body: string;
  }) => {
    if (!activeProposal) return;
    const targetProspect = selectedProspect || prospects.find((p) => p.id === activeProposal.prospectId);
    const updatedProp: Proposal = {
      ...activeProposal,
      status: 'sent',
      sentAt: new Date().toISOString(),
      sentVia: 'email',
    };
    await saveProposal(updatedProp);
    if (targetProspect) {
      await loadProposals(targetProspect.id);
      await addProspectActivity({
        prospectId: targetProspect.id,
        activityType: 'resource-shared',
        resourceType: 'portfolio',
        discussionNote: `Dispatched Proposal ${updatedProp.proposalNumber} (${updatedProp.serviceTypeName} — ₹${updatedProp.projectPrice.toLocaleString('en-IN')}) via Email to ${emailData.recipientEmail}\nSubject: ${emailData.subject}`,
      });
      if (selectedProspect?.id === targetProspect.id) {
        await loadActivities(targetProspect.id);
      }
    }
    await loadAllProposalsList();

    try {
      const pdfBlob = generateProposalPdfBlob(
        updatedProp,
        masterTemplate || DEFAULT_MASTER_PROPOSAL_TEMPLATE,
        companySettings || DEFAULT_COMPANY_SETTINGS
      );
      uploadProposalPdf(updatedProp.id, pdfBlob).catch((err) => {
        console.warn('Background Storage upload failed:', err);
      });
    } catch (blobErr) {
      console.warn('PDF blob generation error:', blobErr);
    }

    setFeedback({
      message: `Proposal ${updatedProp.proposalNumber} sent via email to ${emailData.recipientEmail}. Activity recorded.`,
      type: 'success',
    });
  };

  const handleShareWhatsApp = async (prop: Proposal) => {
    const targetProspect = selectedProspect || prospects.find((p) => p.id === prop.prospectId);
    const cleanPhone = prop.phone.replace(/[^0-9]/g, '');
    const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const appSettings = companySettings || DEFAULT_COMPANY_SETTINGS;

    const messageText =
      `Hello ${prop.prospectName},\n\n` +
      `We are pleased to share our official proposal for your *${prop.serviceTypeName}* (*${prop.proposalNumber}*) from *${appSettings.companyName || 'WebTechnoz'}*.\n\n` +
      `• *Project Scope:* ${prop.websitePages} Web Pages\n` +
      `• *Investment:* ₹${prop.projectPrice.toLocaleString('en-IN')}\n` +
      `• *Timeline:* ${prop.projectDuration}\n` +
      `• *Milestones:* 50% Advance · 30% First Draft · 20% Handover\n\n` +
      `Please let us know when we can connect for a brief discussion!`;

    const waUrl = `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, '_blank');

    const updatedProp: Proposal = {
      ...prop,
      status: 'sent',
      sentAt: new Date().toISOString(),
      sentVia: 'whatsapp',
    };
    await saveProposal(updatedProp);
    if (targetProspect) {
      await loadProposals(targetProspect.id);
      await addProspectActivity({
        prospectId: targetProspect.id,
        activityType: 'resource-shared',
        resourceType: 'portfolio',
        discussionNote: `Shared Proposal ${prop.proposalNumber} via WhatsApp to ${prop.phone}`,
      });
      if (selectedProspect?.id === targetProspect.id) {
        await loadActivities(targetProspect.id);
      }
    }
    await loadAllProposalsList();

    setFeedback({
      message: `Proposal shared via WhatsApp. Logged in timeline.`,
      type: 'success',
    });
  };

  const handleConfirmDeleteProposal = async () => {
    if (!proposalToDelete) return;
    const targetProspect = selectedProspect || prospects.find((p) => p.id === proposalToDelete.prospectId);
    try {
      setIsDeletingProposal(true);
      await deleteProposal(proposalToDelete.id);
      if (targetProspect) {
        await loadProposals(targetProspect.id);
        await addProspectActivity({
          prospectId: targetProspect.id,
          activityType: 'note',
          discussionNote: `Deleted Proposal #${proposalToDelete.proposalNumber}`,
        });
        if (selectedProspect?.id === targetProspect.id) {
          await loadActivities(targetProspect.id);
        }
      }
      await loadAllProposalsList();
      setProposalToDelete(null);
      setFeedback({
        message: `Proposal deleted.`,
        type: 'success',
      });
    } catch (e: any) {
      console.error('Delete proposal error:', e);
      setFeedback({
        message: e?.message || 'Failed to delete proposal',
        type: 'error',
      });
    } finally {
      setIsDeletingProposal(false);
    }
  };

  // Calculate follow-up dates based on quick select option
  const calculateFollowupDate = (option: string, customDate: string): string | undefined => {
    if (option === 'none') return undefined;
    if (option === 'custom') return customDate || undefined;

    const today = new Date(todayStr);
    let daysToAdd = 1;
    if (option === 'tomorrow') daysToAdd = 1;
    else if (option === '3days') daysToAdd = 3;
    else if (option === '7days') daysToAdd = 7;
    else if (option === '10days') daysToAdd = 10;

    today.setDate(today.getDate() + daysToAdd);
    return today.toISOString().slice(0, 10);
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
      const followupDate = calculateFollowupDate(newFollowupOption, newCustomDate);

      const created = await addProspect({
        name: newName.trim(),
        phone: newPhone.trim() || undefined,
        email: newEmail.trim() || undefined,
        companyName: newCompany.trim() || undefined,
        requirement: newRequirement,
        notes: newNotes.trim() || undefined,
        status: newStatus,
        nextFollowupDate: followupDate,
        lastDiscussionNote: newNotes.trim() || undefined,
      });

      // Also log initial enquiry activity
      await addProspectActivity({
        prospectId: created.id,
        activityType: 'note',
        discussionNote: `Initial prospect enquiry created. Requirement: ${newRequirement}.${newEmail.trim() ? ' Email: ' + newEmail.trim() : ''}${newNotes ? ' Notes: ' + newNotes : ''}`,
        status: newStatus,
        nextFollowupDate: followupDate,
      });

      await onRefresh();
      setIsAddOpen(false);
      resetAddForm();
      setFeedback({ type: 'success', message: `Prospect "${newName}" added successfully!` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to add prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to save prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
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
    setEditFollowupDate(p.nextFollowupDate || '');
    setEditNotes(p.notes || p.lastDiscussionNote || '');
    setEditEstimatedBudget(p.estimatedBudget ? String(p.estimatedBudget) : '');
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
      const budgetNum = editEstimatedBudget ? parseFloat(editEstimatedBudget) : undefined;
      await updateProspect(editingProspect.id, {
        name: editName.trim(),
        email: editEmail.trim() || undefined,
        phone: editPhone.trim() || undefined,
        companyName: editCompany.trim() || undefined,
        requirement: editRequirement,
        status: editStatus,
        nextFollowupDate: editFollowupDate || undefined,
        notes: editNotes.trim() || undefined,
        estimatedBudget: !isNaN(budgetNum as number) ? budgetNum : undefined,
      });

      // Also log activity
      await addProspectActivity({
        prospectId: editingProspect.id,
        activityType: 'note',
        discussionNote: `Prospect details updated (Status: ${editStatus}${editEmail.trim() ? ', Email: ' + editEmail.trim() : ''}).`,
        status: editStatus,
        nextFollowupDate: editFollowupDate || undefined,
      });

      await onRefresh();
      if (selectedProspect?.id === editingProspect.id) {
        setSelectedProspect({
          ...selectedProspect,
          name: editName.trim(),
          email: editEmail.trim() || undefined,
          phone: editPhone.trim(),
          companyName: editCompany.trim() || undefined,
          requirement: editRequirement,
          status: editStatus,
          nextFollowupDate: editFollowupDate || undefined,
          notes: editNotes.trim() || undefined,
          estimatedBudget: !isNaN(budgetNum as number) ? budgetNum : undefined,
        });
        await loadActivities(editingProspect.id);
      }
      setIsEditOpen(false);
      setEditingProspect(null);
      setFeedback({ type: 'success', message: `Prospect "${editName}" updated successfully!` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to update prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to update prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEmail = (p: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEmailTargetProspect(p);
    setIsEmailModalOpen(true);
  };

  const handleDirectGmail = (prospect: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!prospect.email) {
      setFeedback({
        type: 'error',
        message: `No email address recorded for "${prospect.name}". Please edit prospect to add an email.`,
      });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }
    const { subject, body } = buildProspectDirectEmail(prospect, companySettings);
    openGmailCompose(prospect.email, subject, body);
    addProspectActivity({
      prospectId: prospect.id,
      activityType: 'email',
      discussionNote: `Opened Gmail compose for ${prospect.name} (${prospect.email}) with autofilled template: "${subject}".`,
      status: prospect.status,
    }).catch(() => {});
  };

  const handleDirectWhatsApp = (prospect: Prospect, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const phone = prospect.phone;
    if (!phone) {
      setFeedback({
        type: 'error',
        message: `No phone number recorded for "${prospect.name}".`,
      });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }
    const { text } = buildProspectDirectWhatsApp(prospect, companySettings);
    openWhatsAppDirect(phone, text);
    addProspectActivity({
      prospectId: prospect.id,
      activityType: 'note',
      discussionNote: `Opened WhatsApp chat for ${prospect.name} (${phone}) with autofilled template.`,
      status: prospect.status,
    }).catch(() => {});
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

  const handleDeleteProspect = (prospect: Prospect) => {
    setProspectToDelete(prospect);
  };

  const handleConfirmDelete = async () => {
    if (!prospectToDelete) return;
    try {
      setIsDeleting(true);
      await deleteProspect(prospectToDelete.id);
      if (selectedProspect?.id === prospectToDelete.id) {
        setSelectedProspect(null);
      }
      await onRefresh();
      setFeedback({ type: 'success', message: `Prospect "${prospectToDelete.name}" deleted successfully.` });
      setProspectToDelete(null);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      console.error('Failed to delete prospect', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete prospect.' });
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setIsDeleting(false);
    }
  };

  // Counters
  const activeProspects = prospects.filter(p => p.status !== 'closed' && p.status !== 'converted');
  const followupTodayCount = activeProspects.filter(p => p.nextFollowupDate === todayStr).length;
  const overdueCount = activeProspects.filter(p => p.nextFollowupDate && p.nextFollowupDate < todayStr).length;
  const convertedCount = prospects.filter(p => p.status === 'converted').length;

  // Filtered prospects list
  const filteredProspects = prospects.filter(p => {
    // Search query
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q)) || (p.companyName && p.companyName.toLowerCase().includes(q)) || p.requirement.toLowerCase().includes(q);
    
    // Status filter
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;

    // Follow-up filter
    let matchesFollowup = true;
    if (followupFilter === 'today') {
      matchesFollowup = p.nextFollowupDate === todayStr;
    } else if (followupFilter === 'overdue') {
      matchesFollowup = !!p.nextFollowupDate && p.nextFollowupDate < todayStr && p.status !== 'closed' && p.status !== 'converted';
    } else if (followupFilter === 'upcoming') {
      matchesFollowup = !!p.nextFollowupDate && p.nextFollowupDate > todayStr;
    } else if (followupFilter === 'converted') {
      matchesFollowup = p.status === 'converted';
    } else if (followupFilter === 'closed') {
      matchesFollowup = p.status === 'closed';
    } else if (followupFilter === 'active') {
      matchesFollowup = p.status !== 'closed' && p.status !== 'converted';
    }

    return matchesSearch && matchesStatus && matchesFollowup;
  }).sort((a, b) => {
    // Sort by next follow-up date (closest first)
    if (!a.nextFollowupDate) return 1;
    if (!b.nextFollowupDate) return -1;
    return a.nextFollowupDate.localeCompare(b.nextFollowupDate);
  });

  // Filtered proposals list for Proposals View
  const filteredProposals = allProposalsList.filter((prop) => {
    const q = proposalSearchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      prop.proposalNumber.toLowerCase().includes(q) ||
      prop.prospectName.toLowerCase().includes(q) ||
      (prop.companyName && prop.companyName.toLowerCase().includes(q)) ||
      prop.serviceTypeName.toLowerCase().includes(q) ||
      prop.proposalSubject.toLowerCase().includes(q);

    const matchesStatus = proposalStatusFilter === 'all' || prop.status === proposalStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadgeVariant = (status: ProspectStatus) => {
    switch (status) {
      case 'new': return 'info';
      case 'contacted': return 'neutral';
      case 'interested': return 'success';
      case 'follow-up-required': return 'warning';
      case 'not-now': return 'neutral';
      case 'meeting-scheduled': return 'info';
      case 'converted': return 'success';
      case 'closed': return 'danger';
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
    return `https://wa.me/${cleanPhone}?text=${message}`;
  };

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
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
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">Prospects & Leads</h1>
          <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
            Manage inquiries, track follow-ups, generate proposals, and convert leads into clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            icon={<Settings className="w-4 h-4 text-[#475569]" />}
            onClick={() => setIsMasterTemplateOpen(true)}
            title="Configure Master 9-Page Quotation Template"
          >
            Quotation Template
          </Button>

          <Button
            variant="secondary"
            icon={<FileText className="w-4 h-4 text-[#2563EB]" />}
            onClick={() => handleOpenCreateProposal()}
            title="Generate WebTechnoz 9-Page Proposal PDF"
          >
            Create Proposal
          </Button>

          <Button
            variant="primary"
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
        <div
          onClick={() => { setFollowupFilter('active'); setStatusFilter('all'); }}
          className={`bg-white p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'active' && statusFilter === 'all'
              ? 'border-[#2563EB] bg-[#EFF6FF]/40 ring-2 ring-[#2563EB]/20 shadow-xs'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] uppercase">Active Prospects</span>
              {followupFilter === 'active' && statusFilter === 'all' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#0F172A] mt-0.5">{activeProspects.length}</p>
          </div>
          <div className="p-1.5 sm:p-2 bg-[#EFF6FF] rounded-lg text-[#2563EB]">
            <UserPlus className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        <div
          onClick={() => { setFollowupFilter('today'); setStatusFilter('all'); }}
          className={`bg-white p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'today'
              ? 'border-[#D97706] bg-[#FFFBEB]/40 ring-2 ring-[#D97706]/20 shadow-xs'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] uppercase">Follow-ups Today</span>
              {followupFilter === 'today' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#D97706] mt-0.5">{followupTodayCount}</p>
          </div>
          <div className="p-1.5 sm:p-2 bg-[#FFFBEB] rounded-lg text-[#D97706]">
            <Calendar className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        <div
          onClick={() => { setFollowupFilter('overdue'); setStatusFilter('all'); }}
          className={`bg-white p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'overdue'
              ? 'border-[#DC2626] bg-[#FEF2F2]/40 ring-2 ring-[#DC2626]/20 shadow-xs'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] uppercase">Overdue Follow-ups</span>
              {followupFilter === 'overdue' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#DC2626] mt-0.5">{overdueCount}</p>
          </div>
          <div className="p-1.5 sm:p-2 bg-[#FEF2F2] rounded-lg text-[#DC2626]">
            <AlertCircle className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>

        <div
          onClick={() => { setFollowupFilter('converted'); setStatusFilter('all'); }}
          className={`bg-white p-3 sm:p-3.5 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all ${
            followupFilter === 'converted'
              ? 'border-[#059669] bg-[#ECFDF5]/40 ring-2 ring-[#059669]/20 shadow-xs'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] uppercase">Converted Prospects</span>
              {followupFilter === 'converted' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#059669]"></span>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-[#059669] mt-0.5">{convertedCount}</p>
          </div>
          <div className="p-1.5 sm:p-2 bg-[#ECFDF5] rounded-lg text-[#059669]">
            <UserCheck className="w-4 sm:w-5 h-4 sm:h-5" />
          </div>
        </div>
      </div>

      {/* Tab Filter Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('active'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'active' && statusFilter === 'all'
              ? 'bg-[#EFF6FF] text-[#2563EB] font-bold border border-[#BFDBFE]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>Active Prospects</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
            viewTab === 'prospects' && followupFilter === 'active' && statusFilter === 'all'
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#E2E8F0] text-[#64748B]'
          }`}>
            {activeProspects.length}
          </span>
        </button>

        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('today'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'today'
              ? 'bg-[#FFFBEB] text-[#D97706] font-bold border border-[#FDE68A]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>Follow-ups Today</span>
          {followupTodayCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#D97706] text-white">
              {followupTodayCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('overdue'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'overdue'
              ? 'bg-[#FEF2F2] text-[#DC2626] font-bold border border-[#FECACA]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>Overdue</span>
          {overdueCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#DC2626] text-white">
              {overdueCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('converted'); setStatusFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'converted'
              ? 'bg-[#ECFDF5] text-[#059669] font-bold border border-[#A7F3D0]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>Converted Prospects</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
            viewTab === 'prospects' && followupFilter === 'converted'
              ? 'bg-[#059669] text-white'
              : 'bg-[#E2E8F0] text-[#64748B]'
          }`}>
            {convertedCount}
          </span>
        </button>

        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('all'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'all'
              ? 'bg-[#F1F5F9] text-[#0F172A] font-bold border border-[#CBD5E1]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>All Prospects</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#E2E8F0] text-[#64748B]">
            {prospects.length}
          </span>
        </button>

        <button
          onClick={() => { setViewTab('prospects'); setFollowupFilter('closed'); }}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'prospects' && followupFilter === 'closed'
              ? 'bg-[#F8FAFC] text-[#64748B] font-bold border border-[#CBD5E1]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] font-medium'
          }`}
        >
          <span>Closed</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#E2E8F0] text-[#64748B]">
            {prospects.filter(p => p.status === 'closed').length}
          </span>
        </button>

        {/* Dedicated Proposals & Quotations Tab */}
        <button
          onClick={() => setViewTab('proposals')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            viewTab === 'proposals'
              ? 'bg-[#2563EB] text-white font-bold shadow-xs'
              : 'bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] font-bold border border-[#BFDBFE]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Proposals & Quotations</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
            viewTab === 'proposals'
              ? 'bg-white text-[#2563EB]'
              : 'bg-[#2563EB] text-white'
          }`}>
            {allProposalsList.length}
          </span>
        </button>
      </div>

      {viewTab === 'proposals' ? (
        /* Dedicated Proposals & Quotations View */
        <div className="space-y-4">
          {/* Top Proposals Controls & Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-2xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search proposal #, prospect, or service..."
                value={proposalSearchQuery}
                onChange={(e) => setProposalSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={proposalStatusFilter}
                onChange={(e) => setProposalStatusFilter(e.target.value as any)}
                className="px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="all">All Proposal Statuses</option>
                <option value="draft">Drafts</option>
                <option value="sent">Sent</option>
                <option value="accepted">Accepted</option>
                <option value="declined">Declined</option>
              </select>

              <Button
                variant="outline"
                size="sm"
                icon={<Settings className="w-3.5 h-3.5 text-[#475569]" />}
                onClick={() => setIsMasterTemplateOpen(true)}
              >
                Template Settings
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => handleOpenCreateProposal()}
              >
                Create Proposal
              </Button>
            </div>
          </div>

          {/* Proposals Table */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              {loadingAllProposals ? (
                <div className="p-12 text-center text-xs text-[#64748B]">
                  Loading proposals...
                </div>
              ) : filteredProposals.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">No Proposals Found</h3>
                    <p className="text-xs text-[#64748B] max-w-md mx-auto mt-1">
                      {allProposalsList.length === 0
                        ? 'Generate complete 9-page branded proposals with cover letter, deliverables, portfolio showcase, 50/30/20 milestones, and contract terms directly from your CRM.'
                        : 'No proposals match your current filter or search criteria.'}
                    </p>
                  </div>
                  <div className="pt-2 flex items-center justify-center gap-2">
                    <Button
                      variant="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => handleOpenCreateProposal()}
                    >
                      Create 9-Page Proposal
                    </Button>
                    <Button
                      variant="outline"
                      icon={<Settings className="w-4 h-4 text-[#475569]" />}
                      onClick={() => setIsMasterTemplateOpen(true)}
                    >
                      Master Template Settings
                    </Button>
                  </div>
                </div>
              ) : (
                <table className="w-full min-w-[720px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                      <th className="py-3 px-4 font-semibold">Proposal #</th>
                      <th className="py-3 px-4 font-semibold">Client / Prospect</th>
                      <th className="py-3 px-4 font-semibold">Service Package</th>
                      <th className="py-3 px-4 font-semibold">Quoted Amount</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Date & Validity</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredProposals.map((prop) => {
                      const matchedProspect = prospects.find((p) => p.id === prop.prospectId);
                      return (
                        <tr key={prop.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-[#0F172A]">
                            <div className="flex items-center gap-1.5">
                              <span>{prop.proposalNumber}</span>
                              {prop.version > 1 && (
                                <span className="text-[10px] bg-[#F1F5F9] text-[#64748B] px-1 py-0.2 rounded font-semibold">
                                  v{prop.version}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748B] font-normal line-clamp-1 max-w-[200px] mt-0.5">
                              {prop.proposalSubject}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            {matchedProspect ? (
                              <button
                                onClick={() => setSelectedProspect(matchedProspect)}
                                className="font-semibold text-[#0F172A] hover:text-[#2563EB] text-left cursor-pointer"
                              >
                                {prop.prospectName}
                              </button>
                            ) : (
                              <span className="font-semibold text-[#0F172A]">{prop.prospectName}</span>
                            )}
                            {prop.companyName && (
                              <p className="text-[11px] text-[#64748B]">{prop.companyName}</p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-block px-2 py-0.5 bg-[#EFF6FF] text-[#2563EB] rounded text-[11px] font-semibold">
                              {prop.serviceTypeName}
                            </span>
                            <p className="text-[11px] text-[#64748B] mt-0.5">
                              {prop.websitePages} Pages • {prop.projectDuration}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-bold text-[#0F172A]">
                            <span className="text-sm font-semibold">{formatCurrency(prop.projectPrice)}</span>
                            {prop.applyDiscount && prop.originalPrice && (
                              <p className="text-[10px] text-[#94A3B8] line-through font-normal">
                                {formatCurrency(prop.originalPrice)}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                prop.status === 'sent'
                                  ? 'info'
                                  : prop.status === 'accepted'
                                  ? 'success'
                                  : prop.status === 'declined'
                                  ? 'danger'
                                  : 'neutral'
                              }
                            >
                              {prop.status.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 font-mono text-[#475569]">
                            <div>{formatDate(prop.proposalDate)}</div>
                            <div className="text-[10px] text-[#94A3B8]">Valid: {prop.validityDays} days</div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handlePreviewProposalModal(prop)}
                                className="p-1.5 bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                                title="Preview 9-Page Branded PDF"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDownloadProposalItem(prop)}
                                className="p-1.5 bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                                title="Download PDF"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleEditProposal(prop)}
                                className="p-1.5 bg-[#FFFBEB] text-[#D97706] hover:bg-[#FEF3C7] rounded-lg transition-colors cursor-pointer"
                                title="Edit Proposal Draft"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleOpenSendEmailModal(prop)}
                                className="p-1.5 bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                                title="Send via Email"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleShareWhatsApp(prop)}
                                className="p-1.5 bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5] rounded-lg transition-colors cursor-pointer"
                                title="Share on WhatsApp"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDuplicateProposalItem(prop)}
                                className="p-1.5 bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                                title="Duplicate Proposal"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setProposalToDelete(prop)}
                                className="p-1.5 bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                                title="Delete Proposal"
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
        </div>
      ) : (
        /* Regular Prospects Table View */
        <>
          {/* Filters & Search */}
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-2xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search prospects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={followupFilter}
                onChange={(e) => setFollowupFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="active">Active Prospects (Default)</option>
                <option value="today">Follow-ups Today</option>
                <option value="overdue">Overdue Follow-ups</option>
                <option value="upcoming">Upcoming Follow-ups</option>
                <option value="converted">Converted Prospects</option>
                <option value="closed">Closed</option>
                <option value="all">All Prospects</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="all">All Specific Statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="follow-up-required">Follow-up Required</option>
                <option value="not-now">Not Now</option>
                <option value="meeting-scheduled">Meeting Scheduled</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          {/* Prospect Table */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              {filteredProspects.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#64748B]">
                  {followupFilter === 'active'
                    ? 'No active prospects found. Click "Add Prospect" to record new leads, or select "All Prospects" to view closed or converted leads.'
                    : 'No prospects found matching your criteria. Click "Add Prospect" to record new leads.'}
                </div>
              ) : (
                <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                      <th className="py-3 px-4 font-semibold">Prospect Name</th>
                      <th className="py-3 px-4 font-semibold">Contact (Phone & Email)</th>
                      <th className="py-3 px-4 font-semibold">Requirement</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Next Follow-up</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredProspects.map((p) => {
                      const isOverdue = p.nextFollowupDate && p.nextFollowupDate < todayStr && p.status !== 'closed' && p.status !== 'converted';
                      const isToday = p.nextFollowupDate === todayStr;
                      const prospectProps = allProposalsList.filter((pr) => pr.prospectId === p.id);

                      return (
                        <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="py-3 px-4 font-medium text-[#0F172A]">
                            <button
                              onClick={() => setSelectedProspect(p)}
                              className="hover:text-[#2563EB] text-left cursor-pointer font-semibold"
                            >
                              {p.name}
                            </button>
                            {p.companyName && <p className="text-[11px] text-[#64748B] font-normal">{p.companyName}</p>}
                            {prospectProps.length > 0 && (
                              <button
                                onClick={() => setSelectedProspect(p)}
                                className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] hover:bg-[#DBEAFE] cursor-pointer"
                                title={`${prospectProps.length} proposal(s) created`}
                              >
                                <FileText className="w-2.5 h-2.5" />
                                <span>{prospectProps.length} {prospectProps.length === 1 ? 'Proposal' : 'Proposals'}</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#475569]">
                            <div>{p.phone || <span className="text-[#94A3B8] font-sans italic text-[11px]">—</span>}</div>
                            {p.email ? (
                              <button
                                onClick={(e) => handleDirectGmail(p, e)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] hover:underline font-sans cursor-pointer mt-0.5 truncate max-w-[180px]"
                                title={`Send Email to ${p.email} via Gmail`}
                              >
                                <GmailIcon className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{p.email}</span>
                              </button>
                            ) : (
                              <button
                                onClick={(e) => handleOpenEdit(p, e)}
                                className="text-[10px] text-[#94A3B8] hover:text-[#2563EB] font-sans italic cursor-pointer block mt-0.5"
                                title="Click to add email"
                              >
                                + Add email
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#475569]">{p.requirement}</td>
                          <td className="py-3 px-3">
                            <Badge variant={getStatusBadgeVariant(p.status)}>
                              {p.status.replace('-', ' ')}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            {p.nextFollowupDate ? (
                              <span
                                className={`font-mono font-medium ${
                                  isOverdue
                                    ? 'text-[#DC2626] bg-[#FEF2F2] px-1.5 py-0.5 rounded border border-[#FECACA]'
                                    : isToday
                                    ? 'text-[#D97706] bg-[#FFFBEB] px-1.5 py-0.5 rounded border border-[#FEF3C7]'
                                    : 'text-[#64748B]'
                                }`}
                              >
                                {formatDate(p.nextFollowupDate)}
                                {isOverdue && ' (Overdue)'}
                                {isToday && ' (Today)'}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Create Proposal Quick Action */}
                              <button
                                onClick={() => {
                                  setSelectedProspect(p);
                                  handleOpenCreateProposal(p);
                                }}
                                className="flex items-center gap-1 px-2.5 py-1.5 bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-lg font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                                title="Create 9-Page Proposal PDF for this prospect"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Proposal</span>
                              </button>

                              {/* 1. Direct Call (if phone available) */}
                              {p.phone && (
                                <a
                                  href={`tel:${p.phone}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1.5 bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                                  title={`Call ${p.name} (${p.phone})`}
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              )}

                              {/* 2. Direct WhatsApp (if phone available) */}
                              {p.phone && (
                                <button
                                  onClick={(e) => handleDirectWhatsApp(p, e)}
                                  className="p-1.5 bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-lg transition-colors cursor-pointer"
                                  title={`Chat with ${p.name} on WhatsApp (${p.phone})`}
                                >
                                  <WhatsAppIcon className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* 3. Direct Gmail */}
                              <button
                                onClick={(e) => handleDirectGmail(p, e)}
                                className="p-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                                title={p.email ? `Send Email to ${p.name} via Gmail (${p.email})` : `Add email to send via Gmail`}
                              >
                                <GmailIcon className="w-3.5 h-3.5" />
                              </button>

                              {/* Edit Prospect */}
                              <button
                                onClick={(e) => handleOpenEdit(p, e)}
                                className="p-1.5 bg-[#F8FAFC] text-[#475569] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                                title="Edit Prospect details"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* View Drawer */}
                              <button
                                onClick={() => setSelectedProspect(p)}
                                className="p-1.5 bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                                title="View Details & Activities"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Prospect */}
                              <button
                                onClick={() => handleDeleteProspect(p)}
                                className="p-1.5 bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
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
      )}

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
              <label className="block font-semibold text-[#0F172A] mb-1">Initial Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ProspectStatus)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="follow-up-required">Follow-up Required</option>
                <option value="not-now">Not Now</option>
                <option value="meeting-scheduled">Meeting Scheduled</option>
              </select>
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

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Save Prospect
            </Button>
          </div>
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
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProspectStatus)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="interested">Interested</option>
                  <option value="follow-up-required">Follow-up Required</option>
                  <option value="not-now">Not Now</option>
                  <option value="meeting-scheduled">Meeting Scheduled</option>
                  <option value="converted">Converted</option>
                  <option value="closed">Closed</option>
                </select>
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

            <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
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
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Prospect Detail Drawer */}
      {selectedProspect && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/30 backdrop-blur-2xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col justify-between border-l border-[#E2E8F0] animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">{selectedProspect.name}</h2>
                <p className="text-xs text-[#64748B]">
                  {selectedProspect.companyName ? `${selectedProspect.companyName} — ` : ''}{selectedProspect.requirement}
                </p>
              </div>
              <button
                onClick={() => setSelectedProspect(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-5 flex-1 overflow-y-auto space-y-6 text-xs">
              {/* Quick Actions Bar */}
              <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E2E8F0]">
                <button
                  onClick={() => handleOpenCreateProposal()}
                  className="px-3 py-1.5 bg-[#2563EB] text-white font-semibold rounded-lg hover:bg-[#1D4ED8] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <FileText className="w-3.5 h-3.5" /> Create Proposal
                </button>

                {/* 1. Direct Call (if phone available) */}
                {selectedProspect.phone && (
                  <a
                    href={`tel:${selectedProspect.phone}`}
                    className="px-3 py-1.5 bg-[#EFF6FF] text-[#2563EB] font-semibold rounded-lg hover:bg-[#DBEAFE] transition-colors flex items-center gap-1.5 cursor-pointer"
                    title={`Call ${selectedProspect.name} (${selectedProspect.phone})`}
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}

                {/* 2. Direct WhatsApp (if phone available) */}
                {selectedProspect.phone && (
                  <button
                    onClick={(e) => handleDirectWhatsApp(selectedProspect, e)}
                    className="px-3 py-1.5 bg-[#ECFDF5] text-[#059669] font-semibold rounded-lg hover:bg-[#D1FAE5] transition-colors flex items-center gap-1.5 cursor-pointer"
                    title={`Chat with ${selectedProspect.name} on WhatsApp (${selectedProspect.phone})`}
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                  </button>
                )}

                {/* 3. Direct Gmail */}
                <button
                  onClick={(e) => handleDirectGmail(selectedProspect, e)}
                  className="px-3 py-1.5 bg-[#EFF6FF] text-[#2563EB] font-semibold rounded-lg hover:bg-[#DBEAFE] transition-colors flex items-center gap-1.5 cursor-pointer border border-[#BFDBFE]"
                  title="Send Direct Email via Gmail"
                >
                  <GmailIcon className="w-3.5 h-3.5" /> Send Email
                </button>

                {/* Edit Prospect */}
                <button
                  onClick={() => handleOpenEdit(selectedProspect)}
                  className="px-3 py-1.5 bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] font-semibold rounded-lg hover:bg-[#F1F5F9] transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Edit Prospect Information"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>

                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setIsActivityOpen(true)}
                >
                  Activity
                </Button>

                {selectedProspect.status !== 'converted' && selectedProspect.status !== 'closed' && (
                  <button
                    onClick={() => onConvertToClient(selectedProspect)}
                    className="ml-auto px-3 py-1.5 bg-[#0F172A] text-white font-semibold rounded-lg hover:bg-[#1E293B] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Convert
                  </button>
                )}
              </div>

              {/* Status & Contact Details Card */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <div>
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase">Current Status</span>
                  <div className="mt-1 flex items-center gap-2">
                    <select
                      value={selectedProspect.status}
                      onChange={(e) => handleQuickStatusChange(selectedProspect.id, e.target.value as ProspectStatus)}
                      className="px-2.5 py-1 bg-white border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="interested">Interested</option>
                      <option value="follow-up-required">Follow-up Required</option>
                      <option value="not-now">Not Now</option>
                      <option value="meeting-scheduled">Meeting Scheduled</option>
                      <option value="converted">Converted</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase">Next Follow-up</span>
                  <p className="mt-1.5 font-mono font-medium text-[#0F172A]">
                    {selectedProspect.nextFollowupDate ? formatDate(selectedProspect.nextFollowupDate) : 'None scheduled'}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase">Phone</span>
                  <p className="mt-0.5 font-mono font-medium text-[#0F172A]">{selectedProspect.phone || '—'}</p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase">Email</span>
                  <p className="mt-0.5 font-medium text-[#0F172A]">
                    {selectedProspect.email ? (
                      <button
                        onClick={() => handleOpenEmail(selectedProspect)}
                        className="text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer truncate max-w-full"
                        title="Click to send email via Gmail"
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{selectedProspect.email}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenEdit(selectedProspect)}
                        className="text-[11px] text-[#94A3B8] hover:text-[#2563EB] italic cursor-pointer"
                      >
                        + Add Email
                      </button>
                    )}
                  </p>
                </div>
              </div>

              {/* Proposals & Quotations Section */}
              <div className="space-y-3 p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#2563EB]" />
                    <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                      Proposals & Quotations ({proposals.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setIsMasterTemplateOpen(true)}
                      className="px-2 py-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                      title="Customize Master Template Deliverables & Clauses"
                    >
                      <Settings className="w-3 h-3 text-[#2563EB]" /> Template Settings
                    </button>
                    <button
                      onClick={() => handleOpenCreateProposal()}
                      className="px-2 py-1 text-[11px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> New Proposal
                    </button>
                  </div>
                </div>

                {loadingProposals ? (
                  <div className="py-6 text-center text-[#64748B]">Loading proposals...</div>
                ) : proposals.length === 0 ? (
                  <div className="p-4 bg-white rounded-lg border border-dashed border-[#CBD5E1] text-center space-y-2">
                    <p className="text-[#64748B]">No proposals created for {selectedProspect.name} yet.</p>
                    <button
                      onClick={() => handleOpenCreateProposal()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EFF6FF] text-[#2563EB] font-semibold rounded-lg hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Generate 9-Page Branded Quotation
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {proposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="p-3 bg-white rounded-lg border border-[#E2E8F0] shadow-2xs hover:border-[#BFDBFE] transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-[#0F172A]">{prop.proposalNumber}</span>
                              <Badge
                                variant={
                                  prop.status === 'sent'
                                    ? 'info'
                                    : prop.status === 'accepted'
                                    ? 'success'
                                    : prop.status === 'declined'
                                    ? 'danger'
                                    : 'neutral'
                                }
                                size="sm"
                              >
                                {prop.status.toUpperCase()}
                              </Badge>
                              {prop.version > 1 && (
                                <span className="text-[10px] bg-[#F1F5F9] text-[#64748B] px-1.5 py-0.5 rounded font-mono font-semibold">
                                  v{prop.version}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#475569] font-medium mt-0.5 line-clamp-1">{prop.proposalSubject}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-bold text-xs text-[#0F172A]">{formatCurrency(prop.projectPrice)}</span>
                            <p className="text-[10px] text-[#94A3B8] font-mono">{formatDate(prop.proposalDate)}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[11px] text-[#64748B]">
                          <div className="flex items-center gap-2">
                            <span className="bg-[#EFF6FF] text-[#2563EB] px-1.5 py-0.5 rounded text-[10px] font-semibold">
                              {prop.serviceTypeName}
                            </span>
                            <span>{prop.websitePages} Pages</span>
                            <span>· {prop.projectDuration}</span>
                          </div>

                          {/* Actions Toolbar */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handlePreviewProposalModal(prop)}
                              className="p-1 text-[#2563EB] hover:bg-[#EFF6FF] rounded cursor-pointer transition-colors"
                              title="Preview 9-Page PDF"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDownloadProposalItem(prop)}
                              className="p-1 text-[#0F172A] hover:bg-[#F1F5F9] rounded cursor-pointer transition-colors"
                              title="Download PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleEditProposal(prop)}
                              className="p-1 text-[#D97706] hover:bg-[#FFFBEB] rounded cursor-pointer transition-colors"
                              title="Edit Proposal Draft"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDuplicateProposalItem(prop)}
                              className="p-1 text-[#64748B] hover:bg-[#F1F5F9] rounded cursor-pointer transition-colors"
                              title="Duplicate / Copy"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenSendEmailModal(prop)}
                              className="p-1 text-[#2563EB] hover:bg-[#EFF6FF] rounded cursor-pointer transition-colors"
                              title="Send via Email"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleShareWhatsApp(prop)}
                              className="p-1 text-[#059669] hover:bg-[#ECFDF5] rounded cursor-pointer transition-colors"
                              title="Share on WhatsApp"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setProposalToDelete(prop)}
                              className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] rounded cursor-pointer transition-colors"
                              title="Delete Proposal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Uploaded Resources & Quotation Documents */}
              <div className="space-y-3 p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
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

              {/* Activity Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">Activity Timeline</h3>
                  <span className="text-[11px] text-[#64748B]">{activities.length} recorded</span>
                </div>

                {loadingActivities ? (
                  <div className="py-8 text-center text-[#64748B]">Loading timeline...</div>
                ) : activities.length === 0 ? (
                  <div className="p-6 text-center text-[#64748B] bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                    No activities recorded yet. Click "Add Activity" to log conversations.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activities.map((act) => (
                      <div key={act.id} className="p-3 bg-white rounded-xl border border-[#E2E8F0] shadow-2xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Badge variant={act.activityType === 'resource-shared' ? 'info' : act.activityType === 'call' ? 'success' : 'neutral'} size="sm">
                            {act.activityType.replace('-', ' ').toUpperCase()}
                          </Badge>
                          <span className="text-[10px] font-mono text-[#94A3B8]">{new Date(act.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-[#0F172A] whitespace-pre-wrap">{act.discussionNote}</p>
                        {act.nextFollowupDate && (
                          <p className="text-[11px] text-[#64748B] font-mono">
                            📅 Follow-up: {formatDate(act.nextFollowupDate)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <button
                onClick={() => setProspectToDelete(selectedProspect)}
                className="px-3 py-1.5 bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] hover:bg-[#FEE2E2] text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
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

      {/* Add Activity Modal */}
      <Modal
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
        title={`Add Activity — ${selectedProspect?.name}`}
        description="Record a conversation, resource share, meeting, or schedule a follow-up."
        maxWidth="md"
      >
        <form onSubmit={handleSaveActivity} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Activity Type *</label>
            <select
              value={actType}
              onChange={(e) => setActType(e.target.value as ProspectActivityType)}
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            >
              <option value="call">Phone Call</option>
              <option value="whatsapp">WhatsApp Message</option>
              <option value="meeting">Meeting</option>
              <option value="resource-shared">Resource Shared</option>
              <option value="follow-up">Follow-up Discussion</option>
              <option value="note">General Note</option>
            </select>
          </div>

          {actType === 'resource-shared' && (
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Select Resource Type *</label>
              <select
                value={actResourceType}
                onChange={(e) => setActResourceType(e.target.value as ResourceType)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="portfolio">Portfolio</option>
                <option value="company-profile">Company Profile</option>
                <option value="quotation">Quotation</option>
                <option value="website-references">Website References</option>
                <option value="pricing-details">Pricing Details</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Discussion Note / Details *</label>
            <textarea
              rows={3}
              required
              value={actNote}
              onChange={(e) => setActNote(e.target.value)}
              placeholder="What was discussed during the interaction?"
              className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Update Status (Optional)</label>
              <select
                value={actNewStatus}
                onChange={(e) => setActNewStatus(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="">-- Keep Current Status --</option>
                <option value="contacted">Contacted</option>
                <option value="interested">Interested</option>
                <option value="follow-up-required">Follow-up Required</option>
                <option value="not-now">Not Now</option>
                <option value="meeting-scheduled">Meeting Scheduled</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Schedule Follow-up</label>
              <select
                value={actFollowupOption}
                onChange={(e) => setActFollowupOption(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              >
                <option value="none">No Change / None</option>
                <option value="tomorrow">Tomorrow</option>
                <option value="3days">After 3 Days</option>
                <option value="7days">After 7 Days</option>
                <option value="10days">After 10 Days</option>
                <option value="custom">Custom Date...</option>
              </select>
            </div>
          </div>

          {actFollowupOption === 'custom' && (
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Custom Follow-up Date *</label>
              <input
                type="date"
                required
                value={actCustomDate}
                onChange={(e) => setActCustomDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg focus:ring-2 focus:ring-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setIsActivityOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Save Activity
            </Button>
          </div>
        </form>
      </Modal>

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
            <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-start gap-3">
              <div className="p-2 rounded-full bg-[#FEE2E2] text-[#DC2626] shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#991B1B] text-sm">
                  Delete "{prospectToDelete.name}"?
                </p>
                <p className="text-[#B91C1C] leading-relaxed">
                  This will permanently delete this prospect{prospectToDelete.companyName ? ` (${prospectToDelete.companyName})` : ''} and all logged discussion activities from your CRM. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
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
                Yes, Delete Prospect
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
            operationId={messagingProspect.status === 'new' ? 'prospect_welcome' : 'prospect_followup'}
            availableOperations={[
              { id: 'prospect_followup', label: 'Prospect Follow-up' },
              { id: 'prospect_welcome', label: 'New Enquiry / Welcome' },
              { id: 'prospect_meeting', label: 'Meeting / Call Scheduled' },
            ]}
            recipientName={messagingProspect.name}
            recipientPhone={messagingProspect.phone}
            recipientEmail={`${messagingProspect.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@client.in`}
            data={{
              prospect_name: messagingProspect.name,
              company_name: messagingProspect.companyName || messagingProspect.name,
              requirement: messagingProspect.requirement,
              last_discussion: messagingProspect.lastDiscussionNote || messagingProspect.notes || 'Follow-up regarding your project requirement',
              next_followup_date: formatDate(messagingProspect.nextFollowupDate),
            }}
          />
        )}

        {/* Create / Edit Proposal Modal */}
        {selectedProspect && isProposalCreateOpen && (
          <ProposalCreateModal
            isOpen={isProposalCreateOpen}
            onClose={() => setIsProposalCreateOpen(false)}
            prospect={selectedProspect}
            allProspects={prospects}
            onSelectProspect={(p) => setSelectedProspect(p)}
            companySettings={companySettings || DEFAULT_COMPANY_SETTINGS}
            masterTemplate={masterTemplate || DEFAULT_MASTER_PROPOSAL_TEMPLATE}
            existingProposal={activeProposal}
            onSaveProposal={handleSaveProposalData}
            onOpenPreview={(propObj) => {
              setActiveProposal(propObj);
              setIsProposalPreviewOpen(true);
            }}
            onOpenTemplateSettings={() => setIsMasterTemplateOpen(true)}
          />
        )}

        {/* 9-Page Proposal PDF Live Preview Modal */}
        {activeProposal && isProposalPreviewOpen && (
          <ProposalPreviewModal
            isOpen={isProposalPreviewOpen}
            onClose={() => setIsProposalPreviewOpen(false)}
            proposal={activeProposal}
            masterTemplate={masterTemplate || DEFAULT_MASTER_PROPOSAL_TEMPLATE}
            companySettings={companySettings || DEFAULT_COMPANY_SETTINGS}
            onEditProposal={() => {
              setIsProposalPreviewOpen(false);
              setIsProposalCreateOpen(true);
            }}
            onOpenSendEmail={() => {
              setIsProposalPreviewOpen(false);
              setIsProposalEmailOpen(true);
            }}
            onOpenWhatsApp={() => {
              handleShareWhatsApp(activeProposal);
            }}
          />
        )}

        {/* Proposal Email Dispatch Modal */}
        {activeProposal && isProposalEmailOpen && (
          <ProposalEmailModal
            isOpen={isProposalEmailOpen}
            onClose={() => setIsProposalEmailOpen(false)}
            proposal={activeProposal}
            companySettings={companySettings || DEFAULT_COMPANY_SETTINGS}
            onConfirmSend={handleConfirmSendEmail}
          />
        )}

        {/* Master Template Customization Settings Modal */}
        {masterTemplate && isMasterTemplateOpen && (
          <MasterTemplateSettingsModal
            isOpen={isMasterTemplateOpen}
            onClose={() => setIsMasterTemplateOpen(false)}
            masterTemplate={masterTemplate}
            onTemplateUpdated={(updated) => {
              setMasterTemplate(updated);
              setFeedback({
                message: 'Master Proposal Template updated successfully. Future proposals will inherit these settings.',
                type: 'success',
              });
            }}
          />
        )}

        {/* Delete Proposal Confirmation Modal */}
        {proposalToDelete && (
          <Modal
            isOpen={!!proposalToDelete}
            onClose={() => setProposalToDelete(null)}
            title="Delete Proposal"
            description="Are you sure you want to delete this proposal document? This action is permanent."
            maxWidth="sm"
          >
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-[#991B1B]">
                You are about to delete proposal <strong>{proposalToDelete.proposalNumber}</strong> ({proposalToDelete.proposalSubject}).
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" size="sm" disabled={isDeletingProposal} onClick={() => setProposalToDelete(null)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={isDeletingProposal}
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={handleConfirmDeleteProposal}
                >
                  Yes, Delete Proposal
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {/* Send Direct Email via Connected Gmail Modal */}
        {emailTargetProspect && isEmailModalOpen && (
          <SendGmailModal
            isOpen={isEmailModalOpen}
            onClose={() => {
              setIsEmailModalOpen(false);
              setEmailTargetProspect(null);
            }}
            recipientEmail={emailTargetProspect.email || ''}
            recipientName={emailTargetProspect.name}
            entityType="prospect"
            entityName={emailTargetProspect.companyName || emailTargetProspect.name}
            operationId={
              emailTargetProspect.status === 'new'
                ? 'prospect_welcome'
                : emailTargetProspect.status === 'meeting-scheduled'
                ? 'prospect_meeting'
                : 'prospect_followup'
            }
            templateData={{
              prospect_name: emailTargetProspect.name,
              company_name: emailTargetProspect.companyName || emailTargetProspect.name,
              requirement: emailTargetProspect.requirement,
              last_discussion: emailTargetProspect.lastDiscussionNote || emailTargetProspect.notes || '',
              next_followup_date: emailTargetProspect.nextFollowupDate ? formatDate(emailTargetProspect.nextFollowupDate) : '',
            }}
            companySettings={companySettings || DEFAULT_COMPANY_SETTINGS}
            onEmailSent={async (sentDetails) => {
              try {
                await addProspectActivity({
                  prospectId: emailTargetProspect.id,
                  activityType: 'email',
                  discussionNote: `Sent direct email via Gmail: "${sentDetails.subject}" to ${sentDetails.recipientEmail}`,
                  nextFollowupDate: emailTargetProspect.nextFollowupDate,
                });
                if (selectedProspect?.id === emailTargetProspect.id) {
                  await loadActivities(emailTargetProspect.id);
                }
              } catch (e) {
                console.warn('Failed to log prospect email activity:', e);
              }
              setFeedback({
                message: `Email successfully sent to ${sentDetails.recipientEmail} via Gmail.`,
                type: 'success',
              });
              setTimeout(() => setFeedback(null), 4000);
            }}
          />
        )}
      </div>
    );
  };
