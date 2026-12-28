import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Mail, MapPin, Send, UserCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { ToastMessage } from '../types';

interface ContactPageProps {
  onToast: (type: ToastMessage['type'], text: string) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ onToast }) => {
  const [team, setTeam] = useState<{ name: string; role: string; email: string }[]>([]);
  const [institution, setInstitution] = useState('Department of AIML, Mohan Babu University, Tirupati');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  useEffect(() => {
    api.getBenchmarks().then((b) => {
      setTeam(b.team);
      setInstitution(b.institution);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.submitContact({ name, email, subject, category, message });
      setSubmittedId(res.ticket.id);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      onToast('success', `Message received! Reference ticket #${res.ticket.id}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="max-w-2xl">
        <span className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
          Support & Collaboration
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
          Contact the XPhish Team
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Report false positives/negatives, request benchmark replication artifacts, or reach out for academic collaboration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form */}
        <div className="lg:col-span-3 glass-panel rounded-2xl p-6 sm:p-8">
          {submittedId && (
            <div className="mb-5 rounded-xl p-4 bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>
                Your inquiry has been logged securely in SQLite (Ticket #{submittedId}). Thank you for reaching out!
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@institution.edu"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Dataset or model question"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                >
                  <option>General Inquiry</option>
                  <option>Report False Positive / Negative</option>
                  <option>Research Collaboration</option>
                  <option>Technical Bug Report</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Message
              </label>
              <textarea
                rows={5}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your feedback, URL sample, or research question..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white shadow-lg shadow-cyan-600/20 transition-colors"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send Message
            </button>
          </form>
        </div>

        {/* Team Info */}
        <div className="lg:col-span-2 space-y-4">
          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
              <MapPin className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">Institution</span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
              {institution}
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
              <UserCheck className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">Research Team</span>
            </div>
            <div className="space-y-3">
              {team.map((member) => (
                <div
                  key={member.name}
                  className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-0.5"
                >
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{member.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{member.role}</div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-600 dark:text-cyan-400 pt-0.5">
                    <Mail className="h-3 w-3" />
                    <span className="truncate">{member.email}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
