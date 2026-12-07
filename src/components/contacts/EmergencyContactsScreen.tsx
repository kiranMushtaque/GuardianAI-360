import React, { useState } from "react";
import {
  Users,
  Plus,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  Phone,
  MessageSquare,
  Bell,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  ShieldCheck,
  Radio,
  UserPlus,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { EmergencyContact } from "../../types";
import { formatUserName } from "../../utils/geo";
import { EmptyState } from "../common/EmptyState";
import { useTranslation } from "react-i18next";

export const EmergencyContactsScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    contacts,
    addContact,
    updateContact,
    deleteContact,
    moveContactPriority,
    userProfile,
    telemetry,
    watchers,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState<EmergencyContact["relationship"]>("Parent");
  const [priority, setPriority] = useState<number>(1);
  const [notifySMS, setNotifySMS] = useState(true);
  const [notifyCall, setNotifyCall] = useState(true);
  const [notifyPush, setNotifyPush] = useState(true);
  const [avatarColor, setAvatarColor] = useState("var(--color-emergency)");

  const [testSuccessMessage, setTestSuccessMessage] = useState<string | null>(null);

  const colors = ["var(--color-emergency)", "var(--color-warning)", "var(--color-accent)", "var(--color-accent)", "var(--color-primary)", "var(--color-accent)", "var(--color-emergency)"];

  const openAddModal = () => {
    setEditingContact(null);
    setName("");
    setPhone("+92 ");
    setRelationship("Parent");
    setPriority(contacts.length + 1);
    setNotifySMS(true);
    setNotifyCall(true);
    setNotifyPush(true);
    setAvatarColor(colors[contacts.length % colors.length]);
    setIsModalOpen(true);
  };

  const openEditModal = (c: EmergencyContact) => {
    setEditingContact(c);
    setName(c.name);
    setPhone(c.phone);
    setRelationship(c.relationship);
    setPriority(c.priority);
    setNotifySMS(c.notifySMS);
    setNotifyCall(c.notifyCall);
    setNotifyPush(c.notifyPush);
    setAvatarColor(c.avatarColor);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;

    if (editingContact) {
      updateContact(editingContact.id, {
        name,
        phone,
        relationship,
        priority,
        notifySMS,
        notifyCall,
        notifyPush,
        avatarColor,
      });
    } else {
      addContact({
        name,
        phone,
        relationship,
        priority,
        notifySMS,
        notifyCall,
        notifyPush,
        avatarColor,
      });
    }

    setIsModalOpen(false);
  };

  const handleTestAlert = (c: EmergencyContact) => {
    setTestSuccessMessage(t("contacts.testSuccess", { name: c.name, phone: c.phone }));
    setTimeout(() => setTestSuccessMessage(null), 4000);
  };

  const filteredContacts = contacts
    .filter(
      (c) =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.phone.includes(searchTerm) ||
        c.relationship.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => a.priority - b.priority);

  return (
    <div className="space-y-6 pb-32">
      
      {/* Top Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface border border-default p-6 rounded-3xl shadow-sm">
        <div>
          <div className="flex items-center space-x-2 flex-wrap gap-2">
            <div className="p-2 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300">
              <Users className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-primary">
              {t("contacts.title")}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
              {t("dashboard.watchingYou", { count: watchers.length })}
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            {t("contacts.description")}
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center space-x-2 px-5 py-3 text-on-accent bg-accent hover:bg-accent-hover active:bg-accent-hover rounded-xl shadow-lg shadow-accent/30 transition transform hover:scale-105"
        >
          <Plus className="w-4 h-4" />
          <span>{t("contacts.add")}</span>
        </button>
      </div>

      {testSuccessMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <span>{testSuccessMessage}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 z-10 w-4 h-4 text-slate-500 pointer-events-none" />
        <input
          type="text"
          dir="auto"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t("contacts.searchPlaceholder")}
          className="w-full !ps-10 pe-2.5 py-2.5 sm:!ps-10 sm:pe-4 sm:py-3 text-start bg-surface border border-default rounded-2xl text-[11px] sm:text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent shadow-sm"
        />
      </div>
      {/* Contacts List Grid */}

      <div className="space-y-3">
        {filteredContacts.length === 0 ? (
            <EmptyState 
                icon={<div className="w-14 h-14 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0"><UserPlus className="w-6 h-6" /></div>}
                title={t("contacts.emptyTitle")}
                description={t("contacts.emptyDescription")}
            />
        ) : (
          filteredContacts.map((contact, idx) => (
// ...
            <div
              key={contact.id}
              className="bg-surface border border-default rounded-3xl p-5 shadow-sm hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              {/* Left Details */}
              <div className="flex items-start space-x-3">
                <div
                  className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center text-on-accent font-extrabold shadow-md shrink-0 mt-0.5"
                  style={{ backgroundColor: contact.avatarColor }}
                >
                  <span className="text-xs">{t("contacts.priority")}</span>
                  <span dir="ltr" className="text-lg leading-none">#{contact.priority}</span>
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-bold text-sm text-primary">
                      {formatUserName(contact.name)}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {t(`contacts.relationships.${contact.relationship === "Emergency Services" ? "emergencyServices" : contact.relationship.toLowerCase()}`, { defaultValue: contact.relationship })}
                    </span>
                  </div>

                  <p dir="ltr" className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1">
                    {contact.phone}
                  </p>

                  <div className="flex items-center space-x-2 mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Radio className="w-3 h-3 text-emerald-500" /> {t("contacts.sms")}: {t("contacts.available")}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Phone className={`w-3 h-3 ${contact.notifyCall ? 'text-emerald-500' : 'text-slate-300'}`} /> {t("contacts.call")}: {contact.notifyCall ? t("contacts.on") : t("contacts.off")}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      {(() => {
                        const isLinked = contact.notifyPush && contact.relationship !== "Emergency Services" && contact.phone !== "15";
                        return (
                          <>
                            <Bell className={`w-3 h-3 ${isLinked ? 'text-emerald-500' : 'text-slate-300'}`} />
                            {t("contacts.push")}: {isLinked ? t("contacts.linked") : t("contacts.notLinkedSmsOnly")}
                          </>
                        );
                      })()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Action Controls */}
              <div className="flex items-center space-x-2 self-end sm:self-center">
                
                {/* Priority Up/Down */}
                <div className="flex flex-col space-y-1">
                  <button
                    onClick={() => moveContactPriority(contact.id, "up")}
                    disabled={idx === 0}
                    className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-xs"
                    title={t("contacts.movePriorityUp")}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveContactPriority(contact.id, "down")}
                    disabled={idx === filteredContacts.length - 1}
                    className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-xs"
                    title={t("contacts.movePriorityDown")}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Test Alert */}
                <button
                  onClick={() => handleTestAlert(contact)}
                  className="px-3 py-2 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition"
                  title={t("contacts.testSosDispatch")}
                >
                  {t("contacts.testSos")}
                </button>

                {/* WhatsApp SOS */}
                <a
                  href={`https://wa.me/${contact.phone.replace(/\D/g, '')}?text=${encodeURIComponent(t("contacts.whatsappEmergencyMessage", { name: userProfile.name, location: telemetry.currentAddress }))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 text-xs font-semibold bg-green-50 dark:bg-green-950/60 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-800 rounded-xl hover:bg-green-100 dark:hover:bg-green-900/60 transition"
                  title={t("contacts.sendWhatsappSos")}
                >
                  {t("contacts.whatsappSos")}
                </a>

                {/* Edit */}
                <button
                  onClick={() => openEditModal(contact)}
                  className="p-2 rounded-xl bg-surface-hover text-accent hover:bg-border transition"
                  title={t("contacts.edit")}
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                {/* Delete */}
                <button
                  onClick={() => deleteContact(contact.id)}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition"
                  title={t("contacts.delete")}
                >
                  <Trash2 className="w-4 h-4" />
                </button>

              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Contact Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-md bg-surface border border-default rounded-3xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-muted hover:text-primary"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-primary mb-1">
              {editingContact ? t("contacts.editTitle") : t("contacts.add")}
            </h2>
            <p className="text-xs text-muted mb-6">
              {t("contacts.modalDescription")}
            </p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  {t("contacts.fullName")}
                </label>
                <input
                  type="text"
                  dir="auto"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("contacts.namePlaceholder")}
                  className="w-full px-3.5 py-2.5 text-start bg-surface-hover border border-default rounded-xl text-xs text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("contacts.phoneNumber")}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("contacts.phonePlaceholder")}
                  className="w-full px-3.5 py-2.5 text-left bg-surface-hover border border-default rounded-xl text-xs text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("contacts.relationship")}
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="Parent">{t("contacts.relationships.parent")}</option>
                    <option value="Spouse">{t("contacts.relationships.spouse")}</option>
                    <option value="Sibling">{t("contacts.relationships.sibling")}</option>
                    <option value="Friend">{t("contacts.relationships.friend")}</option>
                    <option value="Guardian">{t("contacts.relationships.guardian")}</option>
                    <option value="Emergency Services">{t("contacts.relationships.emergencyServices")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("contacts.priorityRank")}
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min="1"
                    max="10"
                    value={priority}
                    onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
                    className="w-full px-3.5 py-2.5 text-left bg-surface-hover border border-default rounded-xl text-xs text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Avatar Color Picker */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("contacts.avatarColor")}
                </label>
                <div className="flex space-x-2">
                  {colors.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setAvatarColor(c)}
                      className={`w-7 h-7 rounded-full border-2 transition ${
                        avatarColor === c ? "scale-110 border-accent" : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {/* Channels Checkboxes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  {t("contacts.dispatchChannels")}
                </label>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={notifySMS}
                      disabled={true}
                      onChange={(e) => setNotifySMS(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 text-accent focus:ring-accent"
                    />

                    <span>{t("contacts.automatedSms")}</span>
                  </label>

                  <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={notifyCall}
                      onChange={(e) => setNotifyCall(e.target.checked)}
                      className="rounded text-accent focus:ring-accent"
                    />
                    <span>{t("contacts.autoDialCall")}</span>
                  </label>

                  <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={notifyPush}
                      onChange={(e) => setNotifyPush(e.target.checked)}
                      className="rounded text-accent focus:ring-accent"
                    />
                    <span>{t("contacts.priorityPush")}</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 text-xs font-bold text-on-accent bg-emergency hover:bg-emergency-hover rounded-xl shadow-md transition"
                >
                  {t("contacts.save")}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
