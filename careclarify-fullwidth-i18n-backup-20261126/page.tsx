"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { UserRound, Users, Plus, ShieldCheck, Heart, Trash2, ArrowLeft, LogOut, Languages } from "lucide-react";
import { LANGUAGE_STORAGE_KEY, isSupportedLanguage, supportedLanguages, type SupportedLanguage } from "@/lib/language-preference";

interface FamilyMember {
  id: string;
  name: string;
  relationship: string;
  age?: string;
  notes?: string;
}

export default function ProfilePage() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>("self");
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Spouse");
  const [age, setAge] = useState("");
  const [language, setLanguage] = useState<SupportedLanguage>("en");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem("careclarify_family_members");
        if (stored) {
          setMembers(JSON.parse(stored));
        }
        const active = localStorage.getItem("careclarify_active_profile");
        if (active) {
          setActiveProfileId(active);
        }
        const preferredLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (isSupportedLanguage(preferredLanguage)) setLanguage(preferredLanguage);
      } catch {
        // Ignore localStorage errors.
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const saveMembers = (newMembers: FamilyMember[]) => {
    setMembers(newMembers);
    try {
      localStorage.setItem("careclarify_family_members", JSON.stringify(newMembers));
    } catch {
      // ignore
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newMember: FamilyMember = {
      id: "fam_" + Date.now(),
      name: name.trim(),
      relationship,
      age: age.trim() || undefined,
    };

    saveMembers([...members, newMember]);
    setName("");
    setAge("");
    setShowAddForm(false);
  };

  const handleDeleteMember = (id: string) => {
    const updated = members.filter((m) => m.id !== id);
    saveMembers(updated);
    if (activeProfileId === id) {
      setActiveProfileId("self");
      localStorage.setItem("careclarify_active_profile", "self");
    }
  };

  const selectProfile = (id: string) => {
    setActiveProfileId(id);
    localStorage.setItem("careclarify_active_profile", id);
  };

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/login" });
  };

  const changeLanguage = (value: SupportedLanguage) => {
    setLanguage(value);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, value);
  };

  return (
    <div className="space-y-6 max-w-none mx-auto">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)] transition mb-2"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--cc-text)] flex items-center gap-2">
          <Users className="text-[var(--cc-primary)]" size={26} />
          Family Profiles & Account
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)] mt-1">
          Organize names locally for display only. Family profiles do not create separate accounts, permissions, or medical-record access boundaries.
        </p>
      </div>

      {/* Account Owner Card */}
      <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-[var(--cc-primary-soft)] flex items-center justify-center text-[var(--cc-primary)] font-bold text-lg">
              <UserRound size={24} />
            </div>
            <div>
              <h2 className="font-bold text-base text-[var(--cc-text)]">Account Primary (You)</h2>
              <p className="text-xs text-[var(--cc-text-muted)]">Active Health Account Holder</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => selectProfile("self")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeProfileId === "self"
                  ? "bg-[var(--cc-primary)] text-white shadow-sm"
                  : "bg-[var(--cc-bg-secondary)] text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
              }`}
            >
              {activeProfileId === "self" ? "✓ Active Profile" : "Switch To"}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 border border-[var(--cc-border)] px-3 py-1.5 text-xs font-semibold text-[var(--cc-text-muted)] transition hover:text-[var(--cc-text)]"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </div>

      <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm"><div className="flex items-start gap-3"><Languages size={20} className="mt-0.5 shrink-0 text-[var(--cc-primary)]" /><div className="min-w-0 flex-1"><h2 className="font-bold text-base text-[var(--cc-text)]">Language preference</h2><p className="mt-1 text-xs text-[var(--cc-text-muted)]">Saved on this device before sign-in. Cross-device account sync requires the planned profile-preference database migration.</p><label className="mt-3 block text-xs font-semibold text-[var(--cc-text-muted)]">Preferred language<select value={language} onChange={(event) => changeLanguage(event.target.value as SupportedLanguage)} className="mt-1 block w-full max-w-sm rounded-lg border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2 text-sm text-[var(--cc-text)]">{supportedLanguages.map((item) => <option key={item.code} value={item.code}>{item.nativeLabel} · {item.label}</option>)}</select></label></div></div></div>

      {/* Family Profiles List */}
      <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base text-[var(--cc-text)]">Family Member Records</h2>
            <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
              Keep parent, spouse, and child reports separated to prevent cross-contamination of metrics.
            </p>
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center gap-1.5 bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition shadow-sm"
          >
            <Plus size={15} />
            Add Family Profile
          </button>
        </div>

        {/* Add Profile Form */}
        {showAddForm && (
          <form onSubmit={handleAddMember} className="bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] rounded-xl p-4 space-y-3">
            <h3 className="font-semibold text-xs text-[var(--cc-text)] uppercase tracking-wider">
              New Profile Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--cc-text-muted)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Umesh"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--cc-border)] bg-white text-[var(--cc-text)] focus:outline-none focus:border-[var(--cc-primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--cc-text-muted)] mb-1">
                  Relationship
                </label>
                <select
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--cc-border)] bg-white text-[var(--cc-text)] focus:outline-none focus:border-[var(--cc-primary)]"
                >
                  <option value="Parent">Parent</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Child">Child</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--cc-text-muted)] mb-1">
                  Age (Optional)
                </label>
                <input
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 64"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--cc-border)] bg-white text-[var(--cc-text)] focus:outline-none focus:border-[var(--cc-primary)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs text-[var(--cc-text-muted)] hover:text-[var(--cc-text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-[var(--cc-primary)] text-white px-3.5 py-1.5 text-xs font-semibold rounded-lg hover:bg-[var(--cc-primary-hover)] transition"
              >
                Save Profile
              </button>
            </div>
          </form>
        )}

        {/* Members Cards */}
        {members.length === 0 && !showAddForm && (
          <div className="text-center py-6 border border-dashed border-[var(--cc-border)] rounded-xl text-xs text-[var(--cc-text-muted)]">
            <Heart size={24} className="mx-auto mb-2 text-[var(--cc-text-muted)]" />
            No local profile labels added yet. These labels do not separate or secure medical records.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {members.map((member) => (
            <div
              key={member.id}
              className={`p-4 rounded-xl border transition flex items-center justify-between ${
                activeProfileId === member.id
                  ? "border-[var(--cc-primary)] bg-[var(--cc-primary-soft)]"
                  : "border-[var(--cc-border)] bg-[var(--cc-surface)]"
              }`}
            >
              <div>
                <p className="font-bold text-sm text-[var(--cc-text)]">{member.name}</p>
                <p className="text-xs text-[var(--cc-text-muted)]">
                  {member.relationship} {member.age ? `• ${member.age} yrs` : ""}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => selectProfile(member.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeProfileId === member.id
                      ? "bg-[var(--cc-primary)] text-white"
                      : "bg-[var(--cc-bg-secondary)] text-[var(--cc-text)] hover:bg-[var(--cc-primary-soft)]"
                  }`}
                >
                  {activeProfileId === member.id ? "Active" : "Switch"}
                </button>
                <button
                  onClick={() => handleDeleteMember(member.id)}
                  className="p-1.5 text-[var(--cc-text-muted)] hover:text-red-500 transition"
                  title="Remove Profile"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Privacy Guarantee */}
      <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-5 text-xs text-[var(--cc-text)] flex items-start gap-3">
        <ShieldCheck size={20} className="text-[var(--cc-primary)] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[var(--cc-text)]">Security & Data Privacy Guarantee</p>
          <p className="text-[var(--cc-text-muted)] mt-0.5">
            CareClarify isolates medical documents under private authenticated sessions. Document storage is protected
            from unauthenticated crawlers, and AI analyses are kept private to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
