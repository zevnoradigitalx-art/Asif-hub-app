import { useState } from 'react';
import { CheckCircle2, Copy, Mail, MessageSquare } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError('Please complete your name, email address, and message.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setPrepared(true);
  };

  const formattedMessage = `Name: ${name.trim()}\nEmail: ${email.trim()}\nSubject: ${
    subject.trim() || 'Asif AppHub Inquiry'
  }\n\n${message.trim()}`;

  const handleCopyMessage = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(formattedMessage);
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2500);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  return (
    <>
      <SeoHead
        title="Contact | Asif AppHub"
        description="Reach out with questions, bug reports, or release feedback for applications published on Asif AppHub."
        path="/contact"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
            Contact Asif AppHub
          </h1>
          <p className="mt-2.5 text-base text-slate-600 max-w-2xl">
            Have feedback on an Android release, a bug report, or a general inquiry? Prepare your message below or review the official release repository.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Inquiry Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="text-xl font-display font-bold text-[#0B192C] mb-1.5">
              Prepare an Inquiry
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Validate your inquiry details and copy a formatted message ready to send—no unverified background data collection.
            </p>

            {!prepared ? (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Application / Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g., EyeCare 20:20 v1.0.0 Feedback"
                    className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your question, feedback, or device details..."
                    className="w-full p-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Prepare Message</span>
                </button>
              </form>
            ) : (
              <div className="space-y-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-display font-semibold text-[#0B192C]">
                      Message Ready
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Because Asif AppHub is currently a static frontend deployment without a server-side mail relay, you can copy your formatted inquiry below to send via email or GitHub.
                    </p>
                  </div>
                </div>

                <pre className="p-3.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 whitespace-pre-wrap overflow-x-auto">
                  {formattedMessage}
                </pre>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedSummary ? 'Copied to Clipboard' : 'Copy Message'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrepared(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors cursor-pointer"
                  >
                    Edit Message
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Direct Channels */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-display font-bold text-[#0B192C]">
                Release &amp; Support Channels
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                For version-specific issue tracking, check the official GitHub release page linked on each application&apos;s detail screen.
              </p>
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 space-y-1">
                <p>Platform: Asif AppHub</p>
                <p>Current Phase: Static Frontend &amp; Verified App Registry</p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
