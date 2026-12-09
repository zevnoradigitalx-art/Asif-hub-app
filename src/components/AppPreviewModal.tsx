import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  ImageOff,
  Shield,
  Smartphone,
  X,
} from 'lucide-react';
import { AppRecord } from '../types/app';
import { isApkDownloadAvailable } from '../services/apiClient';

interface AppPreviewModalProps {
  app: AppRecord;
  onClose: () => void;
}

export function AppPreviewModal({ app, onClose }: AppPreviewModalProps) {
  const apkAvailable = isApkDownloadAvailable(app);
  const generatedPath = `/apps/${app.slug || 'app-slug'}`;
  const fullUrl =
    app.generatedAppUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${generatedPath}`
      : generatedPath);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B192C]/60 backdrop-blur-xs overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Live Preview: ${app.name || 'Application'}`}
    >
      <div className="max-w-5xl mx-auto bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden my-4">
        {/* Preview Banner Header */}
        <div className="px-6 py-4 bg-[#0B192C] text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-800 text-cyan-400 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-cyan-400">
                Public Page Preview · {app.published ? 'Published Live' : 'Draft Mode (Hidden from Public)'}
              </p>
              <p className="text-sm font-mono text-slate-200 truncate">{fullUrl}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Close Preview</span>
          </button>
        </div>

        {/* Simulated Public App Details View */}
        <div className="p-6 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-8 border-b border-slate-200">
            <div className="lg:col-span-7 flex flex-col sm:flex-row items-start gap-5">
              <div className="w-24 h-24 rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                {app.logo ? (
                  <img
                    src={app.logo}
                    alt={app.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Smartphone className="w-10 h-10 text-[#0B192C]" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-cyan-700">
                  {app.category || 'Uncategorized'}
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#0B192C]">
                  {app.name || 'Untitled Application'}
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {app.fullDescription || app.shortDescription || 'No description provided yet.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-500 tabular-nums">
                  <span>{app.platform || 'Android'}</span>
                  <span aria-hidden="true">·</span>
                  <span>v{app.version || '1.0.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{app.apkSize || 'Size pending'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{app.packageId || 'com.package.pending'}</span>
                </div>
              </div>
            </div>

            {/* Download Preview Card */}
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
              {apkAvailable ? (
                <>
                  <a
                    href={app.apkDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {app.downloadButtonText || 'Download APK'} (v{app.version} · {app.apkSize})
                    </span>
                  </a>
                  <p className="text-xs text-cyan-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Direct APK asset URL configured for public visitors</span>
                  </p>
                </>
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-[#0B192C]">
                      Download Currently Unavailable
                    </p>
                    <p className="mt-1">
                      Add a verified direct APK URL before publishing to activate the public download button.
                    </p>
                  </div>
                </div>
              )}

              {app.published && (
                <a
                  href={generatedPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 hover:underline"
                >
                  <span>Open Live Public Page</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Specs Grid */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <dt className="text-xs text-slate-500">Platform</dt>
              <dd className="mt-1 text-sm font-semibold text-[#0B192C]">
                {app.platform || 'Android'}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <dt className="text-xs text-slate-500">Version</dt>
              <dd className="mt-1 text-sm font-mono font-semibold text-[#0B192C] tabular-nums">
                {app.version || '1.0.0'}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <dt className="text-xs text-slate-500">Min Android</dt>
              <dd className="mt-1 text-sm font-semibold text-[#0B192C]">
                {app.minimumAndroidVersion || 'Not specified'}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <dt className="text-xs text-slate-500">Compatibility</dt>
              <dd className="mt-1 text-sm font-semibold text-[#0B192C] truncate">
                {app.compatibility || 'Android devices'}
              </dd>
            </div>
          </dl>

          {/* Screenshots */}
          <div>
            <h3 className="text-base font-display font-bold text-[#0B192C] mb-3">
              App Screenshots ({app.screenshots.length})
            </h3>
            {app.screenshots.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {app.screenshots.map((shot, i) => (
                  <div
                    key={i}
                    className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50"
                  >
                    <img
                      src={shot.src}
                      alt={shot.alt || `${app.name} screenshot ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg p-6 text-center bg-slate-50 text-xs text-slate-500">
                <ImageOff className="w-6 h-6 mx-auto mb-1.5 text-slate-400" aria-hidden="true" />
                No screenshots uploaded yet.
              </div>
            )}
          </div>

          {/* Features & Installation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-slate-200 rounded-xl p-5">
              <h3 className="text-base font-display font-bold text-[#0B192C] mb-3">
                Main Features
              </h3>
              {app.features.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700">
                  {app.features.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No features added yet.</p>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50">
              <h3 className="text-base font-display font-bold text-[#0B192C] mb-3">
                Installation Instructions
              </h3>
              {app.installationInstructions && app.installationInstructions.length > 0 ? (
                <ol className="space-y-2 text-sm text-slate-700 list-decimal pl-5">
                  {app.installationInstructions.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-slate-500">
                  Standard Android APK installation instructions will be displayed.
                </p>
              )}
            </div>
          </div>

          {/* Privacy */}
          <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-700" aria-hidden="true" />
              <span>Privacy Policy: {app.privacyUrl || '/privacy'}</span>
            </div>
            <span>{app.whatsNew?.[0]?.notes?.length ?? 0} release note(s)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
